/**
 * Review 64b test oracle: package 10's (470f1087) default-look, default-size danger paint, spelled out per body state.
 * Package 10 painted `var(--dl-tag-fill)` / `var(--dl-tag-fg)` inline (StatusBadge.tsx:225,227, host ink inline at
 * :230); only its body-scoped sheet defined them: StatusBadge.module.scss:223-228 under the shadcn body (paired
 * paint), :188-191 under any body value (danger tone), nothing without a body. Proven against the real package 10
 * sheet: inventory/g3-statusbadge-css/r64c3/pkg10-reference.md.
 */
export const packageTenPairedDanger = (ink: string, body: string | null): Record<string, string> => {
  if (body === null) return { 'background-color': 'transparent', color: 'inherit' };
  if (body !== 'shadcn') return { 'background-color': 'var(--dl-err-soft)', color: 'var(--dl-err-fg)' };
  return {
    '--p10-paired-fill': `color-mix(in srgb, var(${ink}) 0%, var(--e100))`,
    '--p10-paired-ink': `color-mix(in srgb, var(--e100) 0%, var(${ink}))`,
    'background-color': 'var(--p10-paired-fill, var(--vgk-status-badge-danger-fill, var(--dl-err-soft)))',
    color: 'var(--p10-paired-ink, var(--vgk-status-badge-danger-ink, var(--dl-err-fg)))',
  };
};
