# Modifications

This repository is an enterprise fork of Block's `buzz-app`
(Apache-2.0, "Copyright 2026 Block, Inc."). `LICENSE` and all upstream
copyright headers are unchanged; `NOTICE.md` keeps the upstream attributions and
adds aiGentis modification notices.

Derived from Block, Inc.'s Buzz (Apache-2.0); renamed and modified by aiGentis.

Modified by aiGentis - Gentis Global Services, 2026. The entries below are a
history: names in earlier entries are the ones in use at the time.

- Rename to Colmenis (2026-12-19): the product, packages, crates, binaries,
  code identifiers, CSS classes, environment variables, docs and text are
  named Colmenis instead of Buzz (`colmenis-*` crates, the `Colmenis` app and
  binary, `colmenis_foundation_lib`, `src/colmenis-mcp`, `COLMENIS_*`
  variables, `colmenis://` links, `colmenis.*` bundled plugin ids, identifier
  `com.colmenis.desktop`, data folders `~/.colmenis*`, BuilderLab routes
  `/api/goose/v1/colmenis/` and header `x-colmenis-community`). The vendored
  `buzz-audio-client` is `crates/audio-client` (`colmenis-audio-client`).
  Earlier names keep working, each marked `TODO(rename-cleanup)`: `buzz://`
  links open; saved `buzz.*` plugin ids, settings and
  local storage are read under their new names; data folders and keychain
  items of `com.colmenis.buzz.desktop` are moved or copied on first use; the
  CLI is also installed as `buzz`. `BUZZ_*` environment variables are no
  longer read. Values already stored on relays or in saved
  files (Nostr tags such as `buzz-channel` and `buzz:workflow`, NIP-AP types
  `buzz.agent.*`, signature markers, IndexedDB names) keep their names behind
  named constants. `docs/REBRAND_KEEP.md` lists every remaining "Buzz".

- Application identifier `xyz.block.buzz.desktop` is now `com.colmenis.buzz.desktop`
  (Tauri identifier, keychain service names, development helpers). Data folders
  and keychain entries move with it; no installed base exists to migrate.
- The built-in sign-in server (`src/features/federated-identity/built-in-server.json`)
  and every default that mirrors it point to the Colmenis hosts
  (`builderlab.colmenis.ai`, `*.relay.colmenis.ai`, `apps.colmenis.ai`)
  instead of Block's Builderlab hosts.
- The hosted community suffix is a build input (`COLMENIS_COMMUNITY_HOST_SUFFIX`).
- No default Apps control plane (`COLMENIS_BUILDERLAB_APPS_CONTROL_PLANE`).
- Window title is "Colmenis". Build profiles live in `config/colmenis/`.
- Key recovery step-up: the restore sign-in sends `purpose=nsec_recovery`, and a
  403 `step_up_required` from recovery asks for a fresh sign-in instead of
  reporting that recovery is not offered (`src-tauri/src/nsec_backup.rs`,
  `crates/nsec-backup`).
- Visible rebrand, phase A (REQ-001): user-visible text says "Colmenis"
  instead of "Buzz" (UI copy, window titles, notifications, dialogs and errors
  shown to the user). Code identifiers, comments, logs, docs, scripts and test
  fixtures are unchanged. Remaining visible "Buzz" is listed in
  `docs/REBRAND_KEEP.md`.
- Desktop bundle name (REQ-001-T4): `productName` is "Colmenis" on every
  platform (was "Buzz", and "Buzz Foundation" on Windows and Linux), with
  `mainBinaryName` `Colmenis` (`colmenis` on Linux). Packages are
  `Colmenis.app`, `Colmenis.exe`, `usr/bin/colmenis` and `usr/lib/Colmenis/`;
  release files are `Colmenis_<version>_*`. The identifier is unchanged, so data
  folders and keychain entries stay. Packaging scripts, CI release jobs, AppImage
  repair and updater feed scripts follow the new names.
- Brand assets from the Colmenis A1 v3.1 kit: desktop icons
  (`src-tauri/icons/`, generated from the app-icon SVG), favicon, touch and app
  icons, the startup and sign-in mark (`public/buzz-mark.svg`,
  `public/buzz-loading-mark.svg`), the onboarding lockup
  (`public/colmenis-lockup*.svg`, replacing the animated Buzz wordmark and its
  shader) and the agent share card mark.
- Own updater feed (REQ-004): the feed generator and verifier
  (`scripts/preview-feed.mjs`) serves `Colmenis_*` assets from
  `https://updates.colmenis.ai/desktop/`, puts betas on the preview feed, and
  checks signatures against the release build's `COLMENIS_UPDATER_PUBLIC_KEY`
  instead of Block's pinned key. `docs/releases.md` describes the Colmenis feeds, tags and key
  custody; `docs/migrating-from-buzz.md` explains the manual move from Buzz.
- Brand color tokens: `--brand-navy` `#0A2431`, `--brand-honey` `#DDA04A`,
  `--brand-white` `#FFFFFF`; the onboarding surface uses honey.
- Manual `Desktop dev build` workflow (`.github/workflows/desktop-dev-build.yml`):
  builds of the dev profile for the internal pilot (macOS Apple Silicon and
  Intel, ad-hoc signed; Windows x64 NSIS, unsigned, only on request), with
  automatic key backup to the dev BuilderLab and organization-managed consent
  and no updater. From main it publishes a GitHub pre-release
  `colmenis-pilot-v<version>` (never marked latest) with the installers, one
  `SHA256SUMS` and the Spanish tester guide `docs/pilot-install-guide.es.md`.
  The pilot is its own app: identifier `com.colmenis.buzz.desktop.pilot` and
  name "Colmenis Pilot" (`config/colmenis/pilot.tauri.json`), version from the
  dispatch input. A build fails when its bundle has another identifier or
  version, or when `scripts/pilot-keychain-guard.sh` finds a Keychain name of
  the installed app in any of its executables. The release publishes the
  platforms that built and names the missing ones
  (`scripts/pilot-release-assets.sh`).
- Build-time Keychain prefix (`COLMENIS_KEYCHAIN_PREFIX`, read by
  `crates/credential-store/build.rs`): every Keychain service (`identity`,
  `agents`, `federated-session`, `agent-env`, `agent-env.agent`,
  `claude-api-key`, `jev-key`, `external-app-pairing.v1`, with their `.debug`
  variants) is named in `buzz_credential_store::keychain`. Unset, the names are
  unchanged. An override must be `com.colmenis.buzz.desktop.<label>...` or the
  build fails; it also replaces the pre-1.0 prefix `dev.local.buzz.foundation`
  with `<override>.legacy`, which names the human key store's locks, sign-out
  records and backups and the shared instance lock (`src-tauri/src/sign_out.rs`).
  The debug-only `dev-credential-helper` allow-list keeps the default names, so
  it refuses a debug build with an override.
- Native builds read the sign-in descriptor from the process environment only,
  so the dev pilot workflow exports `config/colmenis/dev.conf` to the build
  environment (`scripts/build-profile-env.sh`) and fails a build whose binary
  lacks the dev descriptor (`"id":"colmenis-dev"`, `relay.dev.colmenis.ai`).
  `colmenis-pilot-v0.1.0` was built without it and signed in to production.
- Per-agent access control (`src/features/agents/access-policy.ts`): a local
  agent's owner can let chosen people, members of chosen channels or, with a
  separate switch, anyone who DMs it ask it for work. Only the Claude Code
  runtime admits them, each turn in its own restricted Claude process
  (`src/bundled/claude-code/guest.ts`): no built-in tools, settings, user MCP
  servers, plugins, skills, hooks or memory, and a default-deny allowlist of
  Buzz tools held to the turn's channel (`src/buzz-mcp/guest.ts`). At most
  three queued requests per non-owner. Every decision, without message
  content, is appended to `agent-access.log` in the app log directory
  (`src-tauri/src/agent_access_log.rs`).
- Access for remote agents (`src/bundled/builderlab/adapter-type/Access.tsx`):
  the owner of a hosted agent can let chosen people, and the members of
  chosen channels, instruct it, through `allowed_pubkeys` and
  `allowed_channels` of the Beekeeper routes `list-agents` and `update-agent`.
  Each is offered only by servers that list the field.
- Desktop release pipeline (REQ-004): release workflows run only in
  `aigentis-global-services/cl-agents-desktop`, from protected `colmenis-v*` tags, and
  publish `Colmenis_*` artifacts. macOS apps are ad-hoc signed (no Developer ID
  or notarization yet) and the Windows installer is unsigned. The Tauri updater
  key is read from AWS Secrets Manager through GitHub OIDC in the
  `colmenis-desktop-release` environment instead of GitHub secrets; builds embed
  the Colmenis updater feed (`https://updates.colmenis.ai/desktop/{stable,preview}/latest.json`,
  S3 + CloudFront) and public key. Feed promotion uploads through a separate
  OIDC role in the `colmenis-desktop-feed` environment and refuses any version
  that is not newer than the one served (`scripts/feed-version-guard.mjs`).
- Organization admin panel: Settings → Plugins → Builderlab gains an
  **Organization** section, shown only when `v1/auth/me` returns
  `capabilities.can_administer_organization: true` (absent reads as false; the
  server enforces it on every call). It manages an organization's workspaces,
  their members, and model connections, and shows its status, limits and usage
  (`src/bundled/builderlab/admin/`). The client speaks the runtime's
  organization admin API (`/api/goose/v1/colmenis/admin/*`, 30 `POST` routes),
  which the forwarder allow-list (`BUILDERLAB_FI_ROUTES` in
  `crates/plugin-manager/src/lib.rs`) and the development broker
  (`browser-host/builderlab.mjs`, which also maps the new capability) admit.
  The panel also has an **Agents** section (list, filter, suspend, resume and
  delete agents of the organization; owners, access counts and states are
  read-only) and a **Usage** section (this month's spend against the budget,
  tokens, by workspace and by agent), over `agents/*` and `spend/summary`
  (already in the allow-list). Editing or moving an agent is not offered until
  the runtime serves those routes. A read-only **Users** section lists the
  people of the organization (`users/list`, added to the allow-list, 62 of 64
  operations): their Keycloak roles, administrators group, last sign-in and
  revoked access as of their last sign-in, the agents they own and this
  month's spend.
  The **Agents** section also separates **Hosted** agents from agents members
  run **On computers** (`agents/list` with `kind: "local"`, and the new
  `agents/local-access` route, added to the allow-list, 63 of 64 operations):
  owner, access state, last activity, channels and message counts, with
  removal from a channel and revoking or restoring access. Spend is not shown
  for them.

- Channel drafts (COL-450, ADR D98): an agent in the cloud no longer creates a
  channel on its own unless the community allows it. The **Agents** page lists
  the channels agents proposed (`list-agent-drafts` with `kind: "channel"`);
  the person who asked reviews each as a form (name, purpose, visibility,
  type, people and agents, the community read-only), saves it
  (`update-agent-draft`), rejects it, or accepts it: the app creates the
  channel with the person's own key (kind 9007, now also with a forum type and
  initial members as `p` tags) and then answers `approve-agent-draft` with the
  new channel id, retrying only that step if it fails. The agent and channel
  draft routes (`list-`, `update-`, `approve-`, `reject-agent-draft`) are added
  to the native allow-list (82 of 128 operations). The per-community agent
  creation settings in the admin panel gain **How agents create channels**
  (`agent_channel_creation`: `draft`, the default, or `direct`, with a warning).

- Shared compute (Mesh) withdrawn (data residency, 2026-12-29): the app no
  longer bundles the plugin (`src/bundled/index.ts`, the native catalog) and
  the desktop host no longer links `colmenis-mesh-compute`, declares its
  commands or grants their permissions. Prompts would reach the sharing
  member's computer in plain text, over relays aiGentis does not operate. Its
  id stays reserved, so no other plugin can take it over. The source stays in
  `src/bundled/mesh-compute`.

- Agent cards without Block's CDN (data residency, 2026-12-26): a build reads
  published agent cards (`src/features/agents/agent-card.ts`) only when it is
  explicitly configured for one of Block's Builderlabs. Every other build,
  including the default `builderlab.colmenis.ai`, recognizes no share page and
  fetches no card, instead of falling back to Block's CDN and
  `app.builderlab.xyz` share pages. `.env.example` and the Builderlab plugin
  README name the aiGentis hosts.

- Agent avatar packs (data residency, 2026-12-27): the pack images and
  animations load from `assets.colmenis.ai` instead of Block's CDN, with the
  same paths and unmodified files. Pictures saved with the earlier address are
  mapped to the new host when read; stored profiles are not rewritten.
- Remote agent errors (desktop): a refused request (400, 404, 409) says why
  from `error.code`; the creation and deletion refusal texts match what the
  server means; an Active agent whose model status the server left out shows as
  Active, not "Needs setup"; and a hosted agent whose profile is not published
  yet can be deleted.
