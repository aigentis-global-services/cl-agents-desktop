# Remaining "Buzz" names

Derived from Block, Inc.'s Buzz (Apache-2.0); renamed and modified by aiGentis.

The product is Colmenis. This file lists every kind of place where the
repository still says "Buzz", and why. Anything not covered here is a bug.
Compatibility fallbacks carry a `TODO(rename-cleanup)` comment so they can be
found and removed together.

## License and attribution

- `LICENSE`, `NOTICE.md`, Block copyright headers and links to upstream pull
  requests and revisions (Apache-2.0 obligations).
- `MODIFICATIONS.md`: a history; earlier entries keep the names in use then.
- `docs/migrating-from-buzz.md`: explains the move from Block's Buzz app.

## Wire format already stored

Values that relays, stored events, signed files and other clients hold. They
stay behind named constants with the comment "Wire format, kept for
compatibility with stored events" (`src/shared/wire-format.ts` and the
modules that own them). Never add new `buzz` names.

- Nostr tags and labels: `buzz-channel`, `buzz-protect`, `buzz-visibility`,
  `buzz-related-channel`, `buzz:request`, `buzz:sent-from-thread`,
  `buzz:copy-of`, `buzz:forward`, `buzz:notice`, `buzz:workflow*`,
  `buzz:guest`, `buzz:context`, `buzz:media`, `buzz:invocation-intent`,
  `buzz:custom-emoji`, `buzz.solo`, `buzz.solo.pr`, `buzz.session.named`,
  `buzz.region:`, the channel-kit and team tags (`buzz-channel-kit-v1/v2`,
  `buzz-me-kit-v1`, `buzz-team-payload-v1`, `buzz-team-text-v1`),
  `buzz-tokens-v1`, and in-content markers (`buzz-session-workspace`,
  `buzz:bestie/`, `buzz:wave:v1`).
- NIP-AP types `buzz.agent.settings` and `buzz.agent.instructions`, and the
  UUIDv5 namespaces seeded with Buzz URLs and `buzz.agent.instructions`.
- The Huddle room descriptor `Buzz Huddle (buzz.huddles/v1)` (desktop and
  mobile parse it).
- The relay's NIP-11 extension `buzz-solo-member-role`.
- Signature and sealing labels: `buzz-plugin-release-v1` (NIP-PS),
  `buzz-managed-plugins-v2`, nsec backup HPKE labels `buzz/nsec-backup/*`,
  external-app pairing proofs `buzz-resume-*-v1`.
- Exported agents and teams: format `buzz-agent-snapshot`, PNG chunks
  `buzz_agent_snapshot` and `buzz_team_snapshot`; the avatar fragment
  `#buzz-anim=`.

## Local data kept readable

- IndexedDB names (`buzz-artifacts-v1`, `buzz-channel-heads-v1`,
  `buzz-outbox-v2`, `buzz-read-state-v1`, `buzz-solo-model-picks-v1`) and the
  view-state prefix `buzz-view.v1:`.

## Compatibility fallbacks (`TODO(rename-cleanup)`)

- `buzz://` links: parsed as `colmenis://`; the app also registers `buzz`.
- `BUZZ_*` environment variables and `.env.local` keys: read when the
  `COLMENIS_*` one is unset, with a deprecation warning
  (`crates/legacy-env`, `crates/build_env.rs`, `scripts/legacy-env.mjs`).
  Programs the app starts also get the `BUZZ_*` copies of the values it sets,
  and `BUZZ_*` identity variables are scrubbed like `COLMENIS_*` ones.
- Bundled plugin ids `buzz.<name>` in saved settings, registry, agent types
  and navigation targets; local storage keys copied once.
- The `#buzz=` web address, `buzz:` profile targets, the MCP server name
  `buzz` in saved transcripts.
- Data folders and keychain items of `com.colmenis.buzz.desktop` (moved or
  copied on first use), `~/.buzz` workspaces, `~/.buzz-foundation` backups
  and provider advertisements, the Claude Code download under `Buzz/`.
- The `buzz` CLI link and agent-command alias.
- Keycloak role names `buzz-*` (labels) and the relay's default NIP-11 name
  `Buzz Relay` and software URL, for servers and relays not yet updated.

## Other programs' names

- Programs and tools named by the core fork or the server: `buzz-acp`,
  `buzz-agent`, `buzz-pi-acp`, `buzz-dev-mcp`, the `buzz-cli` package and the
  `buzz` binary it builds, the `buzz-protection-v2` user agent, the
  `buzz-agent` harness id.
- The classic app this app imports from: `xyz.block.buzz.app`, its
  `buzz-desktop` keychain service, its `buzz-communities` storage key, its
  `BUZZ_AGENT_*` and `BUZZ_ACP_MODEL` settings, `Buzz.app` paths, and the
  pre-1.0 prefix `dev.local.buzz.foundation` (also used by test identifiers).
- The avatar catalog collection `buzzies` (ids and CDN paths).
- Upstream-only CI guards (`github.repository == 'block/buzz-app'`, the
  `buzz-runners` group): never true in this repository.

## Tests

Test fixtures use the names above to check that old data keeps working.
