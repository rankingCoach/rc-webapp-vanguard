/**
 * True in the CONSUMER's development build. The check must survive Vanguard's own library build and be decided by the
 * consumer's bundler:
 * - `import.meta.env.*` is inlined by Vite when Vanguard is built (always "production" in dist), so it cannot be used.
 * - `process.env.NODE_ENV` is left as written in a Vite library build; every consumer bundler (Vite, webpack, esbuild,
 *   Rollup + replace) replaces this exact member expression, so a production consumer build sees
 *   `"production" !== "production"` and drops the dev-only code. Keep the plain form: no optional chaining, no
 *   `globalThis.process`, no destructuring, or bundlers no longer recognise it.
 * - Without a bundler and without `process` (the WordPress single-file bundle loaded by a browser), reading `process`
 *   throws; that is a deployed build, so it counts as production (silent).
 */
export const isDevBuild = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

/**
 * A development-only warning. Vanguard's library build drops `console.*` calls (esbuild `drop: ["console"]`, a
 * project-wide choice since the first commit), which also removed every dev warning from the shipped package; the
 * warning is written through `globalThis.console`, which that drop does not match. In a production consumer build
 * `isDevBuild()` is false and nothing is printed.
 */
export const devWarn = (message: string): void => {
  if (isDevBuild()) globalThis.console.warn(message);
};
