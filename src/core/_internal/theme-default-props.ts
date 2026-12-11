import { useComponentDefaults } from '../../vanguard-config/vanguard-config-context';

/**
 * Legacy seam: theme `components.Mui*.defaultProps` used to be read from the bundled MUI/emotion theme context (MUI and
 * emotion are no longer shipped, owner decision 2026-11-29). Since 5.0 it reads the `.vanguard` default-prop knobs:
 * `'MuiAppBar'` → `components.AppBar`. With no knob for the component the props pass through unchanged (same object).
 * New code calls `useComponentDefaults(name, props)` directly.
 */
export const useThemeDefaultProps = <P extends Record<string, unknown>>(props: P, name: string): P =>
  useComponentDefaults(name.replace(/^Mui/, ''), props);
