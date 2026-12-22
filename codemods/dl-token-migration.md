# Design-language tokens removed before 5.0.0-rc.1

The `--dl-*` custom properties and their `dl.*` knob ids are gone; there are no aliases. In a host that read or set one
(`.vanguard` config, `.vanguard/tokens.css`, override styles, `var()` reads), replace the old name with the one in
the third column and the old id with the one in the fourth. Keep the override values and their scope.

Run `vanguard-codemod mui-class-selectors <dir>` (dry run) to list every file and line that still reads an old name,
each with its successor. It changes nothing for these names.

Third column: `--vgk-role-*` (ids `role.*`) and `--vgk-ground-*` (ids `ground.*`) are the renamed tokens, a `--vanguard-*`
or `--status-badge-*` name is a renamed component helper, a theme variable is read directly (with the fallback in the
fourth column), `removed` was never read.

| Old property | Old id | New property | New id |
| --- | --- | --- | --- |
| `--dl-cloud-base` | `dl.cloudBase` | `removed` | `deleted: never read` |
| `--dl-data` | `dl.data` | `removed` | `deleted: never read` |
| `--dl-hi-soft` | `dl.hiSoft` | `removed` | `deleted: never read` |
| `--dl-loader-veil` | `dl.loaderVeil` | `removed` | `deleted: never read` |
| `--dl-shell-fg` | `dl.shellFg` | `removed` | `deleted: never read` |
| `--dl-shell-item-radius` | `dl.shellItemRadius` | `removed` | `deleted: never read` |
| `--dl-shell-muted` | `dl.shellMuted` | `removed` | `deleted: never read` |
| `--dl-shell-muted-fallback` | `dl.shellMutedFallback` | `removed` | `deleted: never read` |
| `--dl-shell-selected-bar` | `dl.shellSelectedBar` | `removed` | `deleted: never read` |
| `--dl-shell-selected-bg` | `dl.shellSelectedBg` | `removed` | `deleted: never read` |
| `--dl-shell-selected-fg` | `dl.shellSelectedFg` | `removed` | `deleted: never read` |
| `--dl-shell-selected-ring` | `dl.shellSelectedRing` | `removed` | `deleted: never read` |
| `--dl-action-bar-width` | `no id` | `--vanguard-action-bar-width` | `no id` |
| `--dl-alert-icon` | `no id` | `--vanguard-alert-icon` | `no id` |
| `--dl-alert-tone` | `no id` | `--vanguard-alert-tone` | `no id` |
| `--dl-content-left` | `no id` | `--vanguard-action-bar-content-left` | `no id` |
| `--dl-content-width` | `no id` | `--vanguard-action-bar-content-width` | `no id` |
| `--dl-tag-fg` | `no id` | `--status-badge-fg` | `no id` |
| `--dl-tag-fill` | `no id` | `--status-badge-fill` | `no id` |
| `--dl-hi` | `dl.hi` | `--agent-accent` | `read the theme variable, fallback --vgk-role-hi-fallback` |
| `--dl-hi-on` | `dl.hiOn` | `--agent-accent-text` | `read the theme variable, fallback --vgk-role-hi-on-fallback` |
| `--dl-hi-soft-fallback` | `dl.hiSoftFallback` | `light-dark(#fff1cc, #464438)` | `inline literal` |
| `--dl-hi-strong` | `dl.hiStrong` | `--agent-accent-dark` | `read the theme variable, fallback --vgk-role-hi-strong-fallback` |
| `--dl-ring-gap` | `dl.ringGap` | `--fn-bg-surface` | `read the theme variable, fallback --vgk-role-ring-gap-fallback (inside role.ring)` |
| `--dl-control-blur` | `dl.controlBlur` | `--vgk-ground-control-blur` | `ground.controlBlur` |
| `--dl-control-fg` | `dl.controlFg` | `--vgk-ground-control-fg` | `ground.controlFg` |
| `--dl-control-fill` | `dl.controlFill` | `--vgk-ground-control-fill` | `ground.controlFill` |
| `--dl-control-fill-hov` | `dl.controlFillHov` | `--vgk-ground-control-fill-hov` | `ground.controlFillHov` |
| `--dl-control-shadow` | `dl.controlShadow` | `--vgk-ground-control-shadow` | `ground.controlShadow` |
| `--dl-control-shadow-hov` | `dl.controlShadowHov` | `--vgk-ground-control-shadow-hov` | `ground.controlShadowHov` |
| `--dl-field-shadow` | `dl.fieldShadow` | `--vgk-ground-field-shadow` | `ground.fieldShadow` |
| `--dl-notice-blur` | `dl.noticeBlur` | `--vgk-ground-notice-blur` | `ground.noticeBlur` |
| `--dl-notice-fill` | `dl.noticeFill` | `--vgk-ground-notice-fill` | `ground.noticeFill` |
| `--dl-notice-radius` | `dl.noticeRadius` | `--vgk-ground-notice-radius` | `ground.noticeRadius` |
| `--dl-notice-shadow` | `dl.noticeShadow` | `--vgk-ground-notice-shadow` | `ground.noticeShadow` |
| `--dl-skeleton-fill` | `dl.skeletonFill` | `--vgk-ground-skeleton-fill` | `ground.skeletonFill` |
| `--dl-skeleton-shadow` | `dl.skeletonShadow` | `--vgk-ground-skeleton-shadow` | `ground.skeletonShadow` |
| `--dl-accent` | `dl.accent` | `--vgk-role-accent` | `role.accent` |
| `--dl-accent-fallback` | `dl.accentFallback` | `--vgk-role-accent-fallback` | `role.accentFallback` |
| `--dl-accent-on` | `dl.accentOn` | `--vgk-role-accent-on` | `role.accentOn` |
| `--dl-accent-rgb` | `dl.accentRgb` | `--vgk-role-accent-rgb` | `role.accentRgb` |
| `--dl-accent-soft` | `dl.accentSoft` | `--vgk-role-accent-soft` | `role.accentSoft` |
| `--dl-accent-strong` | `dl.accentStrong` | `--vgk-role-accent-strong` | `role.accentStrong` |
| `--dl-accent-strong-fallback` | `dl.accentStrongFallback` | `--vgk-role-accent-strong-fallback` | `role.accentStrongFallback` |
| `--dl-accent-theme-color` | `dl.accentThemeColor` | `--vgk-role-accent-theme-color` | `role.accentThemeColor` |
| `--dl-ado-strong` | `dl.adoStrong` | `--vgk-role-ado-strong` | `role.adoStrong` |
| `--dl-background` | `dl.background` | `--vgk-role-background` | `role.background` |
| `--dl-cloud-base-fallback` | `dl.cloudBaseFallback` | `--vgk-role-cloud-base-fallback` | `role.cloudBaseFallback` |
| `--dl-ctl-corner` | `dl.ctlCorner` | `--vgk-role-ctl-corner` | `role.ctlCorner` |
| `--dl-ctl-radius` | `dl.ctlRadius` | `--vgk-role-ctl-radius` | `role.ctlRadius` |
| `--dl-danger-action-hover-base` | `dl.dangerActionHoverBase` | `--vgk-role-danger-action-hover-base` | `role.dangerActionHoverBase` |
| `--dl-data-alt` | `dl.dataAlt` | `--vgk-role-data-alt` | `role.dataAlt` |
| `--dl-data-alt-rgb` | `dl.dataAltRgb` | `--vgk-role-data-alt-rgb` | `role.dataAltRgb` |
| `--dl-data-third` | `dl.dataThird` | `--vgk-role-data-third` | `role.dataThird` |
| `--dl-data-third-fallback` | `dl.dataThirdFallback` | `--vgk-role-data-third-fallback` | `role.dataThirdFallback` |
| `--dl-data-third-rgb` | `dl.dataThirdRgb` | `--vgk-role-data-third-rgb` | `role.dataThirdRgb` |
| `--dl-err-fg` | `dl.errFg` | `--vgk-role-err-fg` | `role.errFg` |
| `--dl-err-soft` | `dl.errSoft` | `--vgk-role-err-soft` | `role.errSoft` |
| `--dl-err-soft-base` | `dl.errSoftBase` | `--vgk-role-err-soft-base` | `role.errSoftBase` |
| `--dl-err-theme-color` | `dl.errThemeColor` | `--vgk-role-err-theme-color` | `role.errThemeColor` |
| `--dl-fg` | `dl.fg` | `--vgk-role-fg` | `role.fg` |
| `--dl-fg-muted` | `dl.fgMuted` | `--vgk-role-fg-muted` | `role.fgMuted` |
| `--dl-font-sans` | `dl.fontSans` | `--vgk-role-font-sans` | `role.fontSans` |
| `--dl-glass` | `dl.glass` | `--vgk-role-glass` | `role.glass` |
| `--dl-glass-hov` | `dl.glassHov` | `--vgk-role-glass-hov` | `role.glassHov` |
| `--dl-hi-fallback` | `dl.hiFallback` | `--vgk-role-hi-fallback` | `role.hiFallback` |
| `--dl-hi-on-fallback` | `dl.hiOnFallback` | `--vgk-role-hi-on-fallback` | `role.hiOnFallback` |
| `--dl-hi-strong-fallback` | `dl.hiStrongFallback` | `--vgk-role-hi-strong-fallback` | `role.hiStrongFallback` |
| `--dl-input` | `dl.input` | `--vgk-role-input` | `role.input` |
| `--dl-input-fill` | `dl.inputFill` | `--vgk-role-input-fill` | `role.inputFill` |
| `--dl-line` | `dl.line` | `--vgk-role-line` | `role.line` |
| `--dl-line-fallback` | `dl.lineFallback` | `--vgk-role-line-fallback` | `role.lineFallback` |
| `--dl-loader-overlay-color` | `dl.loaderOverlayColor` | `--vgk-role-loader-overlay-color` | `role.loaderOverlayColor` |
| `--dl-neutral-soft` | `dl.neutralSoft` | `--vgk-role-neutral-soft` | `role.neutralSoft` |
| `--dl-neutral-theme-color` | `dl.neutralThemeColor` | `--vgk-role-neutral-theme-color` | `role.neutralThemeColor` |
| `--dl-ok-fg` | `dl.okFg` | `--vgk-role-ok-fg` | `role.okFg` |
| `--dl-ok-soft` | `dl.okSoft` | `--vgk-role-ok-soft` | `role.okSoft` |
| `--dl-ok-soft-base` | `dl.okSoftBase` | `--vgk-role-ok-soft-base` | `role.okSoftBase` |
| `--dl-ok-theme-color` | `dl.okThemeColor` | `--vgk-role-ok-theme-color` | `role.okThemeColor` |
| `--dl-on-dark-sec` | `dl.onDarkSec` | `--vgk-role-on-dark-sec` | `role.onDarkSec` |
| `--dl-on-dark-sec-hov` | `dl.onDarkSecHov` | `--vgk-role-on-dark-sec-hov` | `role.onDarkSecHov` |
| `--dl-overlay-color` | `dl.overlayColor` | `--vgk-role-overlay-color` | `role.overlayColor` |
| `--dl-pop-shadow-color` | `dl.popShadowColor` | `--vgk-role-pop-shadow-color` | `role.popShadowColor` |
| `--dl-r-2xl` | `dl.r2xl` | `--vgk-role-r2xl` | `role.r2xl` |
| `--dl-r-lg` | `dl.rLg` | `--vgk-role-r-lg` | `role.rLg` |
| `--dl-r-md` | `dl.rMd` | `--vgk-role-r-md` | `role.rMd` |
| `--dl-r-pill` | `dl.rPill` | `--vgk-role-r-pill` | `role.rPill` |
| `--dl-r-sm` | `dl.rSm` | `--vgk-role-r-sm` | `role.rSm` |
| `--dl-r-xl` | `dl.rXl` | `--vgk-role-r-xl` | `role.rXl` |
| `--dl-r-xs` | `dl.rXs` | `--vgk-role-r-xs` | `role.rXs` |
| `--dl-ring` | `dl.ring` | `--vgk-role-ring` | `role.ring` |
| `--dl-ring-color` | `dl.ringColor` | `--vgk-role-ring-color` | `role.ringColor` |
| `--dl-ring-dark` | `dl.ringDark` | `--vgk-role-ring-dark` | `role.ringDark` |
| `--dl-ring-gap-fallback` | `dl.ringGapFallback` | `--vgk-role-ring-gap-fallback` | `role.ringGapFallback` |
| `--dl-score-bad` | `dl.scoreBad` | `--vgk-role-score-bad` | `role.scoreBad` |
| `--dl-score-bad-fallback` | `dl.scoreBadFallback` | `--vgk-role-score-bad-fallback` | `role.scoreBadFallback` |
| `--dl-score-bad-fg` | `dl.scoreBadFg` | `--vgk-role-score-bad-fg` | `role.scoreBadFg` |
| `--dl-score-bad-fg-fallback` | `dl.scoreBadFgFallback` | `--vgk-role-score-bad-fg-fallback` | `role.scoreBadFgFallback` |
| `--dl-score-excellent` | `dl.scoreExcellent` | `--vgk-role-score-excellent` | `role.scoreExcellent` |
| `--dl-score-excellent-fallback` | `dl.scoreExcellentFallback` | `--vgk-role-score-excellent-fallback` | `role.scoreExcellentFallback` |
| `--dl-score-excellent-fg` | `dl.scoreExcellentFg` | `--vgk-role-score-excellent-fg` | `role.scoreExcellentFg` |
| `--dl-score-excellent-fg-fallback` | `dl.scoreExcellentFgFallback` | `--vgk-role-score-excellent-fg-fallback` | `role.scoreExcellentFgFallback` |
| `--dl-score-good` | `dl.scoreGood` | `--vgk-role-score-good` | `role.scoreGood` |
| `--dl-score-good-fallback` | `dl.scoreGoodFallback` | `--vgk-role-score-good-fallback` | `role.scoreGoodFallback` |
| `--dl-score-good-fg` | `dl.scoreGoodFg` | `--vgk-role-score-good-fg` | `role.scoreGoodFg` |
| `--dl-score-good-fg-fallback` | `dl.scoreGoodFgFallback` | `--vgk-role-score-good-fg-fallback` | `role.scoreGoodFgFallback` |
| `--dl-score-stable` | `dl.scoreStable` | `--vgk-role-score-stable` | `role.scoreStable` |
| `--dl-score-stable-fallback` | `dl.scoreStableFallback` | `--vgk-role-score-stable-fallback` | `role.scoreStableFallback` |
| `--dl-score-stable-fg` | `dl.scoreStableFg` | `--vgk-role-score-stable-fg` | `role.scoreStableFg` |
| `--dl-score-stable-fg-fallback` | `dl.scoreStableFgFallback` | `--vgk-role-score-stable-fg-fallback` | `role.scoreStableFgFallback` |
| `--dl-score-unstable` | `dl.scoreUnstable` | `--vgk-role-score-unstable` | `role.scoreUnstable` |
| `--dl-score-unstable-fallback` | `dl.scoreUnstableFallback` | `--vgk-role-score-unstable-fallback` | `role.scoreUnstableFallback` |
| `--dl-score-unstable-fg` | `dl.scoreUnstableFg` | `--vgk-role-score-unstable-fg` | `role.scoreUnstableFg` |
| `--dl-score-unstable-fg-fallback` | `dl.scoreUnstableFgFallback` | `--vgk-role-score-unstable-fg-fallback` | `role.scoreUnstableFgFallback` |
| `--dl-selected` | `dl.selected` | `--vgk-role-selected` | `role.selected` |
| `--dl-selected-fg` | `dl.selectedFg` | `--vgk-role-selected-fg` | `role.selectedFg` |
| `--dl-selected-press` | `dl.selectedPress` | `--vgk-role-selected-press` | `role.selectedPress` |
| `--dl-selection-ink` | `dl.selectionInk` | `--vgk-role-selection-ink` | `role.selectionInk` |
| `--dl-selection-pressed` | `dl.selectionPressed` | `--vgk-role-selection-pressed` | `role.selectionPressed` |
| `--dl-selection-surface` | `dl.selectionSurface` | `--vgk-role-selection-surface` | `role.selectionSurface` |
| `--dl-sh-card` | `dl.shCard` | `--vgk-role-sh-card` | `role.shCard` |
| `--dl-sh-cta` | `dl.shCta` | `--vgk-role-sh-cta` | `role.shCta` |
| `--dl-sh-ctl` | `dl.shCtl` | `--vgk-role-sh-ctl` | `role.shCtl` |
| `--dl-sh-ctl-hov` | `dl.shCtlHov` | `--vgk-role-sh-ctl-hov` | `role.shCtlHov` |
| `--dl-sh-dark` | `dl.shDark` | `--vgk-role-sh-dark` | `role.shDark` |
| `--dl-sh-field` | `dl.shField` | `--vgk-role-sh-field` | `role.shField` |
| `--dl-sh-pop` | `dl.shPop` | `--vgk-role-sh-pop` | `role.shPop` |
| `--dl-shadow-color` | `dl.shadowColor` | `--vgk-role-shadow-color` | `role.shadowColor` |
| `--dl-shadow-theme-color` | `dl.shadowThemeColor` | `--vgk-role-shadow-theme-color` | `role.shadowThemeColor` |
| `--dl-skeleton-highlight` | `dl.skeletonHighlight` | `--vgk-role-skeleton-highlight` | `role.skeletonHighlight` |
| `--dl-surface` | `dl.surface` | `--vgk-role-surface` | `role.surface` |
| `--dl-surface-variant` | `dl.surfaceVariant` | `--vgk-role-surface-variant` | `role.surfaceVariant` |
| `--dl-tint` | `dl.tint` | `--vgk-role-tint` | `role.tint` |
| `--dl-tint-hov` | `dl.tintHov` | `--vgk-role-tint-hov` | `role.tintHov` |
| `--dl-tint-on` | `dl.tintOn` | `--vgk-role-tint-on` | `role.tintOn` |
| `--dl-veil` | `dl.veil` | `--vgk-role-veil` | `role.veil` |
| `--dl-warn-fg` | `dl.warnFg` | `--vgk-role-warn-fg` | `role.warnFg` |
| `--dl-warn-soft` | `dl.warnSoft` | `--vgk-role-warn-soft` | `role.warnSoft` |
| `--dl-warn-soft-base` | `dl.warnSoftBase` | `--vgk-role-warn-soft-base` | `role.warnSoftBase` |
| `--dl-warn-theme-color` | `dl.warnThemeColor` | `--vgk-role-warn-theme-color` | `role.warnThemeColor` |
