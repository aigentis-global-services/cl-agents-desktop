use super::*;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex as StdMutex;

const NOW: i64 = 1_767_000_000;
const KEY: &str = "sk-test-org-gateway-key";
const AGENT: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

fn body(change: impl FnOnce(&mut Value)) -> Vec<u8> {
    let mut value = json!({
        "gateway": {
            "base_url": "https://ai-gateway.dev.colmenis.ai",
            "key": KEY,
            "key_id": "7f0c7d9e-0000-4000-8000-000000000001",
            "expires_at": NOW + 30 * 86_400,
            "refresh_after": NOW + 23 * 86_400,
            "models": ["claude-sonnet-5", "claude-opus-5-5", "claude-haiku-4-5"],
            "default_model": "claude-sonnet-5",
            "monthly_budget_usd": 20,
            "agent_tag_header": "x-litellm-tags",
            "agent_tag_prefix": "colmenis-agent:"
        }
    });
    change(&mut value["gateway"]);
    serde_json::to_vec(&value).unwrap()
}

fn gateway() -> Gateway {
    interpret(200, &body(|_| {}), NOW).unwrap()
}

#[test]
fn a_contract_response_becomes_a_gateway() {
    let gateway = gateway();
    assert_eq!(gateway.base_url, "https://ai-gateway.dev.colmenis.ai");
    assert_eq!(&*gateway.key, KEY);
    assert_eq!(gateway.default_model, "claude-sonnet-5");
    assert_eq!(gateway.models.len(), 3);
    assert_eq!(gateway.refresh_after, NOW + 23 * 86_400);
    assert_eq!(gateway.monthly_budget_usd, 20.0);
}

#[test]
fn a_trailing_slash_on_the_base_url_is_dropped() {
    let gateway = interpret(
        200,
        &body(|g| g["base_url"] = json!("https://ai-gateway.dev.colmenis.ai/")),
        NOW,
    )
    .unwrap();
    assert_eq!(gateway.base_url, "https://ai-gateway.dev.colmenis.ai");
}

#[test]
fn a_response_that_breaks_the_contract_is_unavailable() {
    type Change = Box<dyn Fn(&mut Value)>;
    let cases: Vec<(&str, Change)> = vec![
        (
            "http",
            Box::new(|g| g["base_url"] = json!("http://ai-gateway.example")),
        ),
        (
            "path",
            Box::new(|g| g["base_url"] = json!("https://ai-gateway.example/v1")),
        ),
        (
            "userinfo",
            Box::new(|g| g["base_url"] = json!("https://a:b@ai-gateway.example")),
        ),
        ("empty key", Box::new(|g| g["key"] = json!(""))),
        (
            "newline in key",
            Box::new(|g| g["key"] = json!("sk-test\nx")),
        ),
        ("no models", Box::new(|g| g["models"] = json!([]))),
        ("blank model", Box::new(|g| g["models"] = json!(["a", " "]))),
        (
            "default not offered",
            Box::new(|g| g["default_model"] = json!("other")),
        ),
        (
            "bad header",
            Box::new(|g| g["agent_tag_header"] = json!("x tags")),
        ),
        (
            "bad prefix",
            Box::new(|g| g["agent_tag_prefix"] = json!("a\r\nb: ")),
        ),
        ("empty key id", Box::new(|g| g["key_id"] = json!(""))),
        ("expired", Box::new(|g| g["expires_at"] = json!(NOW - 1))),
        (
            "negative budget",
            Box::new(|g| g["monthly_budget_usd"] = json!(-1)),
        ),
        (
            "missing field",
            Box::new(|g| {
                g.as_object_mut().unwrap().remove("refresh_after");
            }),
        ),
        (
            "string seconds",
            Box::new(|g| g["expires_at"] = json!("1767916800")),
        ),
    ];
    for (name, change) in cases {
        assert_eq!(
            interpret(200, &body(change), NOW).err(),
            Some(State::Unavailable),
            "{name}"
        );
    }
    assert_eq!(
        interpret(200, b"not json", NOW).err(),
        Some(State::Unavailable)
    );
}

fn error(code: &str) -> Vec<u8> {
    serde_json::to_vec(&json!({"error": {"code": code, "message": "x"}})).unwrap()
}

#[test]
fn refusals_map_to_typed_states() {
    for (status, code, state) in [
        (401, "session_expired", State::SignedOut),
        (401, "session_required", State::SignedOut),
        (403, "gateway_access_revoked", State::Revoked),
        (403, "authorization_denied", State::NotAllowed),
        (403, "something_new", State::NotAllowed),
        (409, "no_workspace", State::NoWorkspace),
        (409, "no_models", State::NoModels),
        (409, "something_new", State::Unavailable),
        (503, "temporarily_unavailable", State::Unavailable),
        (500, "internal", State::Unavailable),
        (400, "invalid_request", State::Unavailable),
    ] {
        assert_eq!(
            interpret(status, &error(code), NOW).err(),
            Some(state),
            "{status} {code}"
        );
    }
    assert_eq!(interpret(403, b"", NOW).err(), Some(State::NotAllowed));
}

/// A fake server: answers with the queued results and counts the calls.
struct Server {
    answers: StdMutex<Vec<Result<Gateway, State>>>,
    calls: AtomicUsize,
    rotated: StdMutex<Vec<bool>>,
    communities: StdMutex<Vec<Option<String>>>,
    revision: StdMutex<Option<String>>,
}
fn serve(answers: Vec<Result<Gateway, State>>) -> (Arc<Server>, OrgGateway) {
    let server = Arc::new(Server {
        answers: StdMutex::new(answers),
        calls: AtomicUsize::new(0),
        rotated: StdMutex::default(),
        communities: StdMutex::default(),
        revision: StdMutex::new(Some("one".into())),
    });
    let fetch_server = server.clone();
    let revision_server = server.clone();
    let host = OrgGateway::with(
        Arc::new(move |community, rotate| {
            let server = fetch_server.clone();
            Box::pin(async move {
                server.calls.fetch_add(1, Ordering::SeqCst);
                server.rotated.lock().unwrap().push(rotate);
                server.communities.lock().unwrap().push(community);
                let revision = server
                    .revision
                    .lock()
                    .unwrap()
                    .clone()
                    .ok_or(State::SignedOut)?;
                let mut answers = server.answers.lock().unwrap();
                let next = if answers.len() > 1 {
                    answers.remove(0)
                } else {
                    answers[0].clone()
                };
                next.map(|gateway| (revision, gateway))
            })
        }),
        Arc::new(move || revision_server.revision.lock().unwrap().clone()),
    );
    (server, host)
}
fn calls(server: &Server) -> usize {
    server.calls.load(Ordering::SeqCst)
}

#[tokio::test]
async fn the_answer_is_kept_for_minutes_so_catalog_changes_reach_the_app() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(None, NOW, false).await.unwrap();
    host.ready(None, NOW + 60, false).await.unwrap();
    assert_eq!(calls(&server), 1);
    host.ready(None, NOW + 301, false).await.unwrap();
    assert_eq!(calls(&server), 2);
    assert_eq!(*server.rotated.lock().unwrap(), vec![false, false]);
}

#[tokio::test]
async fn a_rotation_is_asked_for_and_replaces_the_kept_key() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(None, NOW, false).await.unwrap();
    host.ready(None, NOW, true).await.unwrap();
    assert_eq!(*server.rotated.lock().unwrap(), vec![false, true]);
}

#[tokio::test]
async fn a_new_session_gets_its_own_key() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(None, NOW, false).await.unwrap();
    *server.revision.lock().unwrap() = Some("two".into());
    host.ready(None, NOW, false).await.unwrap();
    assert_eq!(calls(&server), 2);
}

#[tokio::test]
async fn signing_out_drops_the_key_and_asks_for_nothing() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(None, NOW, false).await.unwrap();
    *server.revision.lock().unwrap() = None;
    assert_eq!(
        host.ready(None, NOW, false).await.err(),
        Some(State::SignedOut)
    );
    assert_eq!(calls(&server), 1);
    *server.revision.lock().unwrap() = Some("one".into());
    host.ready(None, NOW, false).await.unwrap();
    assert_eq!(calls(&server), 2);
}

#[tokio::test]
async fn clear_drops_the_key() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(None, NOW, false).await.unwrap();
    host.clear().await;
    host.ready(None, NOW, false).await.unwrap();
    assert_eq!(calls(&server), 2);
}

#[tokio::test]
async fn an_unreachable_server_keeps_a_key_that_has_not_expired() {
    let (_, host) = serve(vec![Ok(gateway()), Err(State::Unavailable)]);
    host.ready(None, NOW, false).await.unwrap();
    let late = NOW + 24 * 86_400;
    assert_eq!(&*host.ready(None, late, false).await.unwrap().key, KEY);
    let expired = NOW + 31 * 86_400;
    assert_eq!(
        host.ready(None, expired, false).await.err(),
        Some(State::Unavailable)
    );
}

#[tokio::test]
async fn a_revocation_drops_the_key_at_once() {
    let (_, host) = serve(vec![Ok(gateway()), Err(State::Revoked)]);
    host.ready(None, NOW, false).await.unwrap();
    let late = NOW + 24 * 86_400;
    assert_eq!(
        host.ready(None, late, false).await.err(),
        Some(State::Revoked)
    );
    assert_eq!(
        host.ready(None, NOW, false).await.err(),
        Some(State::Revoked)
    );
}

#[tokio::test]
async fn the_status_never_carries_the_key() {
    let (_, host) = serve(vec![Ok(gateway())]);
    let status = host.status_at(None, NOW).await;
    let text = serde_json::to_string(&status).unwrap();
    assert!(!text.contains(KEY), "{text}");
    let value: Value = serde_json::from_str(&text).unwrap();
    assert_eq!(value["state"], "ready");
    assert_eq!(value["baseUrl"], "https://ai-gateway.dev.colmenis.ai");
    assert_eq!(value["defaultModel"], "claude-sonnet-5");
    assert_eq!(value["monthlyBudgetUsd"], 20.0);
    assert_eq!(value["models"].as_array().unwrap().len(), 3);
    assert!(value.get("key").is_none());
}

#[tokio::test]
async fn a_state_without_a_gateway_reports_only_the_state() {
    for (error, name) in [
        (State::Revoked, "revoked"),
        (State::NotAllowed, "not_allowed"),
        (State::NoWorkspace, "no_workspace"),
        (State::NoModels, "no_models"),
        (State::SignedOut, "signed_out"),
        (State::Unavailable, "unavailable"),
    ] {
        let (_, host) = serve(vec![Err(error)]);
        let value = serde_json::to_value(host.status_at(None, NOW).await).unwrap();
        assert_eq!(value, json!({"state": name}));
    }
}

fn pairs(ops: Vec<(String, Option<String>)>) -> std::collections::HashMap<String, Option<String>> {
    ops.into_iter().collect()
}

#[test]
fn claude_code_is_pointed_at_the_gateway_with_the_agents_tag() {
    let env = pairs(env(&gateway(), Harness::Claude, AGENT, None).unwrap());
    let set = |name: &str| env.get(name).cloned().flatten();
    assert_eq!(
        set("ANTHROPIC_BASE_URL").as_deref(),
        Some("https://ai-gateway.dev.colmenis.ai")
    );
    assert_eq!(set("ANTHROPIC_AUTH_TOKEN").as_deref(), Some(KEY));
    assert_eq!(
        set("ANTHROPIC_CUSTOM_HEADERS").as_deref(),
        Some(format!("x-litellm-tags: colmenis-agent:{AGENT}").as_str())
    );
    assert_eq!(set("ANTHROPIC_MODEL").as_deref(), Some("claude-sonnet-5"));
    assert_eq!(
        set("ANTHROPIC_DEFAULT_OPUS_MODEL").as_deref(),
        Some("claude-opus-5-5")
    );
    assert_eq!(
        set("ANTHROPIC_DEFAULT_SONNET_MODEL").as_deref(),
        Some("claude-sonnet-5")
    );
    assert_eq!(
        set("ANTHROPIC_DEFAULT_HAIKU_MODEL").as_deref(),
        Some("claude-haiku-4-5")
    );
    assert_eq!(
        set("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC").as_deref(),
        Some("1")
    );
    for removed in [
        "ANTHROPIC_API_KEY",
        "OPENAI_API_KEY",
        "CLAUDE_CODE_USE_BEDROCK",
        "CLAUDE_CODE_USE_VERTEX",
        "CLAUDE_CODE_OAUTH_TOKEN",
        "ANTHROPIC_BEDROCK_BASE_URL",
    ] {
        assert_eq!(env.get(removed), Some(&None), "{removed}");
    }
}

#[test]
fn a_family_without_a_gateway_model_maps_to_the_default() {
    let only = interpret(
        200,
        &body(|g| {
            g["models"] = json!(["team-model"]);
            g["default_model"] = json!("team-model");
        }),
        NOW,
    )
    .unwrap();
    let env = pairs(env(&only, Harness::Claude, AGENT, None).unwrap());
    assert_eq!(env.get("ANTHROPIC_MODEL"), Some(&Some("team-model".into())));
    for variable in [
        "ANTHROPIC_DEFAULT_OPUS_MODEL",
        "ANTHROPIC_DEFAULT_SONNET_MODEL",
        "ANTHROPIC_DEFAULT_HAIKU_MODEL",
    ] {
        assert_eq!(
            env.get(variable),
            Some(&Some("team-model".into())),
            "{variable}"
        );
    }
}

#[test]
fn a_requested_model_is_used_only_when_the_gateway_offers_it() {
    let model = |requested| {
        pairs(env(&gateway(), Harness::Claude, AGENT, requested).unwrap())["ANTHROPIC_MODEL"]
            .clone()
    };
    assert_eq!(
        model(Some("claude-opus-5-5")).as_deref(),
        Some("claude-opus-5-5")
    );
    assert_eq!(model(Some("gpt-9")).as_deref(), Some("claude-sonnet-5"));
}

#[test]
fn goose_is_pointed_at_the_litellm_provider() {
    let env = pairs(env(&gateway(), Harness::Goose, AGENT, Some("claude-haiku-4-5")).unwrap());
    let set = |name: &str| env.get(name).cloned().flatten();
    assert_eq!(set("GOOSE_PROVIDER").as_deref(), Some("litellm"));
    assert_eq!(
        set("LITELLM_HOST").as_deref(),
        Some("https://ai-gateway.dev.colmenis.ai")
    );
    assert_eq!(set("LITELLM_API_KEY").as_deref(), Some(KEY));
    assert_eq!(
        set("LITELLM_CUSTOM_HEADERS").as_deref(),
        Some(format!("x-litellm-tags: colmenis-agent:{AGENT}").as_str())
    );
    assert_eq!(set("GOOSE_MODEL").as_deref(), Some("claude-haiku-4-5"));
    for removed in [
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
        "OPENAI_HOST",
        "LITELLM_BASE_PATH",
    ] {
        assert_eq!(env.get(removed), Some(&None), "{removed}");
    }
}

#[test]
fn only_a_hex_agent_key_may_be_tagged() {
    for agent in [
        "",
        "AAAA",
        &AGENT.to_uppercase(),
        &AGENT[1..],
        &format!("{AGENT}0"),
        "x\ny",
    ] {
        assert!(
            env(&gateway(), Harness::Claude, agent, None).is_err(),
            "{agent:?}"
        );
        assert!(
            env(&gateway(), Harness::Goose, agent, None).is_err(),
            "{agent:?}"
        );
    }
}

#[test]
fn only_claude_and_goose_harness_processes_may_have_the_gateway() {
    assert_eq!(
        harness("colmenis.claude-code", "claude-sh"),
        Some(Harness::Claude)
    );
    assert_eq!(
        harness("colmenis.claude-code", "claude-protected-arm64"),
        Some(Harness::Claude)
    );
    assert_eq!(harness("colmenis.goose", "goose"), Some(Harness::Goose));
    assert_eq!(harness("colmenis.goose", "read-protected"), None);
    assert_eq!(harness("colmenis.claude-code", "read"), None);
    assert_eq!(harness("colmenis.codex", "codex"), None);
    assert_eq!(harness("colmenis.pi", "pi"), None);
    assert_eq!(harness("evil.plugin", "claude-sh"), None);
}

const ACME: &str = "wss://acme-sales.relay.dev.colmenis.ai";
const OTHER: &str = "wss://acme-support.relay.dev.colmenis.ai";
const ACME_HOST: &str = "acme-sales.relay.dev.colmenis.ai";
const OTHER_HOST: &str = "acme-support.relay.dev.colmenis.ai";

fn request_of(community: Option<&str>) -> reqwest::Request {
    let client = reqwest::Client::new();
    call(
        &client,
        "https://builderlab.dev.colmenis.ai/api/goose/v3/beekeeper/get-gateway-key",
        "t",
        community,
        false,
    )
    .unwrap()
    .build()
    .unwrap()
}

#[test]
fn the_active_community_is_sent_in_the_request_header() {
    let request = request_of(Some(ACME));
    assert_eq!(request.headers()["x-colmenis-community"], ACME_HOST);
    assert!(request_of(None)
        .headers()
        .get("x-colmenis-community")
        .is_none());
}

#[test]
fn a_community_that_is_not_a_header_value_is_unavailable() {
    let client = reqwest::Client::new();
    assert_eq!(
        call(&client, "https://x.example/", "t", Some("a\nb"), false).err(),
        Some(State::Unavailable)
    );
}

#[test]
fn the_community_tag_is_added_next_to_the_agent_tag_when_the_runtime_names_it() {
    let with = interpret(200, &body(|g| g["community_id"] = json!("c-123")), NOW).unwrap();
    let claude = pairs(env(&with, Harness::Claude, AGENT, None).unwrap());
    assert_eq!(
        claude["ANTHROPIC_CUSTOM_HEADERS"].as_deref(),
        Some(format!("x-litellm-tags: colmenis-agent:{AGENT},colmenis-community:c-123").as_str())
    );
    let goose = pairs(env(&with, Harness::Goose, AGENT, None).unwrap());
    assert!(goose["LITELLM_CUSTOM_HEADERS"]
        .as_deref()
        .unwrap()
        .ends_with(",colmenis-community:c-123"));
}

#[test]
fn no_community_tag_without_a_community_id() {
    for change in [None, Some(Value::Null)] {
        let without = interpret(
            200,
            &body(|g| {
                if let Some(value) = change {
                    g["community_id"] = value;
                }
            }),
            NOW,
        )
        .unwrap();
        let claude = pairs(env(&without, Harness::Claude, AGENT, None).unwrap());
        assert_eq!(
            claude["ANTHROPIC_CUSTOM_HEADERS"].as_deref(),
            Some(format!("x-litellm-tags: colmenis-agent:{AGENT}").as_str())
        );
    }
}

#[test]
fn a_community_id_that_cannot_be_a_tag_breaks_the_contract() {
    for bad in [json!(""), json!("a,b"), json!("a b"), json!(7)] {
        assert_eq!(
            interpret(200, &body(|g| g["community_id"] = bad.clone()), NOW).err(),
            Some(State::Unavailable),
            "{bad}"
        );
    }
}

#[tokio::test]
async fn each_community_gets_its_own_key_and_none_is_reused_across_them() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(Some(ACME), NOW, false).await.unwrap();
    host.ready(Some(ACME), NOW, false).await.unwrap();
    assert_eq!(calls(&server), 1);
    host.ready(Some(OTHER), NOW, false).await.unwrap();
    assert_eq!(calls(&server), 2);
    host.ready(Some(ACME), NOW, false).await.unwrap();
    host.ready(Some(OTHER), NOW, false).await.unwrap();
    assert_eq!(calls(&server), 2);
    assert_eq!(
        *server.communities.lock().unwrap(),
        vec![Some(ACME_HOST.to_owned()), Some(OTHER_HOST.to_owned())]
    );
}

#[test]
fn only_the_lowercase_host_of_the_community_is_sent() {
    for value in [
        "wss://Acme-Sales.Relay.Dev.Colmenis.ai:443/path?q=1",
        "https://acme-sales.relay.dev.colmenis.ai./",
        ACME_HOST,
    ] {
        assert_eq!(
            request_of(Some(value)).headers()["x-colmenis-community"],
            ACME_HOST,
            "{value}"
        );
    }
}

#[test]
fn a_community_without_a_valid_host_is_refused_not_sent() {
    for bad in ["", "wss://", "ftp://acme.example", "not a url", "wss://a b"] {
        let client = reqwest::Client::new();
        assert!(
            call(&client, "https://b.example/x", "t", Some(bad), false).is_err(),
            "{bad}"
        );
    }
}

#[tokio::test]
async fn a_url_and_its_host_share_one_key_slot() {
    let (server, host) = serve(vec![Ok(gateway())]);
    host.ready(Some(ACME), NOW, false).await.unwrap();
    host.ready(Some(ACME_HOST), NOW, false).await.unwrap();
    host.ready(
        Some("WSS://ACME-SALES.relay.dev.colmenis.ai:443/x"),
        NOW,
        false,
    )
    .await
    .unwrap();
    assert_eq!(calls(&server), 1);
}

#[tokio::test]
async fn an_invalid_community_never_reaches_the_server() {
    let (server, host) = serve(vec![Ok(gateway())]);
    assert_eq!(
        host.ready(Some("wss://"), NOW, false).await.err(),
        Some(State::Unavailable)
    );
    assert_eq!(calls(&server), 0);
}

#[tokio::test]
async fn a_revocation_in_one_community_leaves_the_others_keys() {
    let (_, host) = serve(vec![Ok(gateway()), Err(State::Revoked)]);
    host.ready(Some(ACME), NOW, false).await.unwrap();
    assert_eq!(
        host.ready(Some(OTHER), NOW, false).await.err(),
        Some(State::Revoked)
    );
    host.ready(Some(ACME), NOW, false).await.unwrap();
}

#[cfg(unix)]
mod spawn {
    use super::*;
    use crate::agent_env::tests::{envs, set, ADA};
    use crate::host_process::set_environment;
    use std::ffi::OsStr;
    use tokio::process::Command;

    async fn printed(
        secrets: &[&str],
        plugin: &str,
        process: &str,
        agent: Option<&str>,
        community: Option<&str>,
        host: &OrgGateway,
    ) -> Result<std::collections::HashMap<String, String>, String> {
        let (lists, _) = envs();
        lists
            .set_device(vec![
                set("ANTHROPIC_API_KEY", "sk-test-device"),
                set("OPENAI_API_KEY", "sk-test-device-openai"),
            ])
            .await
            .unwrap();
        lists
            .set(ADA, vec![set("ANTHROPIC_API_KEY", "sk-test-own")], || {
                Ok(true)
            })
            .await
            .unwrap();
        let agent_env = lists.for_process(Some(ADA)).await;
        let environment = std::collections::HashMap::from([(
            "ANTHROPIC_BASE_URL".to_owned(),
            Some("https://plugin.example".to_owned()),
        )]);
        let mut command = Command::new("/usr/bin/printenv");
        set_environment(
            &mut command,
            &[],
            &agent_env,
            OsStr::new("/usr/bin:/bin"),
            &environment,
            "0",
        )
        .unwrap();
        let secrets: Vec<String> = secrets.iter().map(|s| (*s).to_owned()).collect();
        apply(
            &mut command,
            &secrets,
            plugin,
            process,
            "bundled",
            agent,
            community,
            &environment,
            host,
        )
        .await?;
        let output = String::from_utf8(command.output().await.unwrap().stdout).unwrap();
        Ok(output
            .lines()
            .filter_map(|line| line.split_once('='))
            .map(|(name, value)| (name.to_owned(), value.to_owned()))
            .collect())
    }

    #[tokio::test]
    async fn the_gateway_wins_over_every_list_and_the_plugins_environment() {
        let (_, host) = serve(vec![Ok(gateway())]);
        let env = printed(
            &["agent-env", "org-gateway"],
            "colmenis.claude-code",
            "claude-sh",
            Some(AGENT),
            None,
            &host,
        )
        .await
        .unwrap();
        assert_eq!(
            env["ANTHROPIC_BASE_URL"],
            "https://ai-gateway.dev.colmenis.ai"
        );
        assert_eq!(env["ANTHROPIC_AUTH_TOKEN"], KEY);
        assert!(!env.contains_key("ANTHROPIC_API_KEY"));
        assert!(!env.contains_key("OPENAI_API_KEY"));
        assert!(env["ANTHROPIC_CUSTOM_HEADERS"].ends_with(AGENT));
    }

    #[tokio::test]
    async fn no_ready_gateway_fails_the_spawn_instead_of_using_personal_keys() {
        let (_, host) = serve(vec![Err(State::Revoked)]);
        let error = printed(
            &["org-gateway"],
            "colmenis.claude-code",
            "claude-sh",
            Some(AGENT),
            None,
            &host,
        )
        .await
        .unwrap_err();
        assert!(error.contains("revoked"), "{error}");
    }

    #[tokio::test]
    async fn a_process_that_may_not_have_the_gateway_is_refused() {
        let (_, host) = serve(vec![Ok(gateway())]);
        for (plugin, process) in [
            ("colmenis.codex", "codex"),
            ("colmenis.claude-code", "read"),
            ("x", "claude-sh"),
        ] {
            assert!(
                printed(&["org-gateway"], plugin, process, Some(AGENT), None, &host)
                    .await
                    .is_err()
            );
        }
        assert!(printed(
            &["org-gateway"],
            "colmenis.claude-code",
            "claude-sh",
            None,
            None,
            &host
        )
        .await
        .is_err());
    }

    #[tokio::test]
    async fn a_launch_that_does_not_ask_gets_nothing_and_never_fetches() {
        let (server, host) = serve(vec![Ok(gateway())]);
        let env = printed(
            &["agent-env"],
            "colmenis.claude-code",
            "claude-sh",
            Some(AGENT),
            None,
            &host,
        )
        .await
        .unwrap();
        assert_eq!(calls(&server), 0);
        assert!(!env.contains_key("ANTHROPIC_AUTH_TOKEN"));
    }

    #[tokio::test]
    async fn a_launch_asks_for_the_key_of_its_own_community() {
        let (server, host) = serve(vec![Ok(gateway())]);
        for community in [ACME, OTHER] {
            printed(
                &["org-gateway"],
                "colmenis.claude-code",
                "claude-sh",
                Some(AGENT),
                Some(community),
                &host,
            )
            .await
            .unwrap();
        }
        assert_eq!(
            *server.communities.lock().unwrap(),
            vec![Some(ACME_HOST.to_owned()), Some(OTHER_HOST.to_owned())]
        );
    }
}
