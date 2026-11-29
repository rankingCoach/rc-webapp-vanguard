/**
 * Theme `components.Mui*.defaultProps` used to be read from the bundled MUI/emotion theme context. MUI and emotion are
 * no longer shipped (owner decision 2026-11-29). In the published package a consumer's own MUI ThemeProvider never
 * reached Vanguard's bundled context anyway, and Vanguard's own theme set no component defaults, so props pass through
 * unchanged. Kept as a hook so the callers stay as they are.
 */
export const useThemeDefaultProps = <P extends Record<string, unknown>>(props: P, _name: string): P => props;
