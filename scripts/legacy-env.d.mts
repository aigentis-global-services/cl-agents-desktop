export function currentEnvName(name: string): string;
export function legacyEnvName(name: string): string;
export function adoptLegacyEnv<T extends Record<string, string | undefined>>(
  env: T,
  source?: string,
): T;
export function loadCurrentEnv(
  loadEnv: (
    mode: string,
    directory: string,
    prefixes: string | string[],
  ) => Record<string, string>,
  mode: string,
  directory: string,
  prefixes: string | string[],
): Record<string, string>;
