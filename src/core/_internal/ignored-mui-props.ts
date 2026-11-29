/**
 * MUI out (owner decision 2026-11-29; rule decided-by-watchdog): an exported component keeps MUI-only props in its
 * types so consumer code still type-checks, but a prop with zero real uses (rc-webapp, WordPress) is ignored at runtime
 * with one dev warning per component and prop. Same wording as the declared `sx` narrowing (src/primitives/react/sx-compat.ts).
 */
const warned = new Set<string>();

const isDev = () => {
  try {
    return import.meta.env?.MODE !== 'production';
  } catch {
    return false;
  }
};

/** Splits `props` into the modelled part (returned) and ignored MUI-only props (dropped, warned once each in dev). */
export const dropIgnoredMuiProps = <P extends Record<string, unknown>>(
  component: string,
  props: P,
  isModelled: (name: string) => boolean,
): P => {
  let kept: Record<string, unknown> | null = null;
  for (const name of Object.keys(props)) {
    if (isModelled(name) || name.startsWith('data-') || props[name] === undefined) continue;
    kept ??= { ...props };
    delete kept[name];
    const key = `${component}:${name}`;
    if (isDev() && !warned.has(key)) {
      warned.add(key);
      console.warn(`Vanguard ${component}: ${name} is not supported since MUI was removed; ignored.`);
    }
  }
  return (kept ?? props) as P;
};

/** Test helper: forget which warnings were already printed. */
export const resetIgnoredMuiPropWarnings = () => warned.clear();
