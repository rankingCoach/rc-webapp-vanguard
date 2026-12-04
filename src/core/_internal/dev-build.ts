/**
 * True in the CONSUMER's development build. The check must survive Vanguard's own library build and be decided by the
 * consumer's bundler:
 * - `import.meta.env.*` is inlined by Vite when Vanguard is built (always "production" in dist), so it cannot be used.
 * - `process.env.NODE_ENV` is left as written in a Vite library build; every consumer bundler (Vite, webpack, esbuild,
 *   Rollup + replace) replaces this exact member expression, so a production consumer build folds the function to
 *   `() => false` and drops every dev-only warning with its message (measured: Vite consumer build of the packed
 *   package). Keep the plain form: no optional chaining, no `globalThis.process`, no try/catch (a bundler cannot fold
 *   a try), or the warnings stay in production bundles.
 * - The ESM dist already relies on the consumer replacing `process.env.NODE_ENV` (bundled prop-types, tiny-invariant,
 *   use-gesture read it unguarded). The WordPress single file has no consumer bundler: vite.config.wordpress.ts
 *   defines it as "production" at Vanguard build time, so that bundle is silent and never reads `process`.
 */
export const isDevBuild = (): boolean => process.env.NODE_ENV !== 'production';

/**
 * A development-only warning. Vanguard's library build drops `console.*` calls (esbuild `drop: ["console"]`, a
 * project-wide choice since the first commit), which also removed every dev warning from the shipped package; the
 * warning is written through `globalThis.console`, which that drop does not match. In a production consumer build
 * `isDevBuild()` is false and nothing is printed.
 */
export const devWarn = (message: string): void => {
  if (isDevBuild()) globalThis.console.warn(message);
};
