# Knob IDs renamed before 5.0.0-rc.1

If a project used an unpublished 5.0 build, replace the exact old IDs in its `.vanguard` config and the matching CSS
custom-property names in `.vanguard/tokens.css` or other override styles. Keep the override values and their scope.
Search both declarations and `var()` reads. The release candidate uses the new names without aliases.

Vanguard 4.x projects have no knob IDs to migrate. Presets, knob values, and reseller theme names stay the same.

| Previous ID | Current ID | Previous CSS property | Current CSS property |
| --- | --- | --- | --- |
| `actionBar.surface` | `actionBar.fill` | `--vgk-action-bar-surface` | `--vgk-action-bar-fill` |
| `alert.dangerIconColor` | `alert.dangerIconInk` | `--vgk-alert-danger-icon-color` | `--vgk-alert-danger-icon-ink` |
| `alert.infoIconColor` | `alert.infoIconInk` | `--vgk-alert-info-icon-color` | `--vgk-alert-info-icon-ink` |
| `alert.successIconColor` | `alert.successIconInk` | `--vgk-alert-success-icon-color` | `--vgk-alert-success-icon-ink` |
| `alert.textColor` | `alert.textInk` | `--vgk-alert-text-color` | `--vgk-alert-text-ink` |
| `alert.warnIconColor` | `alert.warnIconInk` | `--vgk-alert-warn-icon-color` | `--vgk-alert-warn-icon-ink` |
| `button.defaultFocusColor` | `button.defaultFocusRingColor` | `--vgk-button-default-focus-color` | `--vgk-button-default-focus-ring-color` |
| `button.mutedFocusColor` | `button.mutedFocusRingColor` | `--vgk-button-muted-focus-color` | `--vgk-button-muted-focus-ring-color` |
| `button.outlineBorder` | `button.outlineBorderColor` | `--vgk-button-outline-border` | `--vgk-button-outline-border-color` |
| `button.outlineFocusBorder` | `button.outlineFocusBorderColor` | `--vgk-button-outline-focus-border` | `--vgk-button-outline-focus-border-color` |
| `button.outlineHoverBorder` | `button.outlineHoverBorderColor` | `--vgk-button-outline-hover-border` | `--vgk-button-outline-hover-border-color` |
| `button.primaryFocusColor` | `button.primaryFocusRingColor` | `--vgk-button-primary-focus-color` | `--vgk-button-primary-focus-ring-color` |
| `button.secondaryFocusColor` | `button.secondaryFocusRingColor` | `--vgk-button-secondary-focus-color` | `--vgk-button-secondary-focus-ring-color` |
| `button.shimmerFocusColor` | `button.shimmerFocusRingColor` | `--vgk-button-shimmer-focus-color` | `--vgk-button-shimmer-focus-ring-color` |
| `charts.axisLabelColor` | `charts.axisLabelInk` | `--vgk-charts-axis-label-color` | `--vgk-charts-axis-label-ink` |
| `checkBox.checkedHoverColor` | `checkBox.checkedHoverFill` | `--vgk-check-box-checked-hover-color` | `--vgk-check-box-checked-hover-fill` |
| `chip.outlinedBorder` | `chip.outlinedBorderColor` | `--vgk-chip-outlined-border` | `--vgk-chip-outlined-border-color` |
| `errorModal.codeColor` | `errorModal.codeInk` | `--vgk-error-modal-code-color` | `--vgk-error-modal-code-ink` |
| `errorModal.messageColor` | `errorModal.messageInk` | `--vgk-error-modal-message-color` | `--vgk-error-modal-message-ink` |
| `field.placeholderColor` | `field.placeholderInk` | `--vgk-field-placeholder-color` | `--vgk-field-placeholder-ink` |
| `field.ringWidth` | `field.focusRingWidth` | `--vgk-field-ring-width` | `--vgk-field-focus-ring-width` |
| `infoBox.border` | `infoBox.borderWidth` | `--vgk-info-box-border` | `--vgk-info-box-border-width` |
| `infoBox.descriptionColor` | `infoBox.descriptionInk` | `--vgk-info-box-description-color` | `--vgk-info-box-description-ink` |
| `infoBox.titleColor` | `infoBox.titleInk` | `--vgk-info-box-title-color` | `--vgk-info-box-title-ink` |
| `loader.discSurface` | `loader.discFill` | `--vgk-loader-disc-surface` | `--vgk-loader-disc-fill` |
| `loader.ringAccent` | `loader.spinnerAccent` | `--vgk-loader-ring-accent` | `--vgk-loader-spinner-accent` |
| `loader.ringOffset` | `loader.spinnerOffset` | `--vgk-loader-ring-offset` | `--vgk-loader-spinner-offset` |
| `loader.ringRadius` | `loader.spinnerRadius` | `--vgk-loader-ring-radius` | `--vgk-loader-spinner-radius` |
| `loader.ringShadowOffset` | `loader.spinnerShadowOffset` | `--vgk-loader-ring-shadow-offset` | `--vgk-loader-spinner-shadow-offset` |
| `loader.ringSize` | `loader.spinnerSize` | `--vgk-loader-ring-size` | `--vgk-loader-spinner-size` |
| `loader.ringTrack` | `loader.spinnerTrack` | `--vgk-loader-ring-track` | `--vgk-loader-spinner-track` |
| `loader.ringWidth` | `loader.spinnerWidth` | `--vgk-loader-ring-width` | `--vgk-loader-spinner-width` |
| `loadingModal.messageColor` | `loadingModal.messageInk` | `--vgk-loading-modal-message-color` | `--vgk-loading-modal-message-ink` |
| `loadingModal.ringAccent` | `loadingModal.spinnerAccent` | `--vgk-loading-modal-ring-accent` | `--vgk-loading-modal-spinner-accent` |
| `loadingModal.ringDuration` | `loadingModal.spinnerDuration` | `--vgk-loading-modal-ring-duration` | `--vgk-loading-modal-spinner-duration` |
| `loadingModal.ringRadius` | `loadingModal.spinnerRadius` | `--vgk-loading-modal-ring-radius` | `--vgk-loading-modal-spinner-radius` |
| `loadingModal.ringSize` | `loadingModal.spinnerSize` | `--vgk-loading-modal-ring-size` | `--vgk-loading-modal-spinner-size` |
| `loadingModal.ringTrack` | `loadingModal.spinnerTrack` | `--vgk-loading-modal-ring-track` | `--vgk-loading-modal-spinner-track` |
| `loadingModal.ringWidth` | `loadingModal.spinnerWidth` | `--vgk-loading-modal-ring-width` | `--vgk-loading-modal-spinner-width` |
| `loadingModal.titleColor` | `loadingModal.titleInk` | `--vgk-loading-modal-title-color` | `--vgk-loading-modal-title-ink` |
| `modal.footerSecondaryColor` | `modal.footerSecondaryInk` | `--vgk-modal-footer-secondary-color` | `--vgk-modal-footer-secondary-ink` |
| `modal.footerSecondaryHoverColor` | `modal.footerSecondaryHoverInk` | `--vgk-modal-footer-secondary-hover-color` | `--vgk-modal-footer-secondary-hover-ink` |
| `modal.fullscreenSurface` | `modal.fullscreenFill` | `--vgk-modal-fullscreen-surface` | `--vgk-modal-fullscreen-fill` |
| `modal.headerTitleColor` | `modal.headerTitleInk` | `--vgk-modal-header-title-color` | `--vgk-modal-header-title-ink` |
| `pagination.selectedColor` | `pagination.selectedInk` | `--vgk-pagination-selected-color` | `--vgk-pagination-selected-ink` |
| `progressBar.indicatorColor` | `progressBar.indicatorFill` | `--vgk-progress-bar-indicator-color` | `--vgk-progress-bar-indicator-fill` |
| `progressBar.trackColor` | `progressBar.trackFill` | `--vgk-progress-bar-track-color` | `--vgk-progress-bar-track-fill` |
| `radioButton.checkedColor` | `radioButton.checkedInk` | `--vgk-radio-button-checked-color` | `--vgk-radio-button-checked-ink` |
| `radioButton.checkedHoverColor` | `radioButton.checkedHoverInk` | `--vgk-radio-button-checked-hover-color` | `--vgk-radio-button-checked-hover-ink` |
| `radioButton.ring` | `radioButton.outline` | `--vgk-radio-button-ring` | `--vgk-radio-button-outline` |
| `radioButton.ringColor` | `radioButton.outlineColor` | `--vgk-radio-button-ring-color` | `--vgk-radio-button-outline-color` |
| `radioButton.ringSize` | `radioButton.outlineSize` | `--vgk-radio-button-ring-size` | `--vgk-radio-button-outline-size` |
| `standardModal.messageColor` | `standardModal.messageInk` | `--vgk-standard-modal-message-color` | `--vgk-standard-modal-message-ink` |
| `switch.checkedColor` | `switch.checkedFill` | `--vgk-switch-checked-color` | `--vgk-switch-checked-fill` |
| `switch.focusColor` | `switch.focusRingColor` | `--vgk-switch-focus-color` | `--vgk-switch-focus-ring-color` |
| `tabs.selectedColor` | `tabs.selectedInk` | `--vgk-tabs-selected-color` | `--vgk-tabs-selected-ink` |
| `tabs.selectedFocusColor` | `tabs.selectedFocusRingColor` | `--vgk-tabs-selected-focus-color` | `--vgk-tabs-selected-focus-ring-color` |
| `textEditDrawer.cancelColor` | `textEditDrawer.cancelInk` | `--vgk-text-edit-drawer-cancel-color` | `--vgk-text-edit-drawer-cancel-ink` |
| `textEditDrawer.cancelHoverColor` | `textEditDrawer.cancelHoverInk` | `--vgk-text-edit-drawer-cancel-hover-color` | `--vgk-text-edit-drawer-cancel-hover-ink` |
| `textEditDrawer.descriptionColor` | `textEditDrawer.descriptionInk` | `--vgk-text-edit-drawer-description-color` | `--vgk-text-edit-drawer-description-ink` |
| `textEditDrawer.titleColor` | `textEditDrawer.titleInk` | `--vgk-text-edit-drawer-title-color` | `--vgk-text-edit-drawer-title-ink` |
| `toggleButtonGroup.hoverColor` | `toggleButtonGroup.hoverInk` | `--vgk-toggle-button-group-hover-color` | `--vgk-toggle-button-group-hover-ink` |
| `toggleButtonGroup.labelColor` | `toggleButtonGroup.labelInk` | `--vgk-toggle-button-group-label-color` | `--vgk-toggle-button-group-label-ink` |
| `toggleButtonGroup.selectedColor` | `toggleButtonGroup.selectedInk` | `--vgk-toggle-button-group-selected-color` | `--vgk-toggle-button-group-selected-ink` |
