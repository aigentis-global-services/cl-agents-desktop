# Builderlab

One Builderlab account for communities and agents that Builderlab hosts for you, so they keep working even when Colmenis is closed.

## Getting started

1. Go to **Settings → Plugins → Builderlab** and choose **Sign in with Builderlab**.
2. To host a community, open **Communities** and choose **Create**. Colmenis opens the join for the new community at once; publish your profile there and it opens and appears in the community picker. **Copy address** in its **…** menu shares the address with others. The copy hint dismisses with Escape; **Refresh** sits beside search.
3. To host an agent, in **Agents** choose **New agent** and pick **Builderlab** under **Remote** in the **Harness** menu. It can answer while your desktop is off, but cannot open files on your computer.
4. If signed out, choose the small **Sign in** button beside Harness. Model, Thinking and Create agent stay disabled until sign-in completes. Choose a model and thinking level, optionally add instructions, then choose **Create agent**. Review the introduction and choose **Let’s go** to create it.
5. Edit model settings and instructions later in **Identity**. Opening it attempts sign-in automatically if needed. The compact action beside Harness shows a spinner that cancels browser sign-in on click. The resting signed-out hint explains that sign-in enables editing while messaging still works. Cancellation, timeout and login failures wait for an explicit inline retry. Sheets are reserved for settings or account-access errors. Instructions appear after sign-in. Native account-access errors open **Identity → Organization sign-in** without ending the shared session. In live development, **Use another account** ends the broker session and opens `/logout` in your browser. A cancellable spinner then waits three seconds before showing **Retry** beside Harness. Sign in with the other account in the browser, return to Colmenis, then click Retry to check broker access.

While signed in, Identity shows a cloud beside “Remote agent”, with “Runs on a
Builderlab machine” underneath and a “See usage and billing” link to your Builderlab
server's site. Workspace in Settings explains that the remote
runtime is shared with your other agents in the workspace by default, alongside
availability and file access. These hints stay hidden while signed out or signing in.
Current remote activity steps show a cloud that pulses while working and stays
still with reduced motion.
Cards and pane headings omit location captions. Both @ menus show
Remote for known remote agents, alongside membership details.
Local agents get no location caption. The Harness menu groups types under
Remote and Local; local agents have no execution hint.
Activity shows its transcript and feed guidance without a separate workspace
note. Only the creation introduction speaks in the agent’s voice.

---

# Builderlab

## Apps pilot

Local agents can create, deploy, inspect readiness, share and open Apps Platform
apps using the Builderlab sign-in, the native NIP-FI session: native sends it to
the control plane, so the renderer never holds it. `apps_contract` reports the selected
tenant's runtimes and schema location. Creation checks that contract and supports
`static` and `fetch-js`; it repeats the selected runtime through reservation and
initialization. The executable profile returns the required asset manifest and
bindings, even when its handler serves all content itself.

Sharing follows the one-workspace model: `apps_visibility` switches an app
between everyone in the owner's workspace and only the owner, and
`apps_community` grants or revokes a Colmenis community at the grant revision it just
read. `apps_visibility` keeps existing viewers and community grants.

Every tenant uses the same authenticated control-plane boundary: the server must
grant Builderlab access to the current workspace/account. These tools do not
enable a workspace or bypass its policy. A denied request preserves the server's
permission error. Check the contract before choosing a profile because a tenant
need not support static hosting.

After an accepted deployment, readiness errors preserve its app, version,
deployment and rollout IDs. `apps_status` checks those exact IDs without uploading
again. A failed reservation or initialization names the planned app ID; inspect or
resume that app before creating another one. Automatic reservation recovery and
hosted tool declarations are separate work.

The macOS app panel uses the same sign-in for viewing. Native code exchanges the
NIP-FI session on the identity origin's API (in live development, the broker's
sign-in on the broker) for a restricted viewer credential and absolute expiry,
then installs the HttpOnly/Secure viewer cookie before opening the original app
URL. The guest never receives the session token. App authorization and consent
still run at ingress.
Opening a different tenant's app never forwards the current account's credential.

Each account has its own website storage, kept across sign-ins and restarts, so
an app's own website login persists while native exchange is unavailable. Signing
out or changing accounts closes live and retained guests. Canceling sign-in or
disposing the plugin closes its local guests without ending the native session.
Other platforms do not expose the app panel. Apps that require pre-app consent
still use the existing canonical browser authentication gate.

## Remote agents

The bundled `block.builderlab` plugin adds Settings → Plugins → Builderlab: one
sign-in, the native NIP-FI session (or in live development the broker's), then
hosted communities (`communities/`) and remote agents.
With a configured Builderlab, it also registers
`block.builderlab/builderlab` in Agents' new-agent type picker.
`adapter-type/` connects this hosted type to Beekeeper: provision registers the
agent, activation submits the owner proof and community supplied by Agents, and
removal deletes the provider runtime. Agents owns unfinished setup recovery and
the runtime-tagged community registration; the provider keeps the key and runs
the agent even while Colmenis is closed. On desktop, creation has a small Sign in
action beside Harness. Create agent stays disabled until sign-in completes;
Model and Thinking remain visible but disabled while signed out. The action
starts the shared native sign-in and shows a clickable loading spinner that
cancels browser sign-in, matching the agent pane. Account verification keeps
the spinner without cancellation. Login errors stay in the form; failed or
cancelled sign-in preserves the draft for retry. Confirmed deletion still
starts sign-in when needed and continues after it succeeds. Both flows share
an existing sign-in attempt. Deletion's wait has no cancellation control;
disabling the plugin or closing Colmenis also cancels it. Sign-out lives in
Identity → Organization sign-in, because community sign-in shares the session.
Beekeeper accepts an owner proof only from the Colmenis key bound to the signed-in
Builderlab account. After sign-in, and again before each activation, the plugin
checks `/v1/colmenis/nostr-identities/current` and binds an unbound account to this
device's key through the native kind 24243 signer, which accepts only
production Builderlab or this build's Builderlab origin. An account
bound to another key is reported and never unbound.
The agent's Identity tab reads its current instructions from Builderlab and
saves changes directly to the provider. Loading and saving use the same login;
failed saves keep the draft, and switching accounts requires the original
account before saving. A different signed-in account locks the fields and shows
that requirement instead of the previous account's errors and retries. Signed-out
panes hide stale settings errors and retries while retaining the draft.
Empty instructions can be saved to clear them.
Signed-out agent panes offer the same compact Sign in action as creation, beside
Harness in Identity. Model and Thinking remain visible and disabled. Instructions
are absent while signed out and animate in after sign-in, respecting reduced
motion. The draft survives sign-out and returning to its original account.
Message, Memory and Activity use the Colmenis community connection independently of
Builderlab sign-in. Opening Identity attempts sign-in once if needed. Click the
compact spinner beside Harness to cancel browser sign-in; its tooltip and
accessible name are “Cancel sign-in”. Cancellation and failures leave an explicit
Sign in action instead of starting another attempt. Account recovery and
settings failures retain the host-owned notice surface. Native account recovery
opens Identity → Organization sign-in without ending the shared session. In live
development, Use another account signs out the broker before opening browser
logout. If an agent is missing
from the current list, Retry reloads it without signing out. Slow settings/catalog
reads offer a scoped retry after three seconds.
The Access tab shows who besides the owner may instruct the agent: only the
owner, or any mix of up to 500 people by Nostr key and up to 50 channels the
agent belongs to (never DMs). It reads `allowed_pubkeys` and `allowed_channels`
from `list-agents`, validating both strictly, and replaces each list with
`update-agent`, sending only the lists that changed. A server that leaves
`allowed_pubkeys` out doesn't support sharing, and the tab says so without
offering it; one that leaves `allowed_channels` out gets no channel picker and
never receives the field. A saved channel the agent has left, or that can't be
found, stays listed so it can be removed. Every member of a listed channel,
including people added later, can do everything the agent can, but only in
that channel and by mentioning it, so the tab says so before saving. The
agent's own server enforces both lists, checks channel membership when each
instruction arrives (people who leave lose access within seconds), and
restarts the agent to apply a changed list.
The Identity tab also loads a separate model catalog from Builderlab. Choose a
model and one of that model's thinking levels, then save the pair for new tasks.
There is no default or fallback selection. Missing or unavailable saved choices
show the server's setup status and require a supported pair. Changing the model
clears the effort choice. One shared Save action sits in the agent pane's bottom
footer and saves the Identity draft. When model settings and instructions both
change, they are sent in one update. While signed in to the original account,
Instructions alone remain editable when the model catalog is unavailable;
a changed model requires a supported effort before
the draft can be saved.
The model control uses the same family submenus as Goose. Builderlab's catalog
aliases are mapped to families in `adapter-type/models.ts`; update that mapping
with Builderlab's catalog information until its API supplies family metadata.
The server still owns available choices, names and thinking levels. Unmapped
aliases use shared family inference from the model ID and name; unrecognized
models remain selectable under Other. Families without a shared brand mark use
the generic model icon.
Creation offers the same catalog choices and optional instructions. The provider
registers and activates the agent before saving the settings together. Unfinished
setup retains these values on this device so retry continues the same agent,
including after a restart. Setup completes only once the settings save succeeds.
Settings shows the fixed remote workspace and per-thread session behavior, with
a link to the configured Builderlab site for remote runtime management.
Activity shows the turns the agent published to its owner while Colmenis has been
open. Opened from a conversation, it shows that conversation's turns, and
**Show all conversations** widens it to every conversation; each new request
for the conversation's transcript narrows it again. Hosted frames name a thread
only for per-thread sessions, so a turn without one counts as its channel's
conversation, the per-channel session every thread there shares. It needs
the Agent Activity plugin, which owns the feed.
Create sends the chosen picture with registration, and Beekeeper publishes it at
attestation. Renaming or changing the picture republishes the agent's profile
through Beekeeper's `update-agent-profile`.
While the hosted type is registered, the plugin also provides `ctx.builderlab`
so bundled consumers such as Bestie can set a hosted agent's model and
instructions with the same login. It offers only sign-in, the signed-in
account subject, list, the model catalog and those two updates; it never
exposes the session token or the Beekeeper client.

The adapter retains the provider agent ID, server, verified account subject and
provisioning replay reference in `colmenis.builderlab.adapter-identity.v1:` records.
No credentials or owner proofs are saved. These records survive restart and
deletion so retries can confirm an already-missing runtime without assuming
absence from another account's list. Registration retains its replay UUID until
Agents has saved unfinished setup and begins activation, or provider deletion
is confirmed. On another device, removal resolves the ID from the signed-in
account's list; an unknown key is refused. Existing Settings-created
agents are not migrated into this type.

- `session.ts` is the `BuilderlabSession` consumers share. It projects the
  native NIP-FI session: native holds the token in OS secure storage, so
  sign-in survives restart, and adds it as `Authorization: Bearer` to this
  plugin's granted routes. Each session revision reads its account from
  `/v1/auth/me`. A 401 refuses only that call; native then asks the adapter's
  `GET /v1/session` once and ends the session only if the adapter refuses it.
  Its sign-out lives in Identity → Organization sign-in, which `login/` links to,
  because community sign-in shares the session. In live development it projects
  the development broker's sign-in instead, through `brokerApi`.
- `capabilities.ts` keeps a sign-in's permissions at most a minute old, on
  demand: reading the session's snapshot starts a due re-read in the background,
  and acting waits for it through `freshCredential`. Gates read the flags and
  never refresh by hand. Concurrent reads join one request; failed attempts keep
  cached values and wait a minute before another attempt. There is no timer, but
  a surface that keeps reading the session, such as Attention readiness, re-reads
  `/v1/auth/me` about once a minute while it does.
- `oauth/` names the build's Builderlab API (`oauthTarget`). `oauth/first-run.ts`
  lets the app's first-launch welcome screen run the same native NIP-FI
  sign-in before the plugin's JavaScript starts; the app's later calls go
  through the forwarder as this plugin's bundled installation
  (`bundledFederatedIdentity`). That grant exists only while this plugin is
  enabled, so with it turned off that sign-in refuses before opening the
  browser. Only app-owned code calls as that installation. Settings' Identity
  page reads the backed-up key that way, and the pairing plugin's mobile card
  gets only the app's yes-or-no `builderlabPhone.restoresOnPhone`, never the
  session itself.
  A successful first-run sign-in continues into the app-owned setup steps: the app reads the key
  bound to the account, the destinations saved to it (this plugin's
  known-communities list route, never through the Settings session's client)
  and the communities it owns through this plugin's bundled grant
  (`src/features/identity/builderlab-account.ts`, reusing the
  `communities/` routes and parsers); a linked account is asked for that
  key, otherwise the user creates a key or brings one they already have, and
  that key is then bound to the account through the same native signer and
  backed up (an imported key only once the user agrees);
  starting over creates a new key and unlinks the lost one before binding it.
  Key backup hands the sign-in to the native uploader, and the same portal is
  asked which keys the account holds a backup of; Welcome back
  restores the linked key from one through native recovery's own browser
  sign-in.
- `login/` owns the login experience: pending state, cancellation, retry, email
  display, and sign-out.
- `agents/` lists the signed-in account's remote agents beneath login, with
  refresh and retry. Settings directs people to the **Agents** tab to create,
  edit instructions and delete agents. A left caret beside each management title
  returns to the overview. Remote agents show their count beside the title and
  reuse saved community avatars. Rows show model and an In Agents label when
  the current inventory has a matching record; absence makes no persistence claim.
  Readiness appears beside the model. Configured means a valid model selection and
  provider Active status; avatar presence badges are not used for readiness.
  Saved rows open their Agents pane; their separate menus offer View Agent.
  Copy key is available in every row menu.
  Creation dates and full keys are omitted from this compact list.
  Hosted communities use the same passive layout with an address and action menu.
  Listing does not activate agents or
  publish community registrations. Requests go through `session.request`;
  sign-out and navigation discard late results.
  The client also supplies the hosted adapter's Beekeeper operations. Pending
  registration UUIDs survive restart, scoped to server, verified account and
  name. Retry the same name after an uncertain failure within the server's
  seven-day replay window. Instructions are limited to 20,000 characters,
  affect newly accepted tasks and are never published to the relay.
- `known-communities/` keeps the account's community list in step with this
  device through the `knownCommunities` capability while signed in, in native
  builds with a configured service. The list is an account-scoped set behind
  three idempotent JSON routes under `/v1/colmenis/known-communities/`: `list`
  (`{}` → `{ communities: [{ community_url }] }`), `add` and `remove` (each
  `{ community_url }`; adding a saved destination or removing an absent one
  succeeds, and adds past about 1,000 saved destinations are refused with
  `limit_reached`). Each sign-in merges the complete list (adding what it
  lists; a saved membership it omits is kept and not uploaded again, since
  removals made on another device are ignored for now), then sends each
  destination's latest queued join or leave one at a time, retrying failures
  as sent. A list this client cannot read halts sync until the next sign-in,
  as does a 404 on any route (not yet deployed); a listed address the device
  could never save is dropped and counted, never a halt.

The plugin's server is the build's Builderlab: its first
[sign-in server](../../../docs/configuration.md#federated-identity-build-input),
the built-in `https://builderlab.colmenis.ai` unless the build adds another, whose
native session it uses and which survives a restart. Its only network access is
the native forwarder's grant for that session: no renderer network or file
access. Live development signs in through the development broker instead. A
build with neither has no Builderlab: the plugin registers nothing.

The login snapshot retains `capabilities.can_use_remote_agents`; only explicit
`true` enables remote agents. Otherwise, Harness defaults and Builderlab Settings
show “Unavailable for this account”; the provider dialog explains the same
restriction. The Harness defaults row has no action. Account management stays in
Settings → Builderlab, and no Beekeeper requests are sent. Permissions are
re-read from `/v1/auth/me` once they are a minute old and the session is read
again; failed reads retain the previous values. Only capabilities change;
account identity and display details remain those read at sign-in.

The plugin also offers Builderlab as a Decisions API provider while the user is
signed in. It reads `capabilities.can_use_builderlab_decisions` the same way:
only explicit `true` makes it ready, and otherwise it needs setup, its settings
say it is unavailable for this account, and no decision request goes to it.
Without a choice, the first default that can answer does, so TypeSafe answers
until access is granted; when no default can, TypeSafe is shown, since its key
is something the user can add. While stale permissions refuse, Builderlab's
status is `checking` during the re-read that reading it starts. That never
moves the selection: a request is held for it only when no other default can
answer, and then, like Attention readiness, it waits within its deadline, so
a new grant is used by the request that noticed it. Live development retains refreshed flags and their cache age
across page reloads.
The plugin names the NIP-FI session by its revision, and
native `decide` posts to the identity origin's API with that
session as `Authorization: Bearer`, as for the build's other Builderlab calls;
the token never reaches the webview. A 401 there refuses only that call, and
native asks the adapter once whether the session still stands.

It offers Builderlab as a speech to text provider the same way, reading
`capabilities.can_use_hosted_transcription`, but like remote agents it signs
in at the server of the community in view, since the call bills that
community: a Builderlab customer's community (`colmenis.{name}.builderlab.colmenis.ai`)
transcribes at `{name}.builderlab.colmenis.ai`, not the build's server. Native
`speech_connect` routes the call by its community to that server's NIP-FI
session, posts the host's WebRTC offer to `v3/builderlab/transcription/calls`
with the community in `x-colmenis-community`, and returns Builderlab's SDP answer.
In live development the broker forwards it to `COLMENIS_BUILDERLAB_URL` with its
own sign-in, as it does decisions; it names no model, so Builderlab chooses one. Audio
then goes peer to peer, and the host commits it at each pause and at the end so
Builderlab can meter the transcribed seconds. Builderlab hangs a call up at its
cap: 30 seconds unless the listen asks for longer with `maxSeconds`, sent as
`max_seconds`, so a forgotten microphone cannot run long. Voice commands never
ask. Builderlab may grant less than was asked (its ceiling is an hour), and the
granted `max_seconds` reaches the listen's `onCallLimit`.

## Organization admin

`admin/` is the Organization section of Settings → Plugins → Builderlab, for
an account whose `capabilities.can_administer_organization` is true (an absent
field is false) or whose `orgs/list` lists an organization it administers only
in part (`admin_scope: "communities"`, see `admin/use-administers.ts`). Hiding it is a courtesy; the runtime that serves
`/api/goose/v1/colmenis/admin/*` (contract: `docs/admin-api-contract.md` in the
workspace) authorizes every call. Nothing is read until the section is opened.

- `client.ts` posts each route to its fixed path (the forwarder grants exact
  paths) and checks every reply in `schema.ts`: an unknown enum value reads as
  `"unknown"`, a malformed reply is `invalid_response`. Errors carry the
  contract's code, and the words shown come from this client, never from the
  server's message. A 404 without the runtime's code, or from `orgs/list`, means
  the API is not served yet and the panel says so instead of showing data.
- Shared channels (server contract §6 "Channel links") show only when
  `channel-links/mine` answers: an Organization section per community lists,
  requests, approves and revokes links, and a channel's owner or admin can ask
  another community from the channel menu.
- Each community row has an "Agent creation" action (COL-446, D93) that reads
  and sets, in Builderlab (not the admin API), who may create agents there:
  everyone, selected members (picked from `communities/members/list`) or
  administrators only (`communities/agent-creation/get|update`, server
  messages shown as sent). The organization's per-person agent limit
  (`max_agents_per_member` of `quotas/get`) is shown read-only. Creating an
  agent that Builderlab refuses with `reason: "agent_creation"` or
  `"max_agents_per_member"` shows the server's message (`agents/client.ts`).
- `Communities` replaces `Workspaces` once `communities/list` (the live
  communities the account sees; `communities/joined` where it is not
  served) tells which organization each community belongs to
  (`communities.ts`). A community selector then scopes Community settings,
  Agents (`agents/list` with `community_id`), Usage, Knowledge and
  Integrations; Organization, Users and Connections stay organization-wide
  and say so. A community administrator (`admin_scope: "communities"`, the
  ids in `community_ids`) picks only among their communities, with no "All
  communities", sees none of the organization-wide sections nor agents on
  computers, reads the model connection, limits and local agent budget
  without sending them, and reads Knowledge and Integrations without
  changing them (those writes are organization administrators'); Usage has no
  organization budget. Until the communities are known the
  panel keeps `workspaces/*`, which the runtime still serves as deprecated
  aliases. It edits `communities/settings/get|update`: allowed harnesses and
  models, the connection, limits and the local agent budget, with
  `expected_revision` and a "Load the latest changes" path on a conflict. Agents
  show a "Copy to…" action (`agents/duplicate`, one idempotency key per request)
  because an agent never changes community; `agents/move` answers 410.
- `Knowledge` lists the bases of `knowledge/list` (with `community_id` when a
  community is chosen), registers one of the `available` (granted by aiGentis,
  documents live in AWS) in exactly one community, and edits or removes it. A
  base belongs to one community and never moves or is shared; only a `paused`
  base (several communities could search it before) offers "Pick a community",
  which sends `community_id`. Each row shows the state of its search index
  (`vector_store.state`). Community settings lists the community's bases
  without changing them. Own bases (`provider: "colmenis"`) are not offered
  yet. A server without the routes (404) says the section is not available
  yet; the other sections keep working.
- Organization switcher. The community switcher lists one organization's
  communities at a time. The plugin reads `organizations/list` and
  `communities/joined` at sign-in, every five minutes and when the window
  becomes visible, registers a `communityScopes` scope and keeps the chosen
  organization on the device, per account. Choosing another organization needs
  no new sign-in: it changes which communities are listed, and the admin panel
  opens on it. A community is hidden when it belongs to another organization,
  is archived, or was listed before and no longer is (the person lost access).
  A person who is only a guest somewhere finds those communities under "Guest
  access"; the relay limits a guest to its invited channels. Relays Builderlab
  does not list stay visible. A server without the routes (404) shows no
  chooser and every saved community, as before. The active organization is
  client state; the `x-colmenis-organization` header is not sent yet because
  no route reads it and a body's `org_id` wins.
- Organization onboarding. When `GET v1/auth/me` says
  `account_status: ACCOUNT_STATUS_NEEDS_ORGANIZATION`, Builderlab Settings
  opens with "Create your organization" and a notice points to it once per
  sign-in. The form takes the organization's name and an address (the
  organization slug, 3 to 30 lowercase letters and digits, fixed once
  created). The address follows the name through `organizations/slug-suggestion`
  until it is edited, and a typed address is checked live. The host preview is
  `<slug>-general.<suffix>`, the suffix being the build's first `*.` community
  host pattern. `organizations/create` is sent with a UUID idempotency key that
  is kept for the same name and address and replaced when either changes. A 202
  (provisioning) and a 503 or network failure repeat the call with the same
  key, after `Retry-After` when given (else 2 s growing to 30 s), for up to 11
  minutes, the server abandoning an organization still provisioning after 10.
  `slug_taken` and `slug_reserved` show on the address; `name_taken`,
  `limit_reached`, `email_not_verified`, `rate_limited` and the others show in
  words below the form. An account whose `capabilities.can_create_organization`
  is not literally true is told to ask an administrator and is offered no
  create button.
- `Integrations` connects Odoo (`integrations/*`, `docs/admin-api-contract.md`
  section 4.10 and 5.11 in the workspace repository): the API key of a
  dedicated Odoo user, a permanent alias (`^[a-z][a-z0-9]{1,19}$`, unique per
  organization and kind, read-only when editing), the areas (contacts, sales,
  inventory, read only) and the communities whose agents may read it
  (`community_ids`; the deprecated `workspace_ids` only where Builderlab names
  no communities). Accounts are listed by kind with their alias, the tool name
  agents see (`mcp_server_name`), environment, health (`health`: active, failed,
  expiring, expired; derived from `status` and `secret_expires_at` when the
  runtime sends none), last and next check and how many agents are pinned to
  them. The form fields stay Odoo-specific until marketplace manifests exist
  (COL-401). The key is verified by the server before
  it is stored, and a refusal comes back as a code that this client turns into
  words. A changed URL or database needs a new key. Disconnecting destroys the
  stored key; deleting the key in Odoo is the emergency stop. A 503
  `integrations_unavailable` or a 404 says this section is not available yet;
  the other sections keep working.
- `Agents` lists every agent of the organization (`agents/list`, paginated,
  filtered by workspace and status on the server): owner, workspace, harness,
  model, status, observed state and who may instruct it (only the counts of
  the access lists; the owner alone changes them). "Integration accounts" pins
  an agent to some of the accounts shared with its community, or back to all of
  them (`agents/update` with `integration_account_ids`, `null` = all; 422
  `integration_not_shared`); a runtime without the route shows its refusal. The
  panel offers no move because `agents/move` answers 410. The
  owner's subject becomes a name through the members of the agent's workspace
  (`members/list`, read once per workspace), and shows the subject itself when
  no member matches. Suspend, Resume and Delete each ask first and say what
  they do; the runtime's refusals (`owner_inactive`, `organization_suspended`,
  `quota_exceeded`, `invalid_state`) are explained in plain words.
- `Usage` shows `spend/summary`: this month's total against the budget,
  tokens, then workspaces and agents highest first (deleted agents marked,
  `agents_truncated`, the unattributed amount, `as_of`) in plain tables with a
  native `<meter>`. Agents on someone's own computer count when they use the
  person's gateway key; one run with a personal account never reaches the
  gateway and is not counted. A "Local agents" part lists `people` (absent on
  an older runtime, then not shown): per person their spend against their
  monthly budget, tokens, access and key expiry, their local agents by short
  npub with spend, and Revoke / Restore gateway access (`users/gateway-access`;
  revoking asks first). Each section reads its own
  routes: a runtime without them (404) says "Not available yet" there and
  leaves the other sections working.
- `Users` (read-only) lists `users/list`, paginated and searched on the
  server by the start of the name or email: each person's Keycloak roles that
  matter to Colmenis (label and raw name), the organization administrators
  flag, last sign-in, revoked access, the agents they own and this month's
  spend. Roles and rights are a snapshot of the last sign-in and the section
  says so; they are changed in Keycloak, never here. Without spend (`spend:
  null`) the people are still listed; without a directory the error says so.

## Organization agents on the AI gateway

In a federated-identity build, local Claude Code and goose agents of the
signed-in organization's communities (`communityHosts`) run on the
organization's AI gateway with their person's key, never a personal key or
login. Native code (`src-tauri/src/org_gateway.rs`) fetches the key with
`POST v3/beekeeper/get-gateway-key` using the session (not through the webview
or the plugin allow-list), keeps it in memory, refetches at `refresh_after`,
drops it at sign-out, and gives it only to those harness processes through the
`org-gateway` spawn secret, with every call tagged
`x-litellm-tags: colmenis-agent:<agent pubkey>`. The webview reads only the
status (`org_gateway_status`). Codex and Pi refuse organization agents
("Organization agents run on Claude Code or goose through the organization's AI
gateway"). Decision: `docs/architecture/local-agent-gateway-adr.md` in the
workspace repository; contract: `docs/server-contract.md`.
- Secrets are write-only. A connection's key is sent once in
  `connections/create|update`, the form field is emptied at submit, and
  replies only carry `has_secret` and `secret_updated_at`. Nothing is cached.
- A create keeps one idempotency key while its request is unchanged (a hash of
  the body, in memory) and takes a new one when it changes. Updates send the
  `revision` they read; a `revision_conflict` offers the latest version and
  never overwrites it.
- `fake-server.ts` and `wire-fixtures.ts` build contract-shaped replies for
  tests and `tests/browser/org-admin-panel.spec.mjs`. The shipped app never
  imports them.
