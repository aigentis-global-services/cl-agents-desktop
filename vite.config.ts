import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import { diffHighlighterAliases } from "./scripts/diff-highlighter-aliases.mjs";
import { worktreePort } from "./scripts/worktree-port.mjs";
import { captureBuildIdentity } from "./scripts/build-identity.mjs";
import {
  parseCommunityAliases,
  relayOrigin,
} from "./src/features/communities/destination.ts";
import { parseFirstRunAccountSeed } from "./src/features/identity/first-run-seed.ts";
import { isBuiltInBuilderlab } from "./src/features/federated-identity/community-hosts.ts";
import { selectGatewayDescriptor } from "./src/features/agents/gateway/descriptor.ts";
import { parseInstallOnlyRecommendations } from "./src/plugins/managed-config.ts";
import { parseRecommended } from "./src/features/agents/recommended.ts";

/** A value native builds also read: process first, then repository-root
 * .env.local, never Vite mode files; undefined when unset. */
function sharedBuildValue(key: string) {
  if (process.env[key] !== undefined) return process.env[key];
  let local: string;
  try {
    local = readFileSync(resolve(".env.local"), "utf8");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    )
      return undefined;
    throw new Error("Could not read shared Builderlab build configuration.");
  }
  return parseEnv(local.replace(/^\uFEFF/, ""))[key];
}

/** The Apps control plane for the build's login origin, checked as native's
 * `build.rs` checks it. */
function sharedAppsControlPlane(login: string) {
  const raw = sharedBuildValue("COLMENIS_BUILDERLAB_APPS_CONTROL_PLANE") ?? "";
  if (!raw) return "";
  let url: URL | undefined;
  try {
    url = new URL(raw);
  } catch {}
  if (!login || url?.protocol !== "https:" || url.origin !== raw)
    throw new Error(
      "Builderlab Apps control plane must be an HTTPS origin with a login origin",
    );
  return raw;
}

/** The built-in sign-in server's Builderlab, in the legacy URL's shape. Keep
 * in step with `BUILT_IN` in src-tauri/src/federated_identity/config.rs. */
const BUILT_IN_BUILDERLAB = "https://builderlab.colmenis.ai";

/** An FI build signs in to Builderlab through its first sign-in server's
 * identity origin and API base, in the legacy URL's shape
 * (`<url>/api/goose/`). This applies native's rule (`compiled` in
 * federated_identity/config.rs): unset adds nothing to the built-in server,
 * empty opts out, and a Builderlab URL for another deployment turns the
 * built-in server off. Native builds read the descriptor from the process
 * only, and so does this. */
function federatedBuilderlabUrl(legacy: string | undefined, live: boolean) {
  const raw = process.env.COLMENIS_BUILD_FEDERATED_IDENTITY_CONFIG;
  if (raw === "") return undefined;
  // The development broker keeps its own Builderlab sign-in unless the
  // build adds a server (native's `dev_viewer`).
  if (raw === undefined && live) return undefined;
  if (raw === undefined)
    return legacy === undefined
      ? BUILT_IN_BUILDERLAB
      : isBuiltInBuilderlab(legacy)
        ? legacy
        : undefined;
  const parsed = JSON.parse(raw) as unknown;
  const { identityOrigin, apiBasePath } = (
    Array.isArray(parsed) ? parsed[0] : parsed
  ) as {
    identityOrigin?: unknown;
    apiBasePath?: unknown;
  };
  // Another API shape is not Builderlab's: its sign-in stays unconfigured.
  if (
    typeof identityOrigin !== "string" ||
    typeof apiBasePath !== "string" ||
    !apiBasePath.endsWith("/api/goose/")
  )
    return "";
  return `${new URL(identityOrigin).origin}${apiBasePath.slice(0, -"/api/goose/".length)}`;
}

export default defineConfig(async ({ command, mode }) => {
  const env = loadEnv(mode, ".", "COLMENIS_");
  const frontendIdentity = captureBuildIdentity(
    fileURLToPath(new URL(".", import.meta.url)),
    {
      mutable: command === "serve",
    },
  );
  // Native builds consume only process values and repository-root .env.local.
  // Keep this frontend value on the same source so Vite mode files cannot
  // select a different same-origin deployment path.
  // The development broker is the dev server's default: it runs whenever the
  // developer has pinned their public key. Production builds (`pnpm build`,
  // `pnpm tauri build`) never load it, regardless of .env.local contents.
  const live = command === "serve" && Boolean(env.COLMENIS_DEV_VIEWER?.trim());
  const legacyUrl = sharedBuildValue("COLMENIS_BUILDERLAB_URL");
  const federatedUrl = federatedBuilderlabUrl(legacyUrl, live);
  const builderlabUrl = federatedUrl ?? legacyUrl ?? BUILT_IN_BUILDERLAB;
  const appsControlPlane = sharedAppsControlPlane(builderlabUrl);
  const installOnlyRecommendations =
    sharedBuildValue("COLMENIS_BUILD_INSTALL_ONLY_RECOMMENDATIONS") ?? "";
  parseInstallOnlyRecommendations(installOnlyRecommendations);
  // aiGentis: the host suffix of hosted communities (`<name>.<suffix>`),
  // shown while creating one. Defaults to the production relay suffix.
  const communityHostSuffix = (
    env.COLMENIS_COMMUNITY_HOST_SUFFIX?.trim() || "relay.colmenis.ai"
  ).toLowerCase();
  if (
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(
      communityHostSuffix,
    )
  )
    throw new Error("COLMENIS_COMMUNITY_HOST_SUFFIX must be a DNS domain name");
  const aliases = env.COLMENIS_COMMUNITY_ALIASES ?? "";
  parseCommunityAliases(aliases);
  const externalMcpCommunities = (env.COLMENIS_EXTERNAL_MCP_COMMUNITIES ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map(relayOrigin)
    .join(" ");
  // Public routing configuration only; the viewer pin and credentials stay in Node.
  const defaultRelay = env.COLMENIS_RELAY_URL?.trim();
  const defaultOrigin = defaultRelay ? relayOrigin(defaultRelay) : "";
  // Opt-in seed: a viewer with no saved client record on this dev origin starts
  // in the default relay's community. The legacy alias is presence-only; an
  // explicit dev setting wins (only "1" enables it). Builds never see it.
  const openRelay =
    live &&
    (env.COLMENIS_DEV_OPEN_RELAY !== undefined
      ? env.COLMENIS_DEV_OPEN_RELAY === "1"
      : env.COLMENIS_BUILD_AUTO_CONNECT_DEFAULT_RELAY !== undefined);
  if (openRelay && !defaultOrigin)
    throw new Error(
      "COLMENIS_DEV_OPEN_RELAY=1 requires COLMENIS_RELAY_URL to name the community to open.",
    );
  // Packagers may seed a community for a viewer with no saved client record.
  // Keep this separate from the live development broker and its opt-in flags.
  const packagedRelay =
    command === "build" ? env.COLMENIS_DEFAULT_COMMUNITY_URL?.trim() : "";
  const openOrigin = packagedRelay
    ? relayOrigin(packagedRelay)
    : openRelay
      ? defaultOrigin
      : "";
  // Packagers may point the bundled goose's Databricks provider at a workspace.
  const databricksHost = env.COLMENIS_DATABRICKS_HOST?.trim() ?? "";
  if (databricksHost) {
    const url = URL.canParse(databricksHost) ? new URL(databricksHost) : null;
    if (url?.protocol !== "https:" || url.username || url.password)
      throw new Error(
        "COLMENIS_DATABRICKS_HOST must be an https:// URL without credentials.",
      );
  }
  // Local agents (local harnesses and shared compute) are off unless the
  // distributor turns them on: only "1"/"true" enable, "0"/"false"/empty disable.
  const localAgentsValue = (env.COLMENIS_LOCAL_AGENTS ?? "")
    .trim()
    .toLowerCase();
  if (!["", "0", "1", "true", "false"].includes(localAgentsValue))
    throw new Error("COLMENIS_LOCAL_AGENTS must be 1, true, 0 or false.");
  const localAgents = localAgentsValue === "1" || localAgentsValue === "true";
  // The language choice and device-language detection (Settings → Language)
  // are off unless the distributor turns them on, as for local agents.
  const localizationValue = (env.COLMENIS_LOCALIZATION ?? "")
    .trim()
    .toLowerCase();
  if (!["", "0", "1", "true", "false"].includes(localizationValue))
    throw new Error("COLMENIS_LOCALIZATION must be 1, true, 0 or false.");
  const localization =
    localizationValue === "1" || localizationValue === "true";
  // Packagers may link their mobile app's store listings from the mobile card.
  const [mobileIos, mobileAndroid] = (
    ["COLMENIS_MOBILE_APP_IOS_URL", "COLMENIS_MOBILE_APP_ANDROID_URL"] as const
  ).map((name) => {
    const value = env[name]?.trim() ?? "";
    const url = value && URL.canParse(value) ? new URL(value) : null;
    if (value && (url?.protocol !== "https:" || url.username || url.password))
      throw new Error(`${name} must be an https:// URL without credentials.`);
    return value;
  });
  // Packagers may recommend agent settings: candidates in priority order.
  const recommended = env.COLMENIS_RECOMMENDED_AGENT?.trim() ?? "";
  parseRecommended(recommended);
  // Opt-in seed: replaces first run's Builderlab account requests, key backup
  // and recovery, so the first-run screens can be walked against a real account
  // whose binding must not change. Builds never see it. The full list is in
  // docs/configuration.md#first-run-account-seed-development.
  const firstRunAccount =
    command === "serve" ? (env.COLMENIS_DEV_FIRST_RUN_ACCOUNT ?? "") : "";
  parseFirstRunAccountSeed(firstRunAccount);
  // The agent gateway deployment descriptor: an explicit COLMENIS_AGENT_GATEWAY,
  // else the packaged org-gateways.json entry for COLMENIS_DEFAULT_COMMUNITY_URL.
  // Both read from the process only, as native reads them for the Agents
  // plugin's gateway grant, so the two can't disagree; neither set (the
  // release default) leaves routing off.
  const gateway = selectGatewayDescriptor(
    process.env.COLMENIS_AGENT_GATEWAY ?? "",
    readFileSync(
      fileURLToPath(new URL("src/bundled/org-gateways.json", import.meta.url)),
      "utf8",
    ),
    process.env.COLMENIS_DEFAULT_COMMUNITY_URL ?? "",
  );
  const plugins: PluginOption[] = [react()];
  if (command === "serve")
    plugins.push(
      (await import("./scripts/developer-settings.ts")).developerSettingsPlugin(
        process.cwd(),
      ),
    );
  if (live)
    plugins.push(
      (await import("./browser-host/relay-broker.mjs")).relayBrokerPlugin({
        authorizedViewer: env.COLMENIS_DEV_VIEWER,
        relayUrl: defaultRelay,
        communityAliases: aliases,
        builderlab: {
          api: `${builderlabUrl.replace(/\/$/, "")}/api/goose`,
          appsBase: (
            await import("./src/bundled/builderlab/apps/environment.ts")
          ).controlPlane(builderlabUrl, builderlabUrl, appsControlPlane),
        },
      }),
    );
  const profileReadyToken = process.env.COLMENIS_PROFILE_VITE_READY_TOKEN;
  if (profileReadyToken)
    plugins.push({
      name: "colmenis-profile-ready",
      configureServer(server) {
        server.httpServer?.once("listening", () => {
          const address = server.httpServer?.address();
          if (address && typeof address === "object")
            console.log(
              `COLMENIS_PROFILE_VITE_READY:${profileReadyToken}:${JSON.stringify(address)}`,
            );
        });
      },
    });
  return {
    plugins,
    resolve: { alias: diffHighlighterAliases },
    define: {
      "import.meta.env.VITE_COLMENIS_INSTALL_ONLY_RECOMMENDATIONS":
        JSON.stringify(installOnlyRecommendations),
      "import.meta.env.VITE_COLMENIS_FRONTEND_SOURCE_REVISION": JSON.stringify(
        frontendIdentity.revision ?? "",
      ),
      "import.meta.env.VITE_COLMENIS_FRONTEND_SOURCE_STATE": JSON.stringify(
        frontendIdentity.state,
      ),
      "import.meta.env.VITE_COLMENIS_LIVE": JSON.stringify(live ? "1" : "0"),
      "import.meta.env.VITE_COLMENIS_AGENT_GATEWAY": JSON.stringify(
        gateway ? JSON.stringify(gateway) : "",
      ),
      // Only the browser test build opts in to Diagnostics.
      "import.meta.env.VITE_COLMENIS_TEST_DIAGNOSTICS": '"0"',
      "import.meta.env.VITE_COLMENIS_NOTIFICATIONS_PAUSED": JSON.stringify(
        command === "serve" && env.COLMENIS_DEV_NOTIFICATIONS === "0"
          ? "1"
          : "0",
      ),
      "import.meta.env.VITE_COLMENIS_COMMUNITY_ALIASES":
        JSON.stringify(aliases),
      "import.meta.env.VITE_COLMENIS_COMMUNITY_HOST_SUFFIX":
        JSON.stringify(communityHostSuffix),
      "import.meta.env.VITE_COLMENIS_EXTERNAL_MCP_COMMUNITIES": JSON.stringify(
        externalMcpCommunities,
      ),
      "import.meta.env.VITE_COLMENIS_BUILDERLAB_URL":
        JSON.stringify(builderlabUrl),
      "import.meta.env.VITE_COLMENIS_FEDERATED_IDENTITY": JSON.stringify(
        federatedUrl === undefined ? "0" : "1",
      ),
      "import.meta.env.VITE_COLMENIS_BUILDERLAB_APPS_DOMAIN":
        JSON.stringify(env.COLMENIS_BUILDERLAB_APPS_DOMAIN) ?? "undefined",
      "import.meta.env.VITE_COLMENIS_BUILDERLAB_APPS_CONTROL_PLANE":
        JSON.stringify(appsControlPlane),
      "import.meta.env.VITE_COLMENIS_OPEN_RELAY": JSON.stringify(openOrigin),
      "import.meta.env.VITE_COLMENIS_DATABRICKS_HOST":
        JSON.stringify(databricksHost),
      "import.meta.env.VITE_COLMENIS_LOCAL_AGENTS": JSON.stringify(
        localAgents ? "1" : "",
      ),
      "import.meta.env.VITE_COLMENIS_LOCALIZATION": JSON.stringify(
        localization ? "1" : "",
      ),
      "import.meta.env.VITE_COLMENIS_MOBILE_APP_IOS_URL":
        JSON.stringify(mobileIos),
      "import.meta.env.VITE_COLMENIS_MOBILE_APP_ANDROID_URL":
        JSON.stringify(mobileAndroid),
      "import.meta.env.VITE_COLMENIS_RECOMMENDED_AGENT":
        JSON.stringify(recommended),
      "import.meta.env.VITE_COLMENIS_FIRST_RUN_ACCOUNT":
        JSON.stringify(firstRunAccount),
    },
    build: {
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL("index.html", import.meta.url)),
          huddle: fileURLToPath(new URL("huddle.html", import.meta.url)),
          compute: fileURLToPath(
            new URL("compute-widget.html", import.meta.url),
          ),
        },
      },
    },
    clearScreen: false,
    // Keep build artifacts and coverage pages out of dependency discovery.
    optimizeDeps: {
      entries: ["**/*.html", "!**/target/**", "!**/coverage/**"],
    },
    server: {
      // Derived from this checkout's path, exactly as `just desktop` does, so
      // each worktree has its own stable default. The CLI's --port still wins.
      port: worktreePort(fileURLToPath(new URL(".", import.meta.url))),
      strictPort: false,
      watch: { ignored: ["**/src-tauri/**", "**/target/**", "**/.scratch/**"] },
    },
  };
});
