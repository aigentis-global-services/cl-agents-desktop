// TEMPORARY agents rename: remove after 2026-10-18 with the version-2 reader.
// Version 3 distinguishes new Agents preferences from the retired v1 plugin.
export function migrateAgentFlag(flags: Record<string, boolean>) {
  delete flags["colmenis.agents"];
  const enabled = flags["colmenis.agents2"];
  if (enabled !== undefined) flags["colmenis.agents"] = enabled;
  delete flags["colmenis.agents2"];
}
