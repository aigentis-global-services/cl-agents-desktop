// Environment names from before the Colmenis rename. A `BUZZ_X` (or
// `VITE_BUZZ_X`) value still configures `COLMENIS_X` (`VITE_COLMENIS_X`) when
// the new name is unset, with one deprecation warning per source.
// TODO(rename-cleanup): drop once no environment or .env.local uses the old names.
const LEGACY = /^(VITE_)?BUZZ_/;
const warned = new Set();

/** The name a variable has since the rename; other names are unchanged. */
export const currentEnvName = (name) =>
  name.replace(LEGACY, (_, vite = "") => `${vite}COLMENIS_`);

/** The name a `COLMENIS_` variable had before the rename. */
export const legacyEnvName = (name) =>
  name.replace(/^(VITE_)?COLMENIS_/, (_, vite = "") => `${vite}BUZZ_`);

/** Copies each old-named value in `env` to its new name when that is unset,
 * warning once per `source`. Mutates and returns `env`. */
export function adoptLegacyEnv(env, source = "the environment") {
  const adopted = [];
  for (const [name, value] of Object.entries(env)) {
    if (!LEGACY.test(name)) continue;
    const current = currentEnvName(name);
    if (env[current] !== undefined) continue;
    env[current] = value;
    adopted.push(name);
  }
  if (adopted.length > 0 && !warned.has(source)) {
    warned.add(source);
    console.warn(
      `Deprecated: ${adopted.join(", ")} in ${source}; rename to ${adopted.map(currentEnvName).join(", ")}.`,
    );
  }
  return env;
}

/** Vite's `loadEnv` for `prefixes`, old names included and adopted. */
export function loadCurrentEnv(loadEnv, mode, directory, prefixes) {
  const wanted = [prefixes].flat();
  return adoptLegacyEnv(
    loadEnv(mode, directory, [...wanted, ...wanted.map(legacyEnvName)]),
    "Vite's environment",
  );
}
