// MUI removal (owner decision 2026-11-29): MUI-only props with no real consumer use are accepted by the types and
// ignored at runtime. In development each distinct (component, prop) pair warns once.
const warned = new Set<string>();

// `process` may not exist in the WordPress single-file build; a consumer bundler replaces it in the ESM build.
const isProduction = () => typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';

export const warnIgnoredMuiProps = (component: string, keys: readonly string[]) => {
  if (keys.length === 0 || isProduction()) return;
  const fresh = keys.filter((key) => !warned.has(`${component}:${key}`));
  if (fresh.length === 0) return;
  for (const key of fresh) warned.add(`${component}:${key}`);
  console.warn(
    `Vanguard ${component}: ignored MUI-only prop(s) ${fresh.join(', ')}. Vanguard no longer ships MUI; ` +
      'these props have no effect.',
  );
};

/** Test hook: forget which pairs already warned. */
export const resetIgnoredMuiPropWarnings = () => warned.clear();

/**
 * Splits `props` into the modelled part (returned) and ignored MUI-only props (dropped and warned through
 * `warnIgnoredMuiProps`). `data-*` and undefined values are kept. Returns the same object when nothing is dropped.
 */
export const dropIgnoredMuiProps = <P extends Record<string, unknown>>(
  component: string,
  props: P,
  isModelled: (name: string) => boolean,
): P => {
  const ignored = Object.keys(props).filter(
    (name) => !isModelled(name) && !name.startsWith('data-') && props[name] !== undefined,
  );
  if (ignored.length === 0) return props;
  warnIgnoredMuiProps(component, ignored);
  const kept: Record<string, unknown> = { ...props };
  for (const name of ignored) delete kept[name];
  return kept as P;
};
