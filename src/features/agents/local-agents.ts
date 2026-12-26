import type { RegisteredAgentType } from "./service";

/** Said wherever a person tries to create an agent that runs on this computer
 * while the build keeps local agents off. */
export const REMOTE_ONLY_MESSAGE =
  "Por ahora solo se pueden crear agentes remotos.";

/** Whether this build lets people create local agents (local harnesses and
 * Shared Compute): `COLMENIS_LOCAL_AGENTS` in docs/configuration.md. Read at
 * call time. Existing local agents keep running either way. */
export const localAgentsEnabled = () =>
  import.meta.env.VITE_COLMENIS_LOCAL_AGENTS === "1";

/** The types a new agent may take: every one, or only the remote ones. */
export const creatableTypes = (
  types: readonly RegisteredAgentType[],
): readonly RegisteredAgentType[] =>
  localAgentsEnabled() ? types : types.filter((type) => type.remote);
