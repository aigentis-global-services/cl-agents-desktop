//! The organization's AI gateway key for local agents. Native code owns it:
//! it asks the agent runtime for the signed-in person's key
//! (`POST v3/beekeeper/get-gateway-key`, server contract section 6) with the
//! federated-identity session, keeps it in memory only, and no command returns
//! it. It is added to the environment of the harness processes of
//! organization agents that ask for it (`plugin_host_process_spawn`'s
//! `secrets`, `org-gateway`): Claude Code through its Anthropic variables and
//! goose through its LiteLLM provider, every call tagged with the agent's own
//! key for the admin Usage section. Decision:
//! `docs/architecture/local-agent-gateway-adr.md` (workspace repository).
//!
//! The key is dropped at sign-out and with any other session, and asked for
//! again once the server's `refresh_after` has passed. A launch that asks for
//! the gateway never falls back to a personal key: with no ready gateway it
//! fails.
//!
//! What this does not guarantee: like the Claude key (`claude_key.rs`), the
//! key reaches every command the harness runs, and the person controls their
//! computer, so this is policy and not enforcement; the server limits what the
//! key can reach and spend.
use crate::federated_identity::{FederatedIdentity, SessionChange};
use futures_util::future::BoxFuture;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::Mutex;
use zeroize::Zeroizing;

/// The secret's name in a spawn's `secrets`.
pub(crate) const SECRET: &str = "org-gateway";
const ROUTE: &str = "v3/beekeeper/get-gateway-key";
/// Names the community whose person key the runtime returns.
const COMMUNITY_HEADER: &str = "x-colmenis-community";
/// Tags a call with its community next to the agent tag, when the runtime says.
const COMMUNITY_TAG: &str = "colmenis-community:";
const BODY_LIMIT: usize = 64 * 1024;
const MODELS_LIMIT: usize = 512;

/// Where the gateway stands, as the app shows it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum State {
    Ready,
    /// An organization admin revoked the person's gateway access.
    Revoked,
    /// The account lacks `can_use_agents`.
    NotAllowed,
    NoWorkspace,
    NoModels,
    SignedOut,
    Unavailable,
}

impl State {
    /// Why a launch that needs the gateway cannot have it.
    fn refusal(self) -> &'static str {
        match self {
            State::Ready => "The organization gateway is ready",
            State::Revoked => {
                "Your organization revoked your access to its AI gateway. Ask an administrator to restore it."
            }
            State::NotAllowed => "Your account may not use agents in your organization.",
            State::NoWorkspace => {
                "Your organization has no workspace for you yet. Ask an administrator."
            }
            State::NoModels => {
                "Your organization's workspace allows no model yet. Ask an administrator."
            }
            State::SignedOut => "Sign in to your organization to run its agents.",
            State::Unavailable => {
                "The organization's AI gateway is unavailable. Try again in a moment."
            }
        }
    }
}

/// The gateway a person's key reaches. No `Debug`: the key never prints.
#[derive(Clone)]
pub(crate) struct Gateway {
    base_url: String,
    key: Zeroizing<String>,
    #[allow(dead_code)] // Not secret; kept as the server sent it.
    key_id: String,
    expires_at: i64,
    refresh_after: i64,
    models: Vec<String>,
    default_model: String,
    monthly_budget_usd: f64,
    agent_tag_header: String,
    agent_tag_prefix: String,
    /// The community the key was issued for, when the runtime says (additive).
    community_id: Option<String>,
}

#[derive(Deserialize)]
struct Answer {
    gateway: Raw,
}
#[derive(Deserialize)]
struct Raw {
    base_url: String,
    key: String,
    key_id: String,
    expires_at: i64,
    refresh_after: i64,
    models: Vec<String>,
    default_model: String,
    monthly_budget_usd: f64,
    agent_tag_header: String,
    agent_tag_prefix: String,
    #[serde(default)]
    community_id: Option<String>,
}

fn visible(text: &str, limit: usize) -> bool {
    !text.is_empty() && text.len() <= limit && text.bytes().all(|b| (0x21..=0x7e).contains(&b))
}

impl Raw {
    fn checked(self, now: i64) -> Option<Gateway> {
        let url = url::Url::parse(&self.base_url).ok()?;
        if url.scheme() != "https"
            || url.host_str().is_none()
            || !url.username().is_empty()
            || url.password().is_some()
            || url.path() != "/"
            || url.query().is_some()
            || url.fragment().is_some()
        {
            return None;
        }
        if !visible(&self.key, 4096)
            || !visible(&self.key_id, 128)
            || self.models.is_empty()
            || self.models.len() > MODELS_LIMIT
            || !self.models.iter().all(|model| visible(model, 256))
            || !self.models.contains(&self.default_model)
            || reqwest::header::HeaderName::from_bytes(self.agent_tag_header.as_bytes()).is_err()
            || !visible(&self.agent_tag_prefix, 128)
            || self
                .community_id
                .as_deref()
                .is_some_and(|id| !visible(id, 128) || id.contains(','))
            || !self.monthly_budget_usd.is_finite()
            || self.monthly_budget_usd < 0.0
            || self.refresh_after <= 0
            || self.expires_at <= now
        {
            return None;
        }
        Some(Gateway {
            base_url: url.origin().ascii_serialization(),
            key: Zeroizing::new(self.key),
            key_id: self.key_id,
            expires_at: self.expires_at,
            refresh_after: self.refresh_after,
            models: self.models,
            default_model: self.default_model,
            monthly_budget_usd: self.monthly_budget_usd,
            agent_tag_header: self.agent_tag_header,
            agent_tag_prefix: self.agent_tag_prefix,
            community_id: self.community_id,
        })
    }
}

/// What the answer of the route means: the gateway, or the state that stops it.
fn interpret(status: u16, body: &[u8], now: i64) -> Result<Gateway, State> {
    let code = || {
        serde_json::from_slice::<serde_json::Value>(body)
            .ok()
            .and_then(|value| {
                let error = value.get("error")?;
                error
                    .get("code")
                    .or(Some(error))
                    .and_then(|code| code.as_str().map(str::to_owned))
            })
    };
    match status {
        200 => serde_json::from_slice::<Answer>(body)
            .ok()
            .and_then(|answer| answer.gateway.checked(now))
            .ok_or(State::Unavailable),
        401 => Err(State::SignedOut),
        403 => Err(match code().as_deref() {
            Some("gateway_access_revoked") => State::Revoked,
            _ => State::NotAllowed,
        }),
        409 => Err(match code().as_deref() {
            Some("no_workspace") => State::NoWorkspace,
            Some("no_models") => State::NoModels,
            _ => State::Unavailable,
        }),
        _ => Err(State::Unavailable),
    }
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_secs() as i64)
}

/// What the app may know: never the key.
#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Status {
    state: State,
    #[serde(skip_serializing_if = "Option::is_none")]
    base_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    models: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    default_model: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    expires_at: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    monthly_budget_usd: Option<f64>,
}

impl Status {
    fn of(result: Result<Gateway, State>) -> Self {
        match result {
            Ok(gateway) => Self {
                state: State::Ready,
                base_url: Some(gateway.base_url),
                models: Some(gateway.models),
                default_model: Some(gateway.default_model),
                expires_at: Some(gateway.expires_at),
                monthly_budget_usd: Some(gateway.monthly_budget_usd),
            },
            Err(state) => Self {
                state,
                base_url: None,
                models: None,
                default_model: None,
                expires_at: None,
                monthly_budget_usd: None,
            },
        }
    }
}

/// Asks the server for the key, answering the session revision it asked with.
/// It gets the community the key is for (`None`: the runtime's default) and
/// whether to rotate.
type Fetch = Arc<
    dyn Fn(Option<String>, bool) -> BoxFuture<'static, Result<(String, Gateway), State>>
        + Send
        + Sync,
>;
/// The revision of the session that is signed in now, if any.
type Revision = Arc<dyn Fn() -> Option<String> + Send + Sync>;

/// How long a kept answer is used before the server is asked again, whatever
/// its `refresh_after`: the models the key may use change with the catalog,
/// and the app must see that without a restart.
const HELD_SECONDS: i64 = 300;

struct Kept {
    revision: String,
    gateway: Gateway,
    fetched_at: i64,
}

pub(crate) struct OrgGateway {
    fetch: Fetch,
    revision: Revision,
    /// One key per community, never shared across them. Held across a fetch,
    /// so launches that start together share one call.
    kept: Mutex<HashMap<Option<String>, Kept>>,
}

impl OrgGateway {
    pub(crate) fn new(identity: FederatedIdentity) -> Self {
        let current = identity.clone();
        Self::with(
            Arc::new(move |community, rotate| {
                let identity = identity.clone();
                Box::pin(async move { request(&identity, community.as_deref(), rotate).await })
            }),
            Arc::new(move || current.with_session(|_, revision, _| revision.to_owned())),
        )
    }
    fn with(fetch: Fetch, revision: Revision) -> Self {
        Self {
            fetch,
            revision,
            kept: Mutex::new(HashMap::new()),
        }
    }

    /// The key of `community` to use at `now`: the kept one of this session
    /// until its `refresh_after`, else a new one. A server that cannot be
    /// reached leaves a key that has not expired in use.
    async fn ready(
        &self,
        community: Option<&str>,
        now: i64,
        rotate: bool,
    ) -> Result<Gateway, State> {
        let mut all = self.kept.lock().await;
        let Some(revision) = (self.revision)() else {
            all.clear();
            return Err(State::SignedOut);
        };
        all.retain(|_, held| held.revision == revision);
        // One slot per community host, whether it came as a URL or a host.
        let slot = match community {
            Some(community) => Some(community_host(community).ok_or(State::Unavailable)?),
            None => None,
        };
        if !rotate {
            if let Some(held) = all.get(&slot) {
                if now < held.gateway.refresh_after
                    && now < held.gateway.expires_at
                    && now < held.fetched_at.saturating_add(HELD_SECONDS)
                {
                    return Ok(held.gateway.clone());
                }
            }
        }
        match (self.fetch)(slot.clone(), rotate).await {
            Ok((revision, gateway)) => {
                all.insert(
                    slot,
                    Kept {
                        revision,
                        gateway: gateway.clone(),
                        fetched_at: now,
                    },
                );
                Ok(gateway)
            }
            Err(State::Unavailable) => match all.get(&slot) {
                Some(held) if now < held.gateway.expires_at => Ok(held.gateway.clone()),
                _ => {
                    all.remove(&slot);
                    Err(State::Unavailable)
                }
            },
            Err(state) => {
                all.remove(&slot);
                Err(state)
            }
        }
    }
    async fn status_at(&self, community: Option<&str>, now: i64) -> Status {
        Status::of(self.ready(community, now, false).await)
    }
    /// Drops the kept key: the session ended or changed.
    pub(crate) async fn clear(&self) {
        self.kept.lock().await.clear();
    }
}

/// The bare lowercase host of a community, as the runtime's
/// `x-colmenis-community` header takes it: no scheme, port, path or trailing
/// dot. Accepts the `wss://` URL or a host. `None` when there is no valid host.
fn community_host(community: &str) -> Option<String> {
    let community = community.trim();
    if community
        .chars()
        .any(|c| c.is_whitespace() || c.is_control())
    {
        return None;
    }
    let url = if community.contains("://") {
        reqwest::Url::parse(community).ok()?
    } else {
        reqwest::Url::parse(&format!("wss://{community}")).ok()?
    };
    if !matches!(url.scheme(), "wss" | "ws" | "https" | "http") {
        return None;
    }
    let host = url.host_str()?.trim_end_matches('.');
    (!host.is_empty()).then(|| host.to_ascii_lowercase())
}

/// The key request: the session token as bearer and, when the agent runs in a
/// community (its `wss://` URL, as register-agent sends `community_url`), the
/// `x-colmenis-community` header with the community's bare host, so the runtime answers with that community's
/// key.
fn call(
    client: &reqwest::Client,
    url: &str,
    token: &str,
    community: Option<&str>,
    rotate: bool,
) -> Result<reqwest::RequestBuilder, State> {
    let mut bearer = reqwest::header::HeaderValue::from_str(&format!("Bearer {token}"))
        .map_err(|_| State::Unavailable)?;
    bearer.set_sensitive(true);
    let mut builder = client
        .post(url)
        .header(reqwest::header::AUTHORIZATION, bearer)
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .body(if rotate { r#"{"rotate":true}"# } else { "{}" });
    if let Some(community) = community {
        let host = community_host(community).ok_or(State::Unavailable)?;
        let value =
            reqwest::header::HeaderValue::from_str(&host).map_err(|_| State::Unavailable)?;
        builder = builder.header(COMMUNITY_HEADER, value);
    }
    Ok(builder)
}

/// Asks the agent runtime for the signed-in person's key, natively with the
/// session token. See [`call`] for what the request carries.
async fn request(
    identity: &FederatedIdentity,
    community: Option<&str>,
    rotate: bool,
) -> Result<(String, Gateway), State> {
    let (token, revision, url) = identity
        .with_session(|token, revision, config| {
            (
                token.clone(),
                revision.to_owned(),
                format!("{}{}{ROUTE}", config.identity_origin, config.api_base_path),
            )
        })
        .ok_or(State::SignedOut)?;
    let client = crate::federated_identity::protocol::client().map_err(|_| State::Unavailable)?;
    let mut response = call(&client, &url, &token, community, rotate)?
        .send()
        .await
        .map_err(|_| State::Unavailable)?;
    let status = response.status().as_u16();
    if response
        .content_length()
        .is_some_and(|length| length > BODY_LIMIT as u64)
    {
        return Err(State::Unavailable);
    }
    // The body holds the key: kept in memory that is wiped when dropped.
    let mut bytes = Zeroizing::new(Vec::new());
    while let Some(chunk) = response.chunk().await.map_err(|_| State::Unavailable)? {
        if chunk.len() > BODY_LIMIT - bytes.len() {
            return Err(State::Unavailable);
        }
        bytes.extend_from_slice(&chunk);
    }
    let result = interpret(status, &bytes, unix_now());
    if status == 401 {
        // A refusal alone never ends the session; ask the sign-in server.
        identity.recheck(&revision).await;
    }
    result.map(|gateway| (revision, gateway))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Harness {
    Claude,
    Goose,
}

/// The harness of `process_id` of `plugin` when it may be given the gateway:
/// the processes that run an organization agent's model turns.
pub(crate) fn harness(plugin: &str, process_id: &str) -> Option<Harness> {
    if crate::claude_key::may_have(plugin, process_id) {
        Some(Harness::Claude)
    } else if plugin == "colmenis.goose" && process_id == "goose" {
        Some(Harness::Goose)
    } else {
        None
    }
}

/// Variables that carry a personal credential or choose another provider.
const PERSONAL: &[&str] = &[
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "CLAUDE_CODE_OAUTH_TOKEN",
    "CLAUDE_CODE_OAUTH_REFRESH_TOKEN",
    "ANTHROPIC_CUSTOM_HEADERS",
    "AWS_BEARER_TOKEN_BEDROCK",
    "OPENAI_API_KEY",
    "OPENAI_CUSTOM_HEADERS",
    "OPENAI_ORGANIZATION",
    "OPENAI_PROJECT",
    "LITELLM_API_KEY",
    "LITELLM_CUSTOM_HEADERS",
    "GOOGLE_API_KEY",
    "GEMINI_API_KEY",
    "OPENROUTER_API_KEY",
    "GROQ_API_KEY",
    "XAI_API_KEY",
    "AZURE_OPENAI_API_KEY",
    "DATABRICKS_TOKEN",
    "TETRATE_API_KEY",
    "GITHUB_COPILOT_TOKEN",
];

/// The model family a gateway model name belongs to.
fn family<'a>(models: &'a [String], word: &str) -> Option<&'a String> {
    models
        .iter()
        .find(|model| model.to_ascii_lowercase().contains(word))
}

/// The variables that point `harness` at `gateway`, in order: `Some` sets one,
/// `None` removes one. Every personal credential and provider choice goes
/// first, so nothing a list or the plugin set outlives it. `requested` is the
/// model the agent asked for; one the gateway does not offer gives way to its
/// default. `agent` is the agent's key, in lowercase hex.
pub(crate) fn env(
    gateway: &Gateway,
    harness: Harness,
    agent: &str,
    requested: Option<&str>,
) -> Result<Vec<(String, Option<String>)>, String> {
    if agent.len() != 64
        || !agent
            .bytes()
            .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    {
        return Err("An organization agent needs its own key to use the gateway".into());
    }
    let mut ops: Vec<(String, Option<String>)> = PERSONAL
        .iter()
        .chain(crate::agent_env::blocked())
        .map(|name| ((*name).to_owned(), None))
        .collect();
    let mut set = |name: &str, value: &str| ops.push((name.to_owned(), Some(value.to_owned())));
    let model = requested
        .filter(|model| gateway.models.iter().any(|offered| offered == model))
        .unwrap_or(&gateway.default_model);
    let community = gateway
        .community_id
        .as_deref()
        .map(|id| format!(",{COMMUNITY_TAG}{id}"))
        .unwrap_or_default();
    let tag = format!(
        "{}: {}{agent}{community}",
        gateway.agent_tag_header, gateway.agent_tag_prefix
    );
    match harness {
        Harness::Claude => {
            set("ANTHROPIC_BASE_URL", &gateway.base_url);
            set("ANTHROPIC_AUTH_TOKEN", &gateway.key);
            set("ANTHROPIC_CUSTOM_HEADERS", &tag);
            set("ANTHROPIC_MODEL", model);
            for (variable, word) in [
                ("ANTHROPIC_DEFAULT_OPUS_MODEL", "opus"),
                ("ANTHROPIC_DEFAULT_SONNET_MODEL", "sonnet"),
                ("ANTHROPIC_DEFAULT_HAIKU_MODEL", "haiku"),
            ] {
                // A family the gateway lacks maps to its default, so a Claude
                // alias never reaches a model the key may not use.
                set(
                    variable,
                    family(&gateway.models, word).unwrap_or(&gateway.default_model),
                );
            }
            set("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1");
        }
        Harness::Goose => {
            set("GOOSE_PROVIDER", "litellm");
            set("LITELLM_HOST", &gateway.base_url);
            set("LITELLM_API_KEY", &gateway.key);
            set("LITELLM_CUSTOM_HEADERS", &tag);
            set("GOOSE_MODEL", model);
        }
    }
    Ok(ops)
}

/// Adds the gateway to `command` for a launch that asks for `SECRET`, after
/// every other variable is set so it wins over them. A launch that may not have
/// it, or finds no ready gateway, fails: never with a personal key instead.
#[allow(clippy::too_many_arguments)]
pub(crate) async fn apply(
    command: &mut tokio::process::Command,
    secrets: &[String],
    plugin: &str,
    process_id: &str,
    revision: &str,
    agent: Option<&str>,
    community: Option<&str>,
    environment: &std::collections::HashMap<String, Option<String>>,
    gateway: &OrgGateway,
) -> Result<(), String> {
    if !secrets.iter().any(|secret| secret == SECRET) {
        return Ok(());
    }
    let harness = harness(plugin, process_id)
        .filter(|_| revision == "bundled")
        .ok_or("That secret is not available to this process")?;
    let agent = agent.ok_or("An organization agent needs its own key to use the gateway")?;
    let ready = gateway
        .ready(community, unix_now(), false)
        .await
        .map_err(|state| state.refusal().to_owned())?;
    let requested = match harness {
        Harness::Claude => environment.get("ANTHROPIC_MODEL"),
        Harness::Goose => environment.get("GOOSE_MODEL"),
    }
    .and_then(Option::as_deref);
    for (name, value) in env(&ready, harness, agent, requested)? {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
    Ok(())
}

/// Drops the kept key when the session ends or another account signs in.
pub(crate) fn watch(identity: &FederatedIdentity, gateway: Arc<OrgGateway>) {
    let mut changes = identity.account_changes();
    tauri::async_runtime::spawn(async move {
        while changes.changed().await.is_ok() {
            let change = changes.borrow_and_update().clone();
            if matches!(
                change,
                Some(
                    SessionChange::SignedOut
                        | SessionChange::AccountChanged
                        | SessionChange::Expired
                )
            ) {
                gateway.clear().await;
            }
        }
    });
}

/// The gateway as the app may see it: never the key.
#[tauri::command]
pub(crate) async fn org_gateway_status(
    gateway: tauri::State<'_, Arc<OrgGateway>>,
    community: Option<String>,
) -> Result<Status, String> {
    Ok(gateway.status_at(community.as_deref(), unix_now()).await)
}

#[cfg(test)]
#[path = "org_gateway_tests.rs"]
mod tests;
