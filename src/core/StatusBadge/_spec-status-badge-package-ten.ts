/**
 * Review 64b test oracle: package 10's (470f1087) default-look, default-size danger paint, spelled out per body state.
 * Package 10 painted the old tag tokens (now `--status-badge-fill` / `--status-badge-fg`) inline (StatusBadge.tsx:225,227, host ink inline at
 * :230); only its body-scoped sheet defined them: StatusBadge.module.scss:223-228 under the shadcn body (paired
 * paint), :188-191 under any body value (danger tone), nothing without a body. Proven against the real package 10
 * sheet: inventory/g3-statusbadge-css/r64c3/pkg10-reference.md.
 */
export const packageTenPairedDanger = (ink: string, body: string | null): Record<string, string> => {
  if (body === null) return { 'background-color': 'transparent', color: 'inherit' };
  if (body !== 'shadcn') return { 'background-color': 'var(--vgk-role-err-soft)', color: 'var(--vgk-role-err-fg)' };
  return {
    '--p10-paired-fill': `color-mix(in srgb, var(${ink}) 0%, var(--e100))`,
    '--p10-paired-ink': `color-mix(in srgb, var(--e100) 0%, var(${ink}))`,
    'background-color': 'var(--p10-paired-fill, var(--vgk-status-badge-danger-fill, var(--vgk-role-err-soft)))',
    color: 'var(--p10-paired-ink, var(--vgk-status-badge-danger-ink, var(--vgk-role-err-fg)))',
  };
};

export type PackageTenCell = {
  marker: 'classic' | 'designLanguage' | 'default';
  fill: string;
  ink: string;
  size: 'default' | 'compact';
  tone: 'danger' | 'success' | 'neutral';
};

/**
 * Package 10's whole paint for a badge, as its server markup wrote it inline (StatusBadge.tsx:224-230): classic the host
 * fill alone (ink inherited), the opted-in looks the host token first, the default-size danger the paired paint above.
 * Proven against package 10's own server markup (pin JS) under its own sheet (pin CSS): r64d/pkg10-proof.md.
 */
export const packageTenPaint = (cell: PackageTenCell, body: string | null): Record<string, string> => {
  if (cell.marker === 'classic') return { 'background-color': `var(${cell.fill})`, color: 'inherit' };
  if (cell.marker === 'default' && cell.size === 'default' && cell.tone === 'danger')
    return packageTenPairedDanger(cell.ink, body);
  return {
    'background-color': `var(${cell.fill}, var(--status-badge-fill))`,
    color: `var(${cell.ink}, var(--status-badge-fg))`,
  };
};
