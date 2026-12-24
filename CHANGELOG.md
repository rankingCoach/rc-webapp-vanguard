# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## 5.0.0-rc.1 (unreleased)


### ⚠ BREAKING CHANGES

* **Design-language tokens:** the `--dl-*` custom properties and `dl.*` knob ids are removed, no aliases. Roles are `--vgk-role-*` (ids `role.*`), grounds `--vgk-ground-*` (`ground.*`), component helpers are renamed, 5 aliases read the theme directly and 12 unused ones are deleted. Table: `codemods/dl-token-migration.md`; `vanguard-codemod mui-class-selectors <dir>` lists every old read with its successor.
* **Default look switch:** set `body[data-design-language="default"]` for hosts that opt in through the DOM. A leftover raw `shadcn` value silently selects Design Language with no error. A raw `default` value that previously selected Design Language now selects the new default look. Use an empty attribute for Design Language and omit it for Classic. The typed preset `'default'` stays the same.
* **Text settings:** Vanguard no longer restyles its own `Text` from a stylesheet; size, line height, weight and alignment come
  from the props of `Text`. These knobs and their `--vgk-*` properties are removed, no aliases, and setting them has no effect:
  `actionBar.titleWeight/titleSize/titleLineHeight/descriptionSize/descriptionLineHeight`,
  `alert.textWeight/fontSize/lineHeight`, `avatar.initialsSize/initialsWeight`, `button.labelSize/labelLineHeight`,
  `cardSurfaces.titleSize/titleLineHeight/titleWeight`, `drawer.titleSize/titleLineHeight/titleWeight/descriptionLineHeight`,
  `errorModal.messageWeight/messageSize/messageLineHeight/messageAlign/codeSize/codeLineHeight`,
  `infoBox.titleWeight/titleFontSize/titleLineHeight/descriptionFontSize/descriptionLineHeight`,
  `loadingModal.titleWeight/titleSize/titleLineHeight/messageSize/messageLineHeight`,
  `modal.headerTitleWeight/headerTitleSize/headerTitleLineHeight`, `radioButton.optionLabelWeight`,
  `standardModal.messageSize/messageLineHeight/messageAlign`, `statusBadge.labelWeight/labelSize/labelLineHeight`,
  `table.headerWeight`, `tabs.selectedWeight`, `tagList.labelWeight/labelSize/labelLineHeight`,
  `textarea.counterFontSize/counterLineHeight` and
  `textEditDrawer.titleFontSize/titleLineHeight/descriptionFontSize/descriptionLineHeight`. The ink knobs stay. A `Text` you
  pass in yourself (a modal message, a notice's description, a menu label) keeps its own props.
* **Modal family:** the classic look (no `data-design-language` attribute) now has the design-language dialog: 24px
  corners, left-aligned title with a tinted icon disc, no coloured top line, 32px close button, right-aligned actions,
  16px phone insets and a full-width action stack. Confirm, accept and success dialogs are centred cards on phones, and
  confirm, accept and error dialogs are at most 480px wide. `ModalFooter` `buttonsPosition` no longer moves the actions.
  Under `data-design-language=""` the confirm button is no longer solid red and `LoadingModal` shows its animated picture
  again; both stay in the default look.
* **Drawer:** the classic look now has the design-language drawer: 24px inner corners, a softer veil and shadow, and a
  32px close button at the top right instead of a row of its own at the top left, so content starts 40px higher. A title
  leaves room for the button. Below 768px the drawer takes the whole screen without rounded corners. Inside
  `DrawerLayout` the drawer drops its own header row and 40px 48px inset, and the footer sits at the bottom.
* **TextEditDrawer:** the classic look now has the design-language layout: an 18 to 20px title, a small "Restore to default"
  button, and a footer at the bottom with Cancel left of Save (40px buttons, 48px on phones). The input is unchanged.
* **Input, Select, Textarea, Autocomplete, DatePicker, ColorPicker:** `data-design-language=""` no longer restyles the field. It is the
  classic one: a visible outline, 4px corners, no shadow or focus ring, and a label with its own background. The counter
  of a `Textarea` is back on its own line under the field, and `ColorPicker` has its 48px square beside the field instead
  of a round swatch inside it. The `field.*`, `textarea.*` and `colorPicker.*` styling knobs now act in the default look
  only. Classic and the default look are unchanged.
* **Button:** `data-design-language=""` no longer restyles the button. It is the classic one: no shadow on primary and muted
  buttons, a 32px blur behind blurred ones, and the classic focus ring. The button's shadow, blur and focus ring colour
  knobs now act in the default look only. Classic and the default look are unchanged.
* **Alert:** `data-design-language=""` no longer restyles the alert. It is the classic one: a coloured box with a 1px border
  and 2px corners, bold 16px text in the tone's colour and no icon. The `alert.*` knobs now act in the default look only.
  Classic and the default look are unchanged.
* **InfoBox:** `data-design-language=""` no longer restyles the notice. It is the classic one: a box with a 1px border and
  16px corners and no fill, the icon in its circle (a triangle for `warn`), a 16px / 500 title, 14px / 24px text, and the
  buttons below the text, also on phones. The `infoBox.*` knobs, `infoBox.toneGlyphOnly` included, now act in the default
  look only. `AiContentLabelInfoBox` follows it and keeps its border too. Classic and the default look are unchanged.
* **TagList, Tag:** `data-design-language=""` no longer restyles tags. A tag without a delete button is the classic one: 40px
  tall (it was 22px) with 8px corners and regular 16px text in the inherited colour, and the primary tag has the classic
  tint. The `tagList.*` knobs now act in the default look only. Classic and the default look are unchanged.
* **Tabs:** `data-design-language=""` no longer restyles tabs with `theme="floating"`. They are the classic ones: a tray in 10%
  of the theme's shadow colour without a shadow, a translucent white selected tab that brightens the tray, regular label
  text in the theme's button colour, and the classic focus ring. The `tabs.*` knobs for the tray's fill, shadow and blur, the
  selected tab and the label now act in the default look only. Classic, the default look and the other themes are unchanged.
* **ToggleButtonGroup:** `data-design-language=""` no longer restyles the segmented control (`variant="segmented"`). It is
  the classic one: a track in the muted button's fill with a 2px inset (it was 4px), 6px corners (4px on the items) unless
  `rounded`, and no shadow, so it is 4px less tall; the pressed item is a white glass chip at weight 500 (it was 600), and
  keyboard focus shows the outline without the ring around it. The `toggleButtonGroup.*` knobs now act in the default look
  only. Classic, the default look and the outlined group are unchanged.
* **CheckBox:** `data-design-language=""` no longer restyles the checkbox. It is the classic one: a 20px box (it was 18px)
  with 4px corners, the theme's border and fill colours, and no focus ring: keyboard focus changes only the border and fill
  colour. The `checkBox.*` knobs now act in the default look only. Classic and the default look are unchanged.
* **Slider:** `data-design-language=""` no longer restyles the slider. It is the classic one: an 8px track (4px when small)
  and a 32px thumb (24px when small) with the classic shadow and no focus ring. The `slider.*` knobs now act in the default
  look only. Classic and the default look are unchanged.
* **Switch, RadioButton, RadioButtonGroup:** `data-design-language=""` no longer restyles them. They are the classic ones: the
  on state takes the host theme's colours only, not the accent `--p500`, and the design-language focus ring is gone. A
  focused switch changes only its border and the halo around its thumb; a focused radio has the classic 2px outline. The
  `switch.*` and `radioButton.*` knobs now act in the default look only, except `switch.smallHeight` and
  `switch.smallWidth`, which still size the small switch in every look. Classic and the default look are unchanged.
* **StatusBadge:** the classic look now has the design-language badge: a flat 22px pill in the tone's tint, bold 12px text in
  the tone's dark step, and a 6px dot instead of the round icon, also where you pass an `icon`. Badges without an icon get no
  dot. AI, Ado, scheduled and other statuses without a tone keep their colours and icon and take only the shape.
  `size="compact"` stays 18px tall, with 12px text. The big and glass variants and the default look are unchanged.
* **EngagementCard:** the classic look now has the design-language card. The status badge gets a tint for every status, and a
  scheduled post shows its date there (`scheduledStatusLabel`) instead of `scheduleNotice`. Pictures have 12px corners, the
  footer actions are blue text buttons at the right, the menu is a round 32px button with a grey tint, and an event shows
  one quiet date line with a clock: `event.dateLine` is deprecated and has no effect. Outside the default look, long footer
  labels go to a second line and the actions are readable in dark mode. The default look is unchanged.
* **Chip:** the classic look now has the design-language chip: a pill with a flat tint, also when outlined. Clickable chips
  take the muted control fill, a soft shadow and the shared focus ring, and keep that shadow while pressed. The theme's
  `--fn-bg-var`, `--fn-brd-gl` and `--button-muted-*` colours still come first, so an outlined chip keeps a themed border.
  Chips that can only be deleted, such as the selected values of `Autocomplete`, no longer turn grey on keyboard focus.
  Sizes, text and the default look are unchanged.
* **Skeleton:** the classic look now has the design-language shape: 8px corners by default instead of 4px. Circles and a
  `borderRadius` you pass stay. The fill stays the theme's grey `--fn-bg-hov-n-gl` in classic and under
  `data-design-language=""`, with no shadow. Without a theme it is the same grey instead of transparent. The default look is
  unchanged.
* **ActionBar:** the classic look now has the design-language bar: it floats 24px above the bottom edge (16px on phones),
  at most 880px wide with 24px corners and a pop shadow, centred on `.react-container`, or on the column in
  `--dl-content-left` / `--dl-content-width` when the layout publishes one. The message has a 20px icon without a disc,
  a bold 14px title, a 14px description and a 40px button; on phones a description under a title is for screen readers
  only and the button is full width. The bar fills with `--fn-bg-surface` instead of `--fn-bg`, and the page's bottom margin also clears
  the gap under the bar. Under `data-design-language=""` it no longer covers a menu beside the page. The default look is
  unchanged.
* **Menu, Select, SearchableSelect:** the classic look now lifts the open menu or list with the design-language pop shadow,
  which is wider and softer. Under `data-design-language=""` the panel is back to 4px corners (it was 16px), and the
  controls inside a menu or a `Popover` are no longer tinted. `menu.paperRadius` now acts in the default look only. The
  default look is unchanged.
* **Charts:** in the classic look the bar, stacked bar and area charts now draw their grid lines and ticks as the theme's
  hairline (in dark, a tenth of the text colour, because the hairline is the colour of the cards), and axis labels are 11px in
  `--fn-fg-light`, also in the line chart. The line chart keeps its dashed grid, now under `data-design-language=""` too. A
  colour or font size for axis labels passed in a chart's options has no effect. The default look is unchanged.
* **Fallback colours:** without a host theme, the classic look now paints chart series and the `RecommendationCard` badge
  in their fallback colours too. With a theme nothing changes. The `data-look` attribute of `StatusBadge` is `default` or
  `classic`; it no longer says `designLanguage`.
* **ProgressBar:** the classic look now has the design-language bar: a pill, at most 6px high (a larger `height` is capped, 3
  to 5px bars stay), filled with the theme's accent `--p500` instead of `--i500`. A `color` or `bgColor` you pass stays.
  The same fill applies under `data-design-language=""`. The default look is unchanged.
* **Loader:** the classic full-screen loader now has the design-language look: a white veil at 45% with a 2px blur instead of
  the theme's shadow colour at 50% (dark slate `#18212f` in dark mode), and a 28px accent ring on a 64px disc instead of the
  160px white arc. The veil fades in after 0.15s but blocks clicks at once, and with reduced motion one turn takes 2s. Under
  `data-design-language=""` the veil is white too: it no longer follows `--fn-shadow`. An app that restyles `.uil-ring-css`
  or its ring should check its sizes. The default look is unchanged.
* **ReviewCard:** the classic look now has the design-language card: 24px corners and one soft shadow, the owner's reply in a
  tinted bubble, and Edit and Delete as 32px round icon buttons at the end of the reply's header row instead of labelled
  buttons. On phones the header stays in one row. The loading card has the same frame in every look.
* **SectionMissing:** every look now shows the grey empty block (icon disc, text, medium pill button) instead of the yellow
  box. `buttonType`, `buttonSize` and `buttonRounded` are deprecated and have no effect.
* **PermissionNotice:** every look now shows the quiet notice with a lock icon. It renders nothing while the host loads the
  user's rights, so it no longer flashes for a user who may act. For that the host must set `rightsLoading` on
  `VanguardEnvironmentProvider` while it fetches them: with `rights` empty and no `rightsLoading` the notice shows, also
  under `data-design-language`, where it used to wait for the rights.
* **PageSectionRecommended:** the classic look now has the design-language card: white, 24px corners, 32px padding (16px below
  1025px), and the pill "Recommended" above the title instead of the ribbon. Below 1025px the content is stacked and centred
  with a 96px picture. In every look a picture wider than its column shrinks into it (it hung out to the right), the padding
  counts into the card's width, and the button is as wide as its text on phones and wraps a label that does not fit. Controls
  inside the card no longer get the tinted fill of `card-ground`. `buttonRounded` and `noDefaultPadding` are deprecated
  and have no effect: a card you put around the block should have no padding of its own. `background="transparent"` still
  leaves the surface to your card; every other `background` now gives the white card. `ReputationUpsell` no longer has a
  frosted panel around the card. `AdsUpsell`, `ConnectGBPUpsell`, `ReputationUpsell` and `ListingsUpsell` follow it.
* **RecommendationBadge:** the ribbon and the `variant` prop are removed; use `tone`. The recommendation pill always says
  "Recommended": `title`, and `badgeText` of `PageSectionRecommended`, show only with the `attention` tone.
* **CampaignUpsellingTrigger:** every look now shows the recommendation card without the frosted glass around it. `layout` is
  deprecated and has no effect.
* **SurfaceCard, DashboardCard:** the classic look now has the soft card shadow, one layer instead of three. `SurfaceCard` also
  has 24px corners instead of 16px; `--surface-card-radius` and `--surface-card-shadow` still change both, the second now
  under `data-design-language=""` too. A `Text` or an `EditableCard` without padding of its own, directly in a `SurfaceCard`
  that is neither `padded` nor `unclipped`, gets 24px so the corners do not cut its text; padding you set wins. The title of
  a `DashboardCard` takes `--fn-fg`. Muted buttons inside these cards are the classic ones under `data-design-language=""`.
  The default look is unchanged, so it still cuts such text.
* **HoverableCard:** the classic look now has 20px padding on every side instead of 16px 24px, and its edit action is a round
  32px button with a grey tint, or a tinted pill when it has a label.
* **EditableCard:** in the classic look the edit button without a text is a round 32px button with a grey tint.
* **InfoIcon:** the classic look now has a 20px disc in a light grey tint without a border. `type` only picks the drawing:
  the disc is 20px and the icon 12px in every size. The default look is unchanged.
* **Accent parts:** `AccentCount`, `AccentEyebrow`, `AccentPill`, `AccentSoftBand`, `AdoIconTile`, `ChartPeakMarker`,
  `FreshDot` and `SparkleDisc` now show in the classic look too, and so do `useSparkleDiscButtonIcon` and
  `useChartPeakApexAnnotations`. A host that draws its own mark beside one of them in classic should remove it, or both show.
  `FormAiAssistant`, the best result of `PerformanceCard` and `AgentIncentiveBanner` with `ctaWithSparkleDisc` follow it.
  `everyLook` of `AccentPill` is deprecated and has no effect.
* **EntityListPage:** the classic look now has the grey empty block: a 64px disc, an 18 to 20px title and a 14px text. The error state
  is the same block with a red disc and a 40px "Try again" instead of the picture. The page background follows `PageSection`.
* **StatusInfo:** `statusRow` now works in the classic look too: a small state label, the texts left-aligned and the actions at
  the right, meant for a white card of the caller. It used to show the big badge there. Without `statusRow` nothing changes.
* **InsightsSummary, AccountInsightItem:** the classic look now has the small figures (label 12px, value 24 to 28px; for
  `AccountInsightItem` with `isSummaryFigure`). `InsightsSummary` has no padding of its own any more, so place it in a padded
  card, and it shows the block with "Try again" when you pass `error`. An amount wider than its column wraps, except in the
  default look.
* **Categories:** the text "Primary category" is 14px in the classic look.
* **SubtopicDetails:** the classic look now is the 448px drawer with the quotes and the recommendation of `subtopic`. Open it
  with `DrawerService.open`. `classicDetails` has no effect any more and is deprecated.
* **ReputationReviewBoosterSendInvitationModal:** the classic look now has the tone select at the right, the e-mail on a
  labelled preview card and Cancel at the left. On phones it fills the screen and shows the form or the preview. While
  `send.loading` is set, the button shows a spinner and takes no click, but is not `disabled`.
* **ShortenUrlModal:** 480px wide with left-aligned text in the classic look. `ctaPosition` has no effect any more and is
  deprecated.
* **BusinessLogoPicker:** the title is in sentence case in the classic look, with 24px below the last row.
* **ReputationTopicCard:** the classic look is left-aligned: an icon tile beside an 18 to 20px name, the gauge beside the summary, the
  examples in three columns. The card has no padding of its own and no blurred background picture any more.
* **ReputationAtGlanceReport:** in the cards layout, the title of the analysis is a dark, left-aligned heading 4 in the classic
  look. The panel layout is unchanged.
* **ReputationWidget, ReviewWidget:** the classic look shows the opacity as a value beside its label. In the cards layout the
  slider takes the whole row, and `ReviewWidget` stacks its settings cards beside the preview. Under the empty attribute the
  Save button is classic's 48px button again.
* **ReputationReviewSourcesList:** in the cards layout the classic look has cards as tall as their content, 16px apart.
* **AccountOverviewInsights:** in the cards layout, the performance report has no card of its own in the classic look, because
  its chart card brings one. A page that passes a chart without a card must wrap it in a `SurfaceCard`.
* **InsightsReportCard:** the classic look is one white card with an 18 to 20px title inside it. A report with `card={false}` has
  the same title. Vanguard's tables in the card take the quiet data-table look.
* **EngagementPostsList:** under the empty attribute the refresh is classic's centred link above the list again;
  `headerRefreshAction` is passed only in the default look.
* **CustomerListTable:** the classic look has small grey column titles, 1px lines, a rounded selected row and no frame of its own.
  On phones, name and date move under the e-mail, and a long e-mail ends in an ellipsis. `status.designLanguage`
  sets the badge in every look. `status.classic`,
  `status.hideClassicIcon` and `showEndOfListMessage` no longer have an effect and are deprecated.
* **BudgetUsageSlider:** the classic look shows the amount dark and 26 to 32px, and the marks below the track.
* **PerformanceCard:** with `designLanguageLook`, the tile of a broken link has the same grey tint in classic.
* **PhoneNumbers:** classic shows a small label with each number, as the design language did. In classic and with the
  empty attribute a long label wraps before the number does.
* **ServiceAreas:** classic shows `designLanguageSubtitle` above the areas. `subtitle` has no effect any more, is optional
  and deprecated.
* **BusinessDirectoriesCard:** classic takes the soft shadow. In the `cards` layout "View listing" is a text button in the
  accent colour and the line above the open details is gone. In dark mode the button is light blue, also with the empty
  attribute, where it was dark blue on dark.
* **BusinessDirectoriesList:** classic takes the filter chips with a round count, the small upper-case group titles and, with
  `phoneLayout`, the filter track and the lines between the rows. Two parts of the design language are gone, also with the
  empty attribute: the blue ring on a row (keyboard focus shows a grey tint and an underlined name) and the line below the
  last row. In dark mode a selected filter is a dark blue tint with light text, instead of white.
* **CompetitorsMap:** classic takes the white list card with 16px corners and the flat, light highlight of the own row,
  without the wave edge. With `cardRows` a clicked row has that highlight too. On phones the list is as high as its rows and
  the own row says "You" instead of showing its picture. In dark mode the highlight is a dark blue tint, also with the empty
  attribute, where the text on it was unreadable.
* **VerificationPinInput:** classic has no grey box around the digits, and a wrong PIN turns the outline of the field red.
* **TabCount:** it can be used in every look.
* **ReputationTopicCard, PerformanceCard:** in dark mode "Show more" and the links are light blue instead of dark blue, in
  classic and with the empty attribute.
* **AiVisibilityOverallCard:** classic shows the design language's card: the theme's dark agent surface, the large score with
  its level on the right, and one action, "Start analysis" instead of "Run audit". The dots chart is gone. The time of the
  last audit comes from `lastAnalysis` and the next one from `auditState.nextAnalysis`: pass both, or the card shows neither.
  `classicBackground`, `lastAuditedAt` and `auditState.nextAvailableAt` have no effect any more and are deprecated. In
  classic and with the empty attribute very long words wrap, and counts too long for half a row go below each other.
* **AiVisibilityPending:** classic has the grey placeholder and flat grey toggles, also in dark mode.
* **AiVisibilitySearchesAndAnswers:** classic shows the selected category light blue with semi-bold text. In dark mode it is
  a dark blue tint with light text, also with the empty attribute, where the text was unreadable.
* **OnlineVisibilityReportRankings:** in the `tabs` layout classic takes the grey track and the light blue selected tab. In
  classic and with the empty attribute the selected tab is a dark blue tint in dark mode, and on phones a long tab label
  wraps and the bar grows with it, instead of cutting it off.
* **AiVisibilityCategoriesCard:** classic takes the soft shadow and the grey recommendation button with a blue icon. In
  classic and with the empty attribute that button goes below the score when it does not fit beside it.
* **CompetitionChart:** classic shows flat marker cards with name, score and stars on thin lines, without picture,
  arrow or diamond; the own business has a light blue card, and the curve is orange in the middle. The stars of the
  cards and the scale stay red, yellow and green, now with the empty attribute too. `businessLogo` has no effect and is deprecated. In classic
  and with the empty attribute the own card is a dark blue tint in dark mode, and on phones a long name ends in "…".
* **ConnectionChip, CapabilityChip:** classic shows fully round chips, 22px high, in the darker accent colour. In classic
  and with the empty attribute their text is bold, and the accent chip is readable in dark mode. `isStrong` has no
  effect and is deprecated.
* **CompetitorBusinessPicture:** classic shows the category on a light see-through pill with dark text.
* **EngagementBoxCard:** classic shows the icon in a light blue rounded tile, and a click anywhere on the card opens its
  list (with `linkText` and `onLinkClick`). `iconFillColor` has no effect and is deprecated.
* **AdPreview:** classic marks the text in focus with a softer yellow with rounded corners.
* **TopTasks:** the classic look now has the design-language cards: "Recommends" in a yellow pill, the yellow accent button on
  the recommended card, a primary button and a "Not now" text button on the white ones, all 40px tall. Outside the default
  look "Not now" is readable in dark mode and a long source goes below the pill. The default look is unchanged.
* **AgentIncentiveBanner:** in the classic look the button is see-through white with a white label instead of teal.
* **SelectionPill:** the classic look now has the soft shadow. Under `data-design-language=""` muted buttons inside the pill are
  the classic ones. Outside the default look the clear button is readable in dark mode, and on phones buttons that do not fit
  side by side go to a second line. The default look is unchanged.
* **ListingServiceConnectionDetails, ListingServiceTitle:** with `insideSurfaceCard` the classic look now has the compact
  platform card: the logo stays beside the name, "Connect" is 40px and "Disconnect" 32px tall (48px on phones), and page
  links are 14px and bold. Outside the default look the links and the published account name are readable in dark mode,
  a long account name wraps instead of being cut off, and a long link takes at most half of the row. The default look and
  the layout without `insideSurfaceCard` are otherwise unchanged.
* **PublishingBoardPublishingModal:** the classic look now shows the standard `LoadingModal`: at most 650px wide, no header,
  the title below the picture. `title` and `message` go through `Text` like in the other looks: a translation key is
  translated and simple markup is rendered (both were shown literally). `loadingLabel` no longer has an effect and is
  deprecated.
* **BusinessLogoSquareEditor:** the classic look now has the dialog title in sentence case, 24px below the last row, and the
  notice as a borderless strip over the full width in the normal text colour. The hint over the crop reads `--fn-bg-dark`
  instead of `--fn-bg-dark-rgb` in every look. The default look is unchanged.
* **PlacePermissionSelect:** the classic look now takes the corners of the host theme's buttons (it was 16px), a darker green
  check and the design-language focus ring. The default look is unchanged.
* **ChartLegendLine, EditOpeningTimes:** they look the same in every look. Without a host theme, `EditOpeningTimes` now has
  its line, accent and text colours in classic too. The default look is unchanged.
* **FormAiAssistant:** the classic look now has white see-through buttons on the grey panel, soft shadows on the fields and a
  visible keyboard focus ring; the input and "Cancel" take the corners of the host theme's buttons. Without a host theme the
  panel is dark in dark mode in every look. The default look is otherwise unchanged.
* **InsightsPhoneRows, GaPitchCard:** the classic look now has the lines between the phone rows, the grey rounded "Show more"
  button with a focus ring, and the light blue tile behind the pitch icon. The default look is unchanged.
* **BusinessConnectAccountsBoard:** the cards pad 16px on phones in the classic look too (it was 24px).
* **AgentShaderBackground:** `useAdoModeShaderParams` returns the cloud in the theme's `--cloud-*` colours in every look, and
  reads them again when the page switches between light and dark. A theme without these colours keeps `P_ADO_MODE`.
* **Focus ring colour:** in the classic look tags, file upload, gallery items, table links and card actions use the theme's
  `--p500` for the keyboard focus ring instead of a fixed blue. `--button-muted-focus-outline-color` still comes first.
* **PageSection (common):** a section on the default ground (`functionalBg`) is see-through in the classic look too, so the
  page's own background shows. Give the page a background, or pass another `background`. `FlatPage`, `ListPage` and
  `EntityListPage` follow it. The default look is unchanged.
* **FlatPage:** the classic look now has the 28px bold page title and shows the back button when you pass `backLink`. If
  your page draws its own back button in classic, remove it, or turn the behaviour knob `flatPage.backLink` off. Outside
  the default look a long word in the title wraps on phones and the button is readable in dark mode.
* **ListPage:** the classic look now shows the error block with "Try again" when `listState.itemsRequestError` is set (the
  loader kept turning), the no-match block with "Reset filters" when `noMatchTitle` is set, and the grey empty block in a
  white card instead of the UFO picture; `emptySvgIcon` still shows your own picture. Below 768px the filter button reads
  "Filter" and shares one row with the date range, and `slots.quickFilter` shows above it. `compactFilterButton` works in
  every look. Its cards follow `SurfaceCard`. The default look is unchanged.
* **SplitDialog:** `SplitDialogFrame` and its parts look the same in the classic look, so a flow can render them in every
  look. Muted buttons inside are the classic ones outside the default look. A `HoverableCard` in the left pane of a
  `ModalSplitView` is the compact grey tile in the classic look too, also without the frame. Outside the default look the
  selected segment is readable in dark mode. The default look is unchanged.
* **DrawerLayout:** outside the default look its buttons are the classic muted ones; the close button is a round 32px one.
  It used to have a fill of its own. The default look is unchanged.
* **ToggleChip:** the classic look now draws the chip itself: a grey pill, 32px high, light blue when pressed. It was an
  unstyled button. Use `className` for layout only. `pressedClassName` is deprecated. Outside the default look a pressed
  chip is readable in dark mode. The default look is unchanged.
* **ReputationYouVsCompetitors:** `data-design-language=""` no longer restyles the rank badge. It is the classic one: a grey
  disc with a ribbon, gold for the first place. The card around it follows `DashboardCard`: in classic it has the soft
  shadow and the normal title colour. The default look is unchanged.
* **Modal:** `.rc-modal` is `border-box` in every look. Hosts without a global `box-sizing` rule get centred dialogs (they
  sat 16px to the right and up to 100px low) and can scroll to the end of a tall one. Remove any offset you added for that.
* **styles:** the default entry no longer exports `VanguardStyle`. Move any utility declarations you use into your own styles. The WordPress entry retains a deprecated `VanguardStyle` with the 27 classes used by WordPress.
* **exports:** the `./dist/*` wildcard export is removed (G5). The resolvable paths are now the root, the named subpaths
(`@rankingcoach/vanguard/<Dir>`, `/common/<Name>`, `/helpers`, `/hooks`, `/config`, `/_internal`), the shipped CSS
modules, `./style.css` and `./package.json`. Deep imports of built chunks or declarations
(`@rankingcoach/vanguard/dist/index-Button.js`, `…/dist/types/core/…`) no longer resolve. Run
`vanguard-codemod subpath-imports <dir> --write`: it moves deep declaration imports to their subpath by source path and
name, and reports every deep specifier it cannot move (chunk imports, dynamic imports, ambient `declare module`).
AIAssistantPanel and AutocompleteWithAnchor were reachable only through `./dist/*`.
* **Breaking props:** AppBar, Toolbar and MenuItem drop the previously ignored `component` prop from their public types. Remove explicit `component` attributes from these callers: `vanguard-codemod controlled-props` deletes a literal value
(`component="div"`) on an element without a spread and reports any other value.
* Removed unused design-language tokens `--dl-data-alt-strong` and `--dl-tint-press`. `vanguard-codemod mui-class-selectors` lists every read of
  them (`removed-token`).
* **Agent theme variables:** Vanguard reads the agent theme variables under the names rc-webapp's theme now declares
  (`--agent-*`, renamed there from `--ado-*`). Whole-name renames: `--ado-<name>` → `--agent-<name>`, except
  `--ado-highlight` → `--agent-accent`, `--ado-highlight-on` → `--agent-accent-text`, `--ado-highlight-soft` →
  `--agent-accent-light`, `--ado-highlight-strong` → `--agent-accent-dark` and `--ado-accent-on-dark` →
  `--agent-base-accent-on-dark` (each with its `-rgb` twin). A host theme that still declares only `--ado-*` loses those
  colours and gets the fallbacks. The runtime values the app sets, `--ado-chat-background`, `--ado-shader-fade-bg-rgb`
  and `--ado-page-composer-lift`, keep their names.
* **Pre-release config:** 64 knob IDs and their CSS custom-property names were renamed before 5.0.0-rc.1. Use the
  [knob ID migration table](codemods/knob-id-migration.md) to update unpublished 5.0 overrides.

### Security

* **Text:** every markup sink of Text now runs one allow-list cleaner: the translated path (default), `translate={false}`,
  the see-more variants and `animateWords`. Before, the translated path rendered any tag. The `translate={false}`
  allow-list never ran, because it was gated on an `instanceof` check that is false for the parser's nodes, and the
  built Text chunk failed to server-render markup. The same htmlparser2 parse runs on the server and in the browser.
  * Kept tags: `a abbr b blockquote br code del div em h1–h6 hr i img ins li mark ol p pre s small span strong sub sup
    u ul`.
  * Kept attributes:
    * `class`, `id`, `title`, `dir`, `lang` and `data-testid` on any kept tag. No other `data-*` attribute is kept.
    * `style` on `b strong i em u s span mark small code sub sup`. Only these text-formatting properties are kept:
      `color`, `background-color`, `font-weight`, `font-style`, `font-size`, `text-decoration` (and `-line`,
      `-color`, `-style`), `text-align`, `white-space`, `vertical-align`, `letter-spacing`, `line-height`,
      `word-break`, `overflow-wrap`. A value is dropped if it contains `url(`, `image-set(`, `image(`, `cross-fade(`,
      `element(`, `expression(`, `@import`, `javascript:`, `behavior` or a backslash. `var(--x)` and `var(--x, …)` with
      a safe fallback are kept. CSS comments separate tokens, as in CSS, so `color:red; /* note */ font-weight:bold`
      keeps both properties and a comment cannot join a property name or a function name.
    * On `a`: `href` (http, https, mailto, tel or relative), `target` (`_blank`/`_self`; `_blank` always gets
      `rel="noopener noreferrer"`), `rel` and `name`. Links that Text builds from `links` placeholders (`<link>`,
      `<linkN>` or any other key) follow the same policy.
    * `img` keeps only `src` (http, https or relative), `alt`, `title`, `width`, `height`, `class` and `data-testid`.
  * Removed with their content: `script style iframe object embed noscript template frame frameset base meta svg math
    video audio source picture`, and an HTML `<link>` with `rel` or `href`.
  * Any other tag is removed and its text kept. This covers table tags (a browser's parse restructures tables before
    hydration, and no Text caller uses them), a link nested in a link, a heading nested in a heading (or in a heading
    or display Text), and a `<link>`/`<linkN>` placeholder without a `links` entry. Tag names match in any case. Void
    elements (`br`, `hr`, `img`) never take the text after them. Removed block tags (table cells and rows, sections,
    definition lists, nested headings) keep a single space between their text and the text around them; removed
    inline tags join their text.
  * Each string is parsed once: escaped text such as `&lt;b&gt;` renders as literal text on every path. Before, a
    translated string without elements was decoded twice (also in 4.x).
  * `highlightWords`, `allowNewLines`, `maxChar` truncation and `animateWords` work on the displayed text, after
    entities are decoded. A highlight cannot split an entity or match inside a tag, `&#10;` breaks the line, and a
    truncation never cuts an entity or a tag. As before, a translated string with elements renders without these
    transforms. Plain strings render as in 4.0. Differences from 4.0, all intended:
    * Animated rich text keeps its formatting, still one wrapper per word with the same stagger. A word inside `b`,
      `i`, `span` and other inline formatting keeps it; a link or an element with an `id` stays whole. `A <b>bold
      phrase</b> comes next`: 4.0 bolded only "bold"; 5.0 bolds "bold" and "phrase".
    * A highlight no longer nests duplicates or matches its own generated attributes. `highlightWords={['red',
      'color']}` with `highlightMode="text"` on `red blue`: 4.0 showed `<span>color</span>:#f00">red blue`; 5.0
      shows `red` in red. In animated text, 4.0 showed a stray `style="…">` fragment.
    * A case-insensitive highlight marks every occurrence once. `foo` on `Foo foo Foo`: 4.0 marked the first twice
      and missed the last; 5.0 marks all three.
    * Boolean `seeMore` counts displayed characters: strings with markup or entities cut later than in 4.0. Plain
      strings keep the same cut, ellipsis and See More decision. `maxChar={30}` on `Testing qa is <b>ranked #27</b>
      for Tracy…`: 4.0 cut inside `</b>` and lost the ellipsis; 5.0 shows `Testing qa is ranked #27 for T...`. When
      the displayed text fits, no expander: `Prix&nbsp;: 10&nbsp;€` with `maxChar={11}`.
    * The collapsed text of a `seeMore` object renders its markup. 4.0 showed the literal source
      (`Testing <b>ranked #27</b>...`).
    * Escaped markup stays literal on the translated path: a translation `&lt;b&gt;x&lt;/b&gt;` shows `<b>x</b>` as
      text; 4.0 rendered bold.
    * Placeholder links with `target: '_blank'` gain `rel="noopener noreferrer"`.
    * A cut never leaves half of a surrogate pair: `A😀B` with `maxChar={2}` renders `A...`, not `A\ud83d...`.
    * The `maxLines` overflow marker keeps the 4.0 measure on each path, longer than 100: with `translate={false}`
      the string as passed, markup and entities included; translated, the decoded text (`&#65;` × 21 measures 21,
      no marker). 4.0 measured after inserting highlight spans; 5.0 does not count them.
  * Rendering a 2,000-character Text with five highlights takes 0.40× the 4.0 time (R1, server render).
  * Event handlers, other `data-*`, `srcset`, `formaction` and unsafe URLs are dropped.
  * Development builds warn once per removed tag name: `[vanguard] removed <tag> from rendered text`. Production builds
    are silent.

### Added

* ActionBar `--vgk-action-bar-z-index` (knob `actionBar.zIndex`, default 9) sets the bar's layer in every look, for hosts
  with fixed layers of their own at the bottom edge.
* Icon `circleBorder={false}` draws the circle of `hasCircle` as a plain disc, without its line and inner padding.
* DataTable `appearance` can opt into a bordered frame in the default look.
* DataTable `toolbar` renders caller-controlled tools above the scroll viewport in the default look.
* DataTable `pagination` renders caller-controlled paging or selection summary below the scroll viewport in the default look.
* Table and DataTable `caption` add a native caption below the table in the default look.
* Table `emptyState` supplies the content of the default-look empty row. Pass `null` to omit the row.
* Table `rowSelection` adds default-look checkboxes and a filtered selection count. Set `getRowId` to a unique, stable
  string key, and optionally `canSelectRow` to exclude a row. The header toggles eligible rows on the current page.
  Supply `selectedIds` for controlled selection or `defaultSelectedIds` for a local initial value.
  `onSelectedIdsChange(next, details)` reports a row or page request with its native event and input source and supports
  `details.cancel()`. Selection persists across filters and page changes. For server paging, the count describes the
  eligible rows supplied to Table. With DataTable, compose checkbox cells and set `DataTableRow.selected` from caller state.
* `DataTableSelectionCount` announces `selectedCount` out of `rowCount` in the pagination region.
* `DataTableRowsPerPage` renders a controlled `pageSize` using `pageSizeOptions`. Its `onPageSizeChange` forwards
  the Select change details, and `disabled` locks the control. The caller owns page reset and row slicing.
* `TablePageSummary` announces the one-based `currentPage` out of `pageCount` and omits the message at zero pages.
* `TableToolbar` is available for composed DataTable controls. Search and column visibility stay caller-controlled
  through the toolbar props. Pass `onDownload` to show the optional CSV action.
* The WordPress entry (`@rankingcoach/vanguard/wordpress`) exports `TablePageSummary`, `DataTableSelectionCount`,
  `DataTableRowsPerPage` and `TableToolbar` with their prop types, and `Tooltip` with its part prop types (D21:
  WordPress adapts to 5.0). The WordPress 4.0 export-parity baseline stays unchanged; the reviewed statements are listed
  with their reason in `scripts/wordpress-5.0-additions.json`.
* Autocomplete exposes the existing `getOptionDisabled` callback in its public props type.
* EditSocialMediaLinksForm `fieldNames`: each URL Input binds to the host `<Form>` config key through the Form context
  (`field`), so it validates, reports changes and reports its removal to that Form from inside the view. A network with
  a field name ignores its `fieldBindings` entry and does not call `onUrlChange`, so each change is written once.
* EditCategories and EditServiceAreasForm `onSearchCancel`: called when the search field drops an uncommitted query on
  blur, so the host can cancel a pending lookup.
* Tab `translateLabel` (also on a `Tabs` tab): `false` renders a host-translated string label as given, through the same
  `Text` and with the same paint as a translated one.
* Header, PageSection and FlatPageSection `translateTitle`: `false` prints a host-translated title as given, through the
  same `Text`.
* ListPage `headerRefreshAction.translate`: `false` uses a host-translated `label` as given for the tooltip and the
  accessible name. The label is trusted markup either way: the tooltip renders its tags and the accessible name is its
  text content (no literal tags).

### Fixed (behaviour change)

* Modal close buttons use the translated accessible name “Close” in every look. When a Modal supplies a built-in close,
  its header omits the duplicate button. Set `showCloseButton={false}` to keep a custom header close.
* A checked CheckBox with `intermediate` now exposes the native mixed state in every look.
* List disclosures, ActionCard actions, Gallery selection and actions, document upload placeholders, and TagList remove
  controls are reachable with Tab and activate with Enter or Space in all looks.
* A selected Select option displays its hover or keyboard focus tint while active in all looks.

### Fixed

* Text with markup server-renders from the built package. The bundled parser needed `document.implementation.createHTMLDocument`, so `renderToString` of the package's Text threw (found while verifying the D22 security fix).
* **Fixed (behaviour change):** Disabled StarRating blocks selection and hover previews in every look.
* **Fixed (behaviour change):** Disabled Link is excluded from tab order, exposes its disabled state, and cannot navigate or invoke its action.
* **Fixed (behaviour change):** Disabled Accordion preserves its expansion state on pointer and keyboard activation.
* **Fixed (behaviour change):** Input forwards `readonly` to the native control, preserving focus and form submission.
* **Fixed (behaviour change):** IconButton activates once per Enter or Space press using the same click action as pointer input.

* ModalHeader renders no title element without a `title`. The empty one added the header's 12px gap above a title passed
  as `children`. The knob `modal.emptyTitleDisplay` (`--vgk-modal-empty-title-display`) is removed; it had no effect.
* Slider `type="primary"` keeps its handles above the coloured track in every look. A handle that was moved went under the
  track, and a held one under the other handle of the range.
* InfoBox omits the briefly focusable dismiss button when dismissal is not requested.
* EditCategories and EditServiceAreasForm clear an uncommitted search query on blur, as 4.0 did, without starting a new
  search.
* PublishingBoardPublishingModal keeps the look it opened with; a look switch while it is open no longer swaps the panel.
* ReputationReviewBoosterSendInvitationModal reads `--fn-bg-var` and `--fn-bg-surface` bare in classic and design language,
  as 4.0 did (transparent without a host theme); the fallback surfaces apply in the default look only.
* OnlineVisibilityReportRankings tabs layout renders the host-translated platform label once (`translateLabel={false}`),
  with the ink and weight of Tab's string label in every look. The table name keeps the same string.
* ReputationReviewSourcesList cards layout prints a group `title` once, as the panel layout does; FlatPageSection no
  longer translates it a second time.
* ReputationReviewSourcesList group `title` is trusted markup in both layouts, as in 4.x (a translation's tags render
  instead of printing as text), like ReputationAtGlanceReport `title` and EngagementPostsList `refresh.label`.
* EngagementPostsList design-language header refresh shows and announces `refresh.label` once, as the classic button
  does; ListPageRefreshButton no longer translates it a second time.
* ReputationAtGlanceReport panel layout prints `title` once, as the cards layout does; the section header no longer
  translates it a second time.

### Exports

* **Closed export map:** `package.json` `exports` lists every supported path explicitly, with no wildcard (see the breaking
change above). A gate keeps the map closed by shape: every key must be the root, a named subpath, a shipped stylesheet,
`./style.css` or `./package.json`, and must point at its own forwarder or stylesheet. No key may name `dist`, `types` or
a chunk.
* **Component subpaths:** `@rankingcoach/vanguard/<Dir>` per exported component directory, and `/helpers`, `/hooks`,
`/config` and `/_internal`. Each forwarder re-exports the same chunk as the root barrel, so a subpath import and a root
import share one module instance.
* **Common subpaths:** `@rankingcoach/vanguard/common/<Name>` for every `src/common` folder. A folder with an `index.ts`
publishes that barrel. Otherwise the subpath publishes the component file plus the side modules consumers import next to
it, for example:
  * `common/AIBudgetEnd`: `aiBudgetExceededMessage`;
  * `common/QrCodeSvg`: `buildQrCodeModuleRows`;
  * `common/EntityListPage`: `EntityListError`, `Pager`, `useDebouncedValue`, `useInfiniteAccumulator`,
    `useInfiniteScrollSentinel`, the OData filter helpers, `EntityListLayout`, `PaginationConfig`;
  * `common/FlatPage`: `FlatPageSection`, `FlatPageBackLink`;
  * `common/StatisticsBoard`: `StatisticsBoardItem`;
  * `common/CompetitionChart`: `CompetitionChartScale`, `CompetitionChartAnnotationList`.

  Generic hooks stay on their owning folder's subpath (`useReducedMotion` on `common/AgentFace`); they add no root names.
In the WebReputationVsCompetitors barrel the loading view is `WebReputationVsCompetitorsLoading`.
* **Stylesheets:** CSS modules that consumers import ship compiled:
  * `common/LiteralModalHeader/LiteralModalHeader.module.scss`;
  * the two ListingsUpsell `.module.scss` files.

  Two mixin partials ship for Sass `@import`: `common/SurfaceCard/surface-card.scss` (`surface-card`) and
`common/FileDrop/file-drop-target.scss` (`ado-input-file-drop-target-ring`, `ado-input-file-drag-over-ring`). Write the
`.scss` extension, because the export key is exact. Vanguard's own spacings and design-language partials sit behind a
namespaced `@use`, so the importing file gains only the mixins.
* **Not exported in 5.0:** AIAssistantPanel and AutocompleteWithAnchor, which were reachable only through `./dist/*`.

### Migration CLI

* Search host sources, templates, and CMS settings case-insensitively for `data-design-language` and `designLanguage` dataset writes carrying the old `shadcn` value. Change them by hand.
* The package ships `vanguard-codemod` for subpath imports, controlled props, and legacy MUI class selectors. The subpath command also migrates supported partial Vitest mocks and lazy imports and reports sites that need manual review. It splits a full or partial `vi.mock` / `vi.doMock` of the root with static keys across the subpaths of those keys (`vi.doMock` in place). Every root mock it leaves is listed first, under "mocks that no longer intercept anything" (`inertMocks` in `--json`).
* Pass `--format <executable>` and repeat `--format-arg=<arg>` to format changed files after `--write`.
* Each skipped or flagged site names the migration guide section that covers it
  (`→ migration-guide-4-to-5.md#package-entry-points-and-removed-types`; in the `--json` report, `anchor`).
* `subpath-imports` names what it cannot move: deep imports of AIAssistantPanel and AutocompleteWithAnchor
  (`not-exported-in-5`), `SelectOnChange` (`removed-type`, with its replacement), and a tsconfig `paths` alias under the
  package name (`ts-paths-alias`; it reads the tsconfig files beside the nearest config and inside the target).
* `controlled-props` lists 5.0 contracts it cannot settle: Slider `onChangeCommitted` unless the slider is provably
  scalar (`slider-commit-payload`), EditSocialMediaLinksForm `fieldNames` beside `fieldBindings` or `onUrlChange`
  (`field-names-take-over`), and EditCategories or EditServiceAreasForm `onSearchChange` without `onSearchCancel`
  (`search-cancel-not-wired`).
* Both commands resolve names by scope, not spelling: `controlled-props` changes a JSX element only when its tag is
  the Vanguard import (a parameter or local of the same name is listed as `shadowed-vanguard-component`), and
  `subpath-imports` treats `vi.*` / `jest.*` as Vitest or Jest only when the name is the import or the global.

## [4.0.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.0...v4.0.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* **ui-sdk:** Vanguard no longer ships MUI or emotion, and no longer imports Redux. react-redux and
@reduxjs/toolkit are no longer peer dependencies.
* **form:** the form dispatch travels with the form config. A setter's action goes to the
`dispatch` on the formconfig element (or `useFormConfig({ dispatch })`, ModalStepper `dispatch`),
else to the store given to VanguardThemeProvider `store` / VanguardStoreProvider; without either it
is dropped with one development warning. Consumer patch required (rc-webapp: dispatch on every form
config element, `state` + `dispatch` for Vanguard's useFormConfig, `dispatch` on ModalStepper).
* **form-control:** the exported FormControl component is removed.

### Features

* **store:** VanguardStoreProvider, useVanguardStore and structural store types (VanguardStore,
VanguardDispatch, VanguardAction, VanguardActionCreator, VanguardSliceActions, VanguardPayloadAction).
* **form:** useFormConfig takes the consumer's `state` and `dispatch`.

### Bug Fixes

* **types:** exported prop types accept every shape the published 3.0.0 accepted (StyledSVG `src` and
numeric `fillOpacity`, data-* without index signatures, SxProps shapes, ToggleButton form attributes,
ToggleButtonGroup `ref`).
* **dev-warnings:** development warnings reach consumers and are removed from consumer production
builds.
* **menu:** the menu paper re-positions when it grows while open.

### [3.0.5](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.4...v3.0.5) (2026-12-13)

### [3.0.4](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.3...v3.0.4) (2026-12-13)

### [3.0.3](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.2...v3.0.3) (2026-12-11)


### Bug Fixes

* **modal-stepper:** dispatch setStep only on real step changes (VAN-92) ([0d17136](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0d1713632dcc05985d972f599c651df8570e6e58)), closes [#VAN-92](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-92)
* **modal-stepper:** sync slice step once per visible step (VAN-92) ([0679d1c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0679d1c84ea71e06bd753ab0b5cb657fc3a5c9a3)), closes [#VAN-92](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-92)

### [3.0.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.1...v3.0.2) (2026-12-04)

### [3.0.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v3.0.0...v3.0.1) (2026-12-04)

## [3.0.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.11.0...v3.0.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* **vanguard:** drop the backend API layer, opt-in Table toolbar
* **mui:** DatePicker uses the accessible sections DOM with documented
editor/typing and payload changes. Vanguard MenuItem requires Vanguard Menu
or its menu-building components; an external MUI Menu/MenuList is unsupported.
Legacy v5 quirks change: keyboard activation delivers bubbling click events,
Slider uses pointer events, plain Backdrop no longer supplies aria-hidden,
disabled items ignore activation, Menu uses roving tabindex, and Autocomplete
right-click no longer opens the list. Legacy public props remain deprecated
compatibility shims. Emotion peers are 11.14.0/11.14.1. Supported minimums
are Chrome 117, Edge 121, Firefox 121 and Safari/iOS Safari 17.0.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

### Features

* **ai-assistant:** consumer-configured requests, deprecate built-in ones (VAN-64) ([d1c3abb](https://github.com/rankingCoach/rc-webapp-vanguard/commit/d1c3abb8be7fff2f1199648edef03516df682e6c))
* **button:** add neutral text colour to the default button ([bdf5e57](https://github.com/rankingCoach/rc-webapp-vanguard/commit/bdf5e57c9c8c5cdc30274f089f312352032b7e64))
* **icon:** add bookmark, bookmark-active and folder icons ([9e68c62](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9e68c623e159a3c3633e6f3d8451fc2dfa0436d6))
* **input:** add compact small size for input and select ([64a963b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/64a963b206cb30237602dc7ee20091d475b61ac4))
* **modal:** immersive backdrop variant ([8b7b3c5](https://github.com/rankingCoach/rc-webapp-vanguard/commit/8b7b3c55db6de4d825d537e464a07f4c9963b684))
* **mui:** upgrade to MUI core 9.5 and x-date-pickers 9.17 ([36efe27](https://github.com/rankingCoach/rc-webapp-vanguard/commit/36efe27a085aa0be9119e5e1c9ebe6569e8976e0))
* **status-badge:** add glass variant ([08846f6](https://github.com/rankingCoach/rc-webapp-vanguard/commit/08846f6a4c1d2f81708ee1a8caec789197e76722))
* **tag-list:** add chip-filled variant ([3da74bf](https://github.com/rankingCoach/rc-webapp-vanguard/commit/3da74bf252b3dc2138442bf604a643a7eff2beac))
* **toggle-button-group:** add rounded and large options to the segmented variant ([22eb79a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/22eb79a1391e675b0e237795c1d1a238b0e2a8f2))
* **toggle-button-group:** add segmented variant ([42fe905](https://github.com/rankingCoach/rc-webapp-vanguard/commit/42fe9050335245260674686700033a5dad0766d2))
* **vanguard:** components the webapp needs to drop MUI, package fixes ([04fca13](https://github.com/rankingCoach/rc-webapp-vanguard/commit/04fca13f3da4b8dc9598f0e409e751340ae4c208))


### Bug Fixes

* **ai-assistant:** clean loading state for AI writing ([b300a5b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b300a5b82beccf3aa1e3f73f44b0773a7773de61))
* **date-picker:** restore Vanguard input look on the MUI 9 field ([1aadbdc](https://github.com/rankingCoach/rc-webapp-vanguard/commit/1aadbdc777f7b067f8fb40d08c6cf162a4ac5d42))
* **date-range-picker:** keep the calendar inside the viewport ([8276561](https://github.com/rankingCoach/rc-webapp-vanguard/commit/8276561e2bf27fcfd589ed93ea8ae4e238f78152))
* **modal:** immersive backdrop drops the window dim ([4edcb1a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4edcb1ae2484ca3eef6e2e235f015d290fb0776e))
* **modal:** immersive pool fades without a ring ([9d3b75b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9d3b75b6ebde5e643747acdcd397d174e0bebb1c))
* **storybook:** isolate builds and opt in to coverage ([83d1c63](https://github.com/rankingCoach/rc-webapp-vanguard/commit/83d1c637f6b3a8b9dbb4556d737cdd2717d3e75d))


### Refactoring

* **vanguard:** drop the backend API layer, opt-in Table toolbar ([80ebfa3](https://github.com/rankingCoach/rc-webapp-vanguard/commit/80ebfa3dbaaf907d9408dd7e6bb514170e0fcb19))

## [2.11.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.10.0...v2.11.0) (2026-11-19)


### Features

* **gallery:** expose the picked file and let the app skip compression (VAN-91) ([2a325b9](https://github.com/rankingCoach/rc-webapp-vanguard/commit/2a325b906efd943ea641493b3700311cb8fe6e4d))

## [2.10.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.9.2...v2.10.0) (2026-11-13)


### Features

* **overlay-stacking:** export OverlayStackingService from the package root (VAN-90) ([4615288](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4615288e63ff8b5506ba4afbe8ab4f531544304a))
* **overlay-stacking:** export the ledger from the WordPress entry too (VAN-90) ([28526e4](https://github.com/rankingCoach/rc-webapp-vanguard/commit/28526e4fe897cda67a14f70f759106acead0b9eb))

### [2.9.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.9.1...v2.9.2) (2026-11-10)

### [2.9.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.9.0...v2.9.1) (2026-11-03)

## [2.9.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.8.0...v2.9.0) (2026-11-03)


### Features

* add resize mode to modal split view ([8a45e94](https://github.com/rankingCoach/rc-webapp-vanguard/commit/8a45e945e992f97953b1c648809d263775d1f492))
* bump ts version to 7 and replace eslint with biome ([69f6f7b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/69f6f7bc05365912ad5b94ce9f89ccc66fe75a7d))


### Bug Fixes

*  correct boundary type contracts that forced as-any casts in webapp ([6e76489](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6e76489587201d2544aa70a3ea724405bed9a024))
* button story type error and biome version bump ([39c4bff](https://github.com/rankingCoach/rc-webapp-vanguard/commit/39c4bff01298964e88ea8124191d782270c3b2d6))
* **input:** block invalid characters in number inputs ([2bf3b9a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/2bf3b9a49665ca68245b5705161b5da339600eac)), closes [#VAN-66](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-66)
* **input:** decide number sign/e guard on beforeinput (VAN-66) ([a4cf5f6](https://github.com/rankingCoach/rc-webapp-vanguard/commit/a4cf5f6a4e133301d79d66e75b7f2a13d85ff135))
* **modal-split-view:** track split edge mid-drag, add aria-controls, export types ([ca8188d](https://github.com/rankingCoach/rc-webapp-vanguard/commit/ca8188d0108fcb7de94c4c3b3482aa3961808323))
* scope MUI menu styles to the component ([bb6f0c1](https://github.com/rankingCoach/rc-webapp-vanguard/commit/bb6f0c1e14aae0cc95820e6267ecbaf4a712c586))
* tests not working and fix errors ([0479cb5](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0479cb540a21217f8c75325ce482beb2936153de))

## [2.8.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.7.0...v2.8.0) (2026-10-27)


### Features

* **infobox:** warn triangle, muted actions, first-line alignment (VAN-84) ([3de1ff3](https://github.com/rankingCoach/rc-webapp-vanguard/commit/3de1ff3051247a8d11e05c70a601e8f33d8b3936)), closes [#VAN-84](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-84)
* **OverlayStacking:** add PopoverModal stacking stories ([02c6675](https://github.com/rankingCoach/rc-webapp-vanguard/commit/02c66754cd3867171bad2bb1b5a68be5475583e4))


### Bug Fixes

* **GoogleMapsAdvancedMarker:** update click handling with `gmp-click` and adjust tests ([e0ede69](https://github.com/rankingCoach/rc-webapp-vanguard/commit/e0ede69a7ec94bcd771c4a2b2d88d5a1d8cb128f)), closes [#BUF-3899](https://github.com/rankingCoach/rc-webapp-vanguard/issues/BUF-3899)
* **infobox:** use default medium size for action buttons (VAN-84) ([8ab32c7](https://github.com/rankingCoach/rc-webapp-vanguard/commit/8ab32c7e58a905779c8665cb7e13cb5ba0551eeb))
* **PopoverModal:** portal backdrop with card when renderInPortal ([fa89a2e](https://github.com/rankingCoach/rc-webapp-vanguard/commit/fa89a2e435e511be5670c828082c7237c1979fe9))

## [2.7.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.6.0...v2.7.0) (2026-10-26)


### Features

* **button:** add a codemod for the harmonized button sizes (VAN-85) ([5db607f](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5db607febac2c4b4e5666e921efe08dacd720801))
* **button:** add a textColor option to the default type, starting with ado (VAN-85) ([bd99ac0](https://github.com/rankingCoach/rc-webapp-vanguard/commit/bd99ac0f3346e31a9446d632e74ae8eab77b116e))
* **button:** add an ariaLabel prop for icon-only buttons (VAN-85) ([975eb24](https://github.com/rankingCoach/rc-webapp-vanguard/commit/975eb246a0567f67ae16118f80999644d906d3a6))
* **button:** add an htmlType prop for the native button type (VAN-85) ([dcc7572](https://github.com/rankingCoach/rc-webapp-vanguard/commit/dcc75721ca89f4e1cd4cc050de4f5a684803524a))
* **button:** add inverted option to primary and shimmer (VAN-85) ([b126ba2](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b126ba29cd0b0933acf67164b09923d00f0a1217))
* **button:** add superellipse corner shape (VAN-85) ([6a7955c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6a7955cac32c41738e7901f825befd18f6ec0ddc))
* **button:** read the corner shape from the theme (VAN-85) ([8d75cdd](https://github.com/rankingCoach/rc-webapp-vanguard/commit/8d75cdd047fbb891f4d6b536594d6eb0d9b0e78d))
* **button:** share one size set across every button type (VAN-85) ([78693b3](https://github.com/rankingCoach/rc-webapp-vanguard/commit/78693b3d8037efc01a59bcdea0252edf4a52b617))
* **button:** unify focus ring as 2px outline with offset (VAN-85) ([abde713](https://github.com/rankingCoach/rc-webapp-vanguard/commit/abde713649b9c68fcc9822db8c356f2850e898a4))
* **status-badge:** add ado status (VAN-85) ([abfd6eb](https://github.com/rankingCoach/rc-webapp-vanguard/commit/abfd6ebd30c074e1a0446bc785518c0a41daf82d))
* **status-badge:** add compact size (VAN-85) ([b12c6a5](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b12c6a56438ae906d753f75d911aa2a88957556d))


### Bug Fixes

* **action-button:** default muted ActionButtons to medium (VAN-85) ([66adc69](https://github.com/rankingCoach/rc-webapp-vanguard/commit/66adc696cb68972a89924384bf5074de57ed35dd))
* **button:** base the inverted primary & shimmer colour on --ado-base (VAN-85) ([6ecbd63](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6ecbd63fd0ad2f80f494a41eeb4049564cb05d3b)), closes [#006a85](https://github.com/rankingCoach/rc-webapp-vanguard/issues/006a85)
* **button:** handle type-only and nested relative imports in the size codemod (VAN-85) ([b69cce8](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b69cce8ebb612909cb854fec68ecd979fec51a93))
* **button:** keep the focus ring on pressed inverted buttons (VAN-85) ([aa6dec1](https://github.com/rankingCoach/rc-webapp-vanguard/commit/aa6dec11646cfe6f094fbc40242c8c3bff6e59df))
* **button:** recognise the @vanguard/Button barrel in the size codemod (VAN-85) ([e2ba2e8](https://github.com/rankingCoach/rc-webapp-vanguard/commit/e2ba2e85b636cc9e0ee040724415a9545e50312a))
* **button:** restore the 23px label line-height so glyphs aren't clipped (VAN-85) ([33a8f6c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/33a8f6c53cceb526e4a86310a37e60f185b77a64))
* **button:** truncate long labels with an ellipsis (VAN-85) ([9c67f8a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9c67f8a6c663683ca46632da858b1a0b1740dbb2))
* **exports:** export ButtonTextColors and StatusBadgeSize from the package entry points (VAN-85) ([0aefcc4](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0aefcc41119395979706ca86e666747879ea44b6))
* **list-page:** keep the apply, header and empty-state buttons at their pre-2.5 size (VAN-85) ([9893b51](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9893b517f7278523d584c25b383e6d2427bbddc9))
* **status-badge:** fill standalone reversed Ado icons and keep the big reversed Ado glow (VAN-85) ([4c4bc96](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4c4bc96c86489ef5deba0b2c7d8984e313f91509))
* **status-badge:** keep the compact label on one line with an ellipsis (VAN-85) ([a6d01e8](https://github.com/rankingCoach/rc-webapp-vanguard/commit/a6d01e8f15455c4703d6c7df0a970a421b5fd729))
* **tabs:** keep the scroll buttons from submitting forms (VAN-85) ([c978167](https://github.com/rankingCoach/rc-webapp-vanguard/commit/c978167fae97a112c9be71180fa7ef04fe5fa12e))
* **tabs:** scroll to the start and end from the overflow buttons (VAN-85) ([0cb71b4](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0cb71b4c50f8005351dd139eb34edf480cc12d62))

## [2.6.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.5.0...v2.6.0) (2026-10-21)


### Features

* **icon:** add paypal icon ([fc66271](https://github.com/rankingCoach/rc-webapp-vanguard/commit/fc66271f7420d63bdaacf8793914ddbbb406b59d))

## [2.5.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.4.0...v2.5.0) (2026-10-19)


### Features

* **error-boundary:** optional title and description texts ([b780d17](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b780d17a0bf202e6c674cf94efce86b083be372d))

## [2.4.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.3.0...v2.4.0) (2026-10-19)


### Features

* **button:** add muted inverted-on-dark variant and blend/blur layers (VAN-83) ([3f65b6a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/3f65b6a106c1978325b7f1872d56d9ca476cd51f))
* **button:** match the muted mock at rest and on hover (VAN-83) ([c5ccd75](https://github.com/rankingCoach/rc-webapp-vanguard/commit/c5ccd7541153d5311d29c68afd30b76549f0e3b6))
* **button:** restore the muted hover grow animation (VAN-83) ([eda85cf](https://github.com/rankingCoach/rc-webapp-vanguard/commit/eda85cf39fa42099181a63bd739f2c7f5c2730ff))
* **button:** swap secondary buttons for muted (VAN-82) ([10d29cd](https://github.com/rankingCoach/rc-webapp-vanguard/commit/10d29cd228ea798e39353732896ef535ff4c40ce))
* **modal:** footer owns button sizing so all actions share one height (VAN-82) ([5e56a17](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5e56a1761dfec7a977fce20cb538c737e5c11342))
* **tabs:** muted floating tabs with gliding selected chip (VAN-80) ([6278d07](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6278d0777296607c348e780715f9d2c969c446e2))
* **tabs:** tighten floating tab bar and share rounded radius (VAN-80) ([852bff1](https://github.com/rankingCoach/rc-webapp-vanguard/commit/852bff1f162b56c865431935a01b1e6475da85d1))


### Bug Fixes

* **button:** ignore deprecated iconHoverColor on muted buttons (VAN-83) ([2d1eb6c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/2d1eb6c614ab6996abd4372ec98819b7e114b52b))
* **button:** keep the muted glasses readable in dark mode (VAN-83) ([184ded2](https://github.com/rankingCoach/rc-webapp-vanguard/commit/184ded2040a0f810f9a2efa9ed21db666fb31fc9)), closes [#263349](https://github.com/rankingCoach/rc-webapp-vanguard/issues/263349)
* **button:** keep the muted rest fill and add the hover layer on top (VAN-83) ([929e004](https://github.com/rankingCoach/rc-webapp-vanguard/commit/929e004ce1496862ad2cf56902af905bb702edbd))
* **storybook:** bundle Crimson Pro fonts from public dir ([42415ab](https://github.com/rankingCoach/rc-webapp-vanguard/commit/42415ab9a5926f41394c068e2e24350e9435aa05))
* **storybook:** bundle Crimson Pro fonts from public dir ([129a998](https://github.com/rankingCoach/rc-webapp-vanguard/commit/129a998c869581c9cc2be8139f0cbf74d041089e))
* **tabs:** let consumer className win over floating bar styles (VAN-80) ([5626c7a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5626c7a4e0db5252a582574614571df9d05da4e9))

## [2.3.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.2.0...v2.3.0) (2026-10-12)


### Features

* **ai-glow:** freeze AiGlow and shimmer on --ambient-play-state ([e6c6994](https://github.com/rankingCoach/rc-webapp-vanguard/commit/e6c69946898bb96ed9fa4651a269819128d62abb))

## [2.2.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.1.0...v2.2.0) (2026-10-07)


### Features

* **GlobalStateComponent:** introduce visual state management with hover, blur, and shimmer effects ([5b90c4b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5b90c4b3aceae75abed459ded740852293b20f92)), closes [#VAN-79](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-79)
* **tabs:** add floating theme (VAN-80) ([f134e67](https://github.com/rankingCoach/rc-webapp-vanguard/commit/f134e67e79583904a0bc242a2347e4646a21fb4e))

## [2.1.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v2.0.0...v2.1.0) (2026-10-05)


### Features

* **icon:** add ado icons (VAN-78) ([666f5ec](https://github.com/rankingCoach/rc-webapp-vanguard/commit/666f5ec2f990144985b02e0232d0ce405241140a))

## [2.0.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.21.0...v2.0.0) (2026-10-01)


### ⚠ BREAKING CHANGES

* **aiglow:** AiGlow no longer accepts startColor / endColor. The accent
and light stops are derived from baseColor or the inherited --ai-base-color,
so every glow's colours change (no pink stop).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

### Features

* **aiglow:** derive glow stops from a single baseColor ([91437fd](https://github.com/rankingCoach/rc-webapp-vanguard/commit/91437fdaa0f3ad98afad50911af26dd852652c59))
* **aiglow:** stop animations under reduced motion and add parity custom properties ([d577b81](https://github.com/rankingCoach/rc-webapp-vanguard/commit/d577b8198a41a867b52828ee96426eb2b6f2485a))
* **button:** restyle shimmer as a seamless base-colour sweep ([0d52957](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0d52957bb2015b9568c37c0d1419acbdfb464f56))
* **Form:** allow custom required-field error message via useFormConfig ([6bf87a0](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6bf87a01768dbc1a087b7816f998755e0c5352bf))
* **modal:** add --modal-content-shadow custom property ([9efdb3a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9efdb3a86f2f5a54b193d89d0ecb069ee84b2fb1))
* **modal:** add fullscreen tabs and opt-in window lifecycle events ([07fce66](https://github.com/rankingCoach/rc-webapp-vanguard/commit/07fce66996c9ce5a6d3977ace952bec7c33f461e))
* **modal:** add ModalService.setStackTitle to relabel open modals ([4f4378b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4f4378bff3abee74c7ba98e31ca739cfd1eaebbc))
* **modal:** add opt-in BAM stacking and shared compact mode ([7c89776](https://github.com/rankingCoach/rc-webapp-vanguard/commit/7c89776d26b7edaf85b1d211346fb39cd9f3a2dc))
* **modal:** add opt-in compact mode and upgrade Storybook ([654747a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/654747abef6ec9f8f6c0ab47fc8c3ccdc1ce47ed))
* **modal:** add opt-in movable compact BAM stacks ([81058a6](https://github.com/rankingCoach/rc-webapp-vanguard/commit/81058a65ba0b725a8cd6e9e085a096f04ba117e6))
* **modal:** expose per-modal presented state via useModalPresentation ([00d217b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/00d217bc0f6f2daa027b13baa3d54b4324cfa867))
* **modal:** make stacking opt-in per modal and limit compact mode to allowCompact ([2b19353](https://github.com/rankingCoach/rc-webapp-vanguard/commit/2b19353f5145e3f4917332ef5792c80533459b20))


### Bug Fixes

* **modal:** animate compact window collapse and expand in both directions ([0146370](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0146370b891788b104f683c136106d002ce589a3))
* **modal:** isolate nested modals and harden compact window lifecycle ([bbc1661](https://github.com/rankingCoach/rc-webapp-vanguard/commit/bbc1661dc1ccb0efa567e5c8d0428e2b0dc9fc0c))
* **modal:** keep standalone Esc precedence and translate stack titles ([470dca6](https://github.com/rankingCoach/rc-webapp-vanguard/commit/470dca6a9988405f0b4488ada724359de9e0781b))
* **modal:** one translation key per resize handle ([84a7e55](https://github.com/rankingCoach/rc-webapp-vanguard/commit/84a7e55686166db17ee564d7f08773aa22ff0c9b))
* **modal:** quote the title in the "Bring to front" label ([0c7a07e](https://github.com/rankingCoach/rc-webapp-vanguard/commit/0c7a07e4430545aaaed54fb57c5c9e2ba49d731f))

## [1.21.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.20.0...v1.21.0) (2026-09-29)


### Features

* **Button:** add translate prop to render the label without translation ([a00ad66](https://github.com/rankingCoach/rc-webapp-vanguard/commit/a00ad666d58cc14469cdc09b56c3776ade091828))
* **Button:** make textWrap="wrap" wrap long labels ([70de0d1](https://github.com/rankingCoach/rc-webapp-vanguard/commit/70de0d1f70dde3171facf1ef663bff13ebb16ef1))


### Bug Fixes

* **deps:** hoist ws@8 so vitest 4 can start ([13e9644](https://github.com/rankingCoach/rc-webapp-vanguard/commit/13e9644ff0cb4087c1c7157e76f92ae24a8372a6))

## [1.20.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.19.0...v1.20.0) (2026-08-27)


### Features

* **ErrorModal:** add support for replacements and error codes display ([af58e84](https://github.com/rankingCoach/rc-webapp-vanguard/commit/af58e84635ce9a80f3635c3b8035e6426691b302)), closes [#VAN-73](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-73)

## [1.19.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.18.3...v1.19.0) (2026-08-25)


### Features

* add flag to hide the "Optional" from label ([f758df8](https://github.com/rankingCoach/rc-webapp-vanguard/commit/f758df8e527f14b65b4f20e41ad9a92b91ad7088)), closes [#VAN-72](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-72)

### [1.18.3](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.18.2...v1.18.3) (2026-08-13)

### [1.18.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.18.1...v1.18.2) (2026-08-10)

### [1.18.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.18.0...v1.18.1) (2026-07-28)

## [1.18.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.17.0...v1.18.0) (2026-07-27)


### Features

* export all media items transformers, processors and validators ([54f7735](https://github.com/rankingCoach/rc-webapp-vanguard/commit/54f77350631c0ebb26ef6ef6e55f720c059970e3))
* implement NavigationModal ([388f16d](https://github.com/rankingCoach/rc-webapp-vanguard/commit/388f16dc9a6f1ae84ae5264d88f3381f05cedd13))

## [1.17.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.16.2...v1.17.0) (2026-07-21)


### Features

* **OverlayStacking:** add story for ModalOverDrawer with URL highlighting test ([4a52c75](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4a52c75c5da7d6bf4c43d37b15bfaea1081241e2)), closes [#VAN-67](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-67)
* **SearchableSelect:** add story for HTML-encoded titles ([426a24b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/426a24bdb7367b89884f087dbaa99f611b3a905d)), closes [#VAN-63](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-63)
* **Textarea:** add synchronization stories for URL highlighting and backdrop geometry ([f7b2526](https://github.com/rankingCoach/rc-webapp-vanguard/commit/f7b2526cf593778887c2446f7b7d215387ce238e)), closes [#VAN-67](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-67)


### Bug Fixes

* **autocomplete:** left-align dropdown and fix overlay stacking ([84ec5a2](https://github.com/rankingCoach/rc-webapp-vanguard/commit/84ec5a23106fab86d158126045e3b03e182b4935)), closes [#VAN-71](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-71)
* **SearchableSelect:** prevent translation of rendered value in renderValue callback ([ee515da](https://github.com/rankingCoach/rc-webapp-vanguard/commit/ee515dabe8471b996080df9d9758a374261044b2)), closes [#VAN-63](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-63)

### [1.16.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.16.1...v1.16.2) (2026-07-15)


### Bug Fixes

* **GoogleMaps:** guard AdvancedMarkerElement construction and stop competing internal loader (BUF-3899) ([d16c989](https://github.com/rankingCoach/rc-webapp-vanguard/commit/d16c98988105f8f9bd48712de6f2e3b4f14b96ca))

### [1.16.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.16.0...v1.16.1) (2026-07-14)


### Bug Fixes

* **tabs:** adjust tab component styles to use the correct color variables ([38ceebb](https://github.com/rankingCoach/rc-webapp-vanguard/commit/38ceebbce8e37b110e938e1b8f43dd1278168c4e)), closes [#VAN-68](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-68)
* translate noOptionsText ([5d0de7f](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5d0de7f20887e580d6dbddac14563a5c16468822))

## [1.16.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.15.0...v1.16.0) (2026-07-07)


### Features

* add close button on Modal component ([515674d](https://github.com/rankingCoach/rc-webapp-vanguard/commit/515674d146714e3b1e2263c79ab8146e786a9eb4))
* add dashboard widget primitives (CircularGauge, AnimatedNumber, TrendIndicator, SegmentBar) ([9370cce](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9370ccefe6f06b3097fbbee5897abc3c6f467c13))
* **modal-split-view:** introduce collapse mode variants and responsive stories ([7a8eb6b](https://github.com/rankingCoach/rc-webapp-vanguard/commit/7a8eb6b6531eff66ce5b077e04e3f0f36c82f21f))
* **ModalSplitView:** enlarge collapse FAB (40→52px, chevron 24px) ([b8a0d57](https://github.com/rankingCoach/rc-webapp-vanguard/commit/b8a0d57bef188c4441b854f579a0fe05627d417a))
* **ModalSplitView:** opt-in animateOnSlideEnd to avoid per-frame left-panel reflow ([cb0da34](https://github.com/rankingCoach/rc-webapp-vanguard/commit/cb0da343b68aba1d0d0c4b3d03a34bbfe51d46e3))
* **ModalSplitView:** optional divider collapse FAB (both overlay variants) ([4e34420](https://github.com/rankingCoach/rc-webapp-vanguard/commit/4e344208cf4ad255cc16cca6a9ac393dacbfc3f7))
* support overridable base z-index in OverlayStackingService ([38e9943](https://github.com/rankingCoach/rc-webapp-vanguard/commit/38e9943f0eff52beabfa9a20275c3f42de792b11))
* update ModalSplitView collapseMode type to also contain null ([bd70953](https://github.com/rankingCoach/rc-webapp-vanguard/commit/bd709538446806318469f2a643b8d9adecbb6c2a))


### Bug Fixes

* **Button:** muted on dark mode ([6d95f28](https://github.com/rankingCoach/rc-webapp-vanguard/commit/6d95f2839071c98086fe1e86f3565079a8f53dae))
* **Drawer:** dark-aware paper surface ([e44605c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/e44605c23d8f5ed6a6a858aca585c1431f24a941)), closes [#18212](https://github.com/rankingCoach/rc-webapp-vanguard/issues/18212)
* **gallery:** restore translucent media-item hover overlay ([751880c](https://github.com/rankingCoach/rc-webapp-vanguard/commit/751880c78c9a81ce57272cf404b6dd2518335bc0))
* issues with dark mode ([5a35014](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5a35014f8ca447b7c55eb0e34365fc64c5217018))
* issues with dark mode ([49814fc](https://github.com/rankingCoach/rc-webapp-vanguard/commit/49814fc92efbfc0c512dc94233b37efe56018a1c))
* **modal-split-view:** ensure `bottom` value defaults to a string type ([60895c5](https://github.com/rankingCoach/rc-webapp-vanguard/commit/60895c5505a9afb9c4ede81f6e6d6e8b4317e3ab))
* resolve top gap on Modal due to absolute position ([c5d72e4](https://github.com/rankingCoach/rc-webapp-vanguard/commit/c5d72e4c5516efe50788181dc942aedd4bbac81b))
* **Select:** dropdown z-index from OverlayStackingService ([00592da](https://github.com/rankingCoach/rc-webapp-vanguard/commit/00592daed34f3c436ef1be7363ed47273ecf7719))
* **Skeleton:** derive shimmer from base surface token via color-mix ([dc68697](https://github.com/rankingCoach/rc-webapp-vanguard/commit/dc686975516c78c36423547c9c5143ead581ead3))
* **storybook:** mock missing Inter woff2 fonts in missing-assets plugin ([25d25ee](https://github.com/rankingCoach/rc-webapp-vanguard/commit/25d25eeba0c6a7973931fd8d7e019c2e4a9b4e00))
* **styles:** make remaining components dark-mode aware ([cd2fcfa](https://github.com/rankingCoach/rc-webapp-vanguard/commit/cd2fcfaf570b0104da8170eb53bbb7609d8aca03))
* **vanguard:** stack overlay poppers above modals/drawers ([5b2e4f8](https://github.com/rankingCoach/rc-webapp-vanguard/commit/5b2e4f883079ce87a3f9041178e57d6305e8c2d4))

## [1.15.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.13...v1.15.0) (2026-07-02)


### Features

* **phone-utils:** reintegrate phone masks for multiple countries ([9c999ab](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9c999ab2cebc3d1f4826a750eadda623a9bd91a1)), closes [#VAN-65](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-65)
* **PhoneNumber:** add validation stories for Israeli, Japanese, and Nigerian numbers ([caa6d13](https://github.com/rankingCoach/rc-webapp-vanguard/commit/caa6d133af1b5d071af89ce82290dfc1c4a2426a)), closes [#VAN-65](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-65)

### [1.14.13](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.12...v1.14.13) (2026-07-01)

### [1.14.12](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.11...v1.14.12) (2026-06-26)


### Bug Fixes

* **gallery:** correct image size error wording to match AND validation ([2534d6e](https://github.com/rankingCoach/rc-webapp-vanguard/commit/2534d6ef3c02ca01cdd3bea8d02246da7e0010a8)), closes [#VAN-62](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-62)

### [1.14.11](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.10...v1.14.11) (2026-06-25)

### [1.14.10](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.9...v1.14.10) (2026-06-17)

### [1.14.9](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.8...v1.14.9) (2026-06-17)

### [1.14.8](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.8-add-active-generate-icon.1...v1.14.8) (2026-06-12)

### [1.14.8-add-active-generate-icon.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.8-add-active-generate-icon.0...v1.14.8-add-active-generate-icon.1) (2026-06-12)

### [1.14.8-add-active-generate-icon.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.7...v1.14.8-add-active-generate-icon.0) (2026-06-12)

### [1.14.7](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.6...v1.14.7) (2026-06-12)

### [1.14.6](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.5...v1.14.6) (2026-06-12)

### [1.14.5](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.4...v1.14.5) (2026-06-12)

### [1.14.4](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.3...v1.14.4) (2026-06-12)

### [1.14.3](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.2...v1.14.3) (2026-06-12)

### [1.14.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.0...v1.14.2) (2026-06-12)

### [1.14.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.14.0...v1.14.1) (2026-06-12)

## [1.14.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.13.0...v1.14.0) (2026-06-09)


### Features

* **DocumentUpload:** refactor to use MediaItemSelectInput and introduce new file validators/processors ([aa28e2d](https://github.com/rankingCoach/rc-webapp-vanguard/commit/aa28e2d699b385622dfb543ca201395c875916aa)), closes [#VAN-41](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-41)
* **ModalService:** add stories for header-close modals with response handling ([a671fdf](https://github.com/rankingCoach/rc-webapp-vanguard/commit/a671fdf58debd0ec527d747e25f9341cfd90f421)), closes [#VAN-59](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-59)

## [1.13.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.12.3...v1.13.0) (2026-06-08)


### Features

* **GoogleMaps:** add support for advanced markers ([1041e3a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/1041e3a676d11ca1c08fef6684e1dbde2101054c)), closes [#VAN-38](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-38)
* **GoogleMaps:** extend options props with additional exclusions ([696ad4a](https://github.com/rankingCoach/rc-webapp-vanguard/commit/696ad4abb313cd2c2dce80688826f0e6699339c7)), closes [#VAN-38](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-38)
* **GoogleMaps:** use hook for map context and ensure availability ([ffb62d0](https://github.com/rankingCoach/rc-webapp-vanguard/commit/ffb62d092ac8253ce435e14b32a3d1d1ea68c62f)), closes [#VAN-38](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-38)


### Bug Fixes

* **autocomplete:** fix value accumulation and duplicate prevention in multiple mode ([9f7aac0](https://github.com/rankingCoach/rc-webapp-vanguard/commit/9f7aac0bd682a862062fb6ca46f1bee6882d8d29)), closes [#VAN-57](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-57)

### [1.12.3](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.12.2...v1.12.3) (2026-06-04)


### Bug Fixes

* remove SearchableSelect component from wordpress exports ([191575d](https://github.com/rankingCoach/rc-webapp-vanguard/commit/191575d20f954a43256fca7ee379e6ee40aa840d))

### [1.12.2-testare.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.12.1...v1.12.2-testare.0) (2026-06-03)

### [1.12.2](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.12.1...v1.12.2) (2026-06-03)


### Bug Fixes

* **drawer:** disable focus trap so inputs on stacked overlays are typable ([7d0f1c9](https://github.com/rankingCoach/rc-webapp-vanguard/commit/7d0f1c9b9b84326d963759e82842d0ef46753965))

### [1.12.1](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.12.0...v1.12.1) (2026-06-03)

## [1.12.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.11.0...v1.12.0) (2026-06-02)


### Features

* **infra:** add pnpm ([cc9e5dc](https://github.com/rankingCoach/rc-webapp-vanguard/commit/cc9e5dc7bd0616b5e54f3d57b100a2d32f504b3f))

## [1.11.0](https://github.com/rankingCoach/rc-webapp-vanguard/compare/v1.10.0...v1.11.0) (2026-06-02)


### Features

* add beta release script to package json ([85de033](https://github.com/rankingCoach/rc-webapp-vanguard/commit/85de033b1ca0d0f9b13622ad7f4e0ab351a46b52)), closes [#BUF-3601](https://github.com/rankingCoach/rc-webapp-vanguard/issues/BUF-3601)
* add commitlint and regular release config ([ba196da](https://github.com/rankingCoach/rc-webapp-vanguard/commit/ba196dad2623980fd35765cf42d49c06d1066f5f)), closes [#VAN-36](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-36)
* **error-boundary:** include trimmed error message in logs ([1ad6681](https://github.com/rankingCoach/rc-webapp-vanguard/commit/1ad66817719b413d8ec7812ba120d00c9ed8038b))


### Bug Fixes

* **switch:** display loading spinner instead of save icon ([379d128](https://github.com/rankingCoach/rc-webapp-vanguard/commit/379d128de93325cc19e01c051c1b3bb0ec0df552))

## [1.10.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.10.0%0Dv1.9.0#diff) (2026-05-11)


### ⚠ BREAKING CHANGES

* **TextHighlighted:** The TextHighlighted component has been removed as its functionality
has been integrated directly into the Text component. This reduces
code duplication and simplifies the component API by consolidating
text highlighting features into a single component.

### Features

* **text:** add highlight option to Text component ([fd328f2](https://github.com/rankingCoach/rc-webapp-vanguard/commits/fd328f20e2a3acaa39fb3ba52c25ec69024cb4bb)), closes [#VAN-45](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-45)


### Bug Fixes

* **regex:** update path regex to exclude special characters ([8a329ba](https://github.com/rankingCoach/rc-webapp-vanguard/commits/8a329bad3d75528219ac26835e8977ad1368a674)), closes [#VAN-50](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-50)


* **TextHighlighted:** remove TextHighlighted component after merging into Text ([9725f83](https://github.com/rankingCoach/rc-webapp-vanguard/commits/9725f833991179e36b672693d8d8e7c7ef089f67)), closes [#VAN-45](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-45)

## [1.9.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.9.0%0Dv1.8.0#diff) (2026-05-08)


### Features

* **card-motion:** add configurable entry/leave/hover motion with layered glow-in preset ([ed6e969](https://github.com/rankingCoach/rc-webapp-vanguard/commits/ed6e969a0cd5528ce4126a80cab4074734c8495d))
* **card-motion:** extract motion constants, centralize styles, and enhance animation flexibility ([821b92d](https://github.com/rankingCoach/rc-webapp-vanguard/commits/821b92d0ae39e6d53ec3907f8e03983107f5aaf1))


### Bug Fixes

* **modal:** stack modals by open order across animation groups ([855be87](https://github.com/rankingCoach/rc-webapp-vanguard/commits/855be87482866800a4bba2a3ed68fd0b10cab171))

## [1.8.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.8.0%0Dv1.7.0#diff) (2026-04-16)


### Features

* **avatar:** add user icon and related stories ([a44be00](https://github.com/rankingCoach/rc-webapp-vanguard/commits/a44be00cb4b7af55fdf48cab82c425695ac5655d))
* **icon:** add new active icons and update icon names ([3c5a116](https://github.com/rankingCoach/rc-webapp-vanguard/commits/3c5a11645254406be29e31712f316ea93ac1a679))
* **menu:** add menu component with selectable items and active icon support ([6507c8d](https://github.com/rankingCoach/rc-webapp-vanguard/commits/6507c8d598064855c1d8437037b2283f550d6518))
* **tabs:** enhance TabsCustomScroll with hover and active states, improve accessibility ([6fd28ad](https://github.com/rankingCoach/rc-webapp-vanguard/commits/6fd28ad5c64f6b612fc10c84e2c2c61c71233622))
* **tabs:** update Tabs layout and add ManyTabsSmall story for better demo ([05d6535](https://github.com/rankingCoach/rc-webapp-vanguard/commits/05d65353fa5dd5586b4d30aabb957a26b227e65c))

## [1.7.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.7.0%0Dv1.6.0#diff) (2026-04-16)


### Features

* **benchmark-gauge:** add benchmark gauge ([94fda01](https://github.com/rankingCoach/rc-webapp-vanguard/commits/94fda013b6fc4a73a3d18ccf5da958799543fcc0)), closes [#VAN-46](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-46)


### Bug Fixes

* **benchmark-gauge:** replace the hardcoded label pill background to var color ([e4d5b21](https://github.com/rankingCoach/rc-webapp-vanguard/commits/e4d5b21ccb62ee8ceec61bf8df327287e234765f))
* **benchmark-gauge:** set marker box sizing ([5a31eb2](https://github.com/rankingCoach/rc-webapp-vanguard/commits/5a31eb22f24578601f33a79acb868041a2bce975))

## [1.6.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.6.0%0Dv1.5.1#diff) (2026-04-06)


### Features

* **Button:** remove icon padding variables ([8bb5528](https://github.com/rankingCoach/rc-webapp-vanguard/commits/8bb55284cf13a3676f7c9a67229b7dc4bbf24e29))

### [1.5.1](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.5.1%0Dv1.5.0#diff) (2026-04-03)

## [1.5.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.5.0%0Dv1.4.2#diff) (2026-04-03)


### Features

* **Menu:** implement Menu and MenuItem components ([8a4dc03](https://github.com/rankingCoach/rc-webapp-vanguard/commits/8a4dc037f820eb8d22ee7dd15d4c469b9e437d4e))

### [1.4.2](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.4.2%0Dv1.4.1#diff) (2026-04-03)


### Bug Fixes

* **inputbase:** sync Select input ref before change detection ([7d12147](https://github.com/rankingCoach/rc-webapp-vanguard/commits/7d12147a75e7a8ea2f028dd9fd8eac090ff2d61b)), closes [#VAN-40](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-40)

### [1.4.1](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.4.1%0Dv1.4.0#diff) (2026-03-31)

## [1.4.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.4.0%0Dv1.3.1#diff) (2026-03-26)


### Features

* add vanguard mcp ([f92d5c0](https://github.com/rankingCoach/rc-webapp-vanguard/commits/f92d5c0700180916748ff24753005a075b5c00cf))
* enhance Button and PageSection components with additional recommendations ([7de103d](https://github.com/rankingCoach/rc-webapp-vanguard/commits/7de103d1789d5b1c7a85e074668af399d4b7f660))
* **sanitize-html:** add allowed classes option ([46aec18](https://github.com/rankingCoach/rc-webapp-vanguard/commits/46aec18838693e05c51b6a795d1d5f9d716e4a3c))
* **sanitize-html:** export package through vanguard ([37ec741](https://github.com/rankingCoach/rc-webapp-vanguard/commits/37ec741a6aa02f422c7f10b5412e3158dacfc53e)), closes [#VAN-42](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-42)
* **sanitize-html:** implement custom HTML sanitizer ([ce9188a](https://github.com/rankingCoach/rc-webapp-vanguard/commits/ce9188adac72b4f1514f676e29142b8887c3a131)), closes [#VAN-42](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-42)


### Bug Fixes

* **TextHighlighted:** html sanitization ([9ede274](https://github.com/rankingCoach/rc-webapp-vanguard/commits/9ede2743cbe97276e824ba7832e174c2e6caffe1))

### [1.3.1](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.3.1%0Dv1.3.0#diff) (2026-03-24)

## [1.3.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.3.0%0Dv1.2.0#diff) (2026-03-24)


### Features

* **avatar:** add new directory logos and icon mappings ([6537d40](https://github.com/rankingCoach/rc-webapp-vanguard/commits/6537d40ab5ea07a38b774e2782dceef22f6892d2))

## [1.2.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.2.0%0Dv1.1.1#diff) (2026-03-23)


### Features

* **button:** support themed border radius ([1a66b5a](https://github.com/rankingCoach/rc-webapp-vanguard/commits/1a66b5a3ce613062937857cf555e3ec952f0b4fc)), closes [#VAN-43](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-43)

### [1.1.1](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.1.1%0Dv1.1.0#diff) (2026-03-10)

## [1.1.0](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.1.0%0Dv1.0.2#diff) (2026-03-10)


### Features

* **pagesection:** add SVG-based dynamic gradientRc background ([70803cc](https://github.com/rankingCoach/rc-webapp-vanguard/commits/70803cc00a8a87e6c7d50fdbb5eb899758eaa63d)), closes [#VAN-39](https://github.com/rankingCoach/rc-webapp-vanguard/issues/VAN-39)


### Bug Fixes

* update button text to include exclamation mark ([bb23941](https://github.com/rankingCoach/rc-webapp-vanguard/commits/bb23941876bbc3a9eece516a035090b31799ca7e))

### [1.0.2](https://github.com/rankingCoach/rc-webapp-vanguard/branches/compare/v1.0.2%0Dv1.0.1#diff) (2026-02-18)


### Bug Fixes

* update registry and repository URLs to use GitHub ([9da4605](https://github.com/rankingCoach/rc-webapp-vanguard/commits/9da460591edf177be63cbeacd7284444ec553c86))

### 1.0.1 (2026-02-17)

### [0.1.192](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.192%0Dv0.1.191#diff) (2026-02-13)


### Features

* **page-section:** add new backgrounds options for PageSection component ([15cb391](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/15cb3917c0f910d058931480a30e475673209d37)), closes [#VAN-37](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-37)


### Bug Fixes

* replace the invalid date text to match the test expectations ([6f8f028](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6f8f028a254afa4540f6406e3bc2fdee4f010a84)), closes [#VAN-24](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-24)

### [0.1.191](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.191%0Dv0.1.190#diff) (2026-02-11)


### Features

* **package:** add prepare script to build before publishing ([a0a3bc4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a0a3bc43485d62e5a7964605834b031b7b490d95))

### [0.1.190](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.190%0Dv0.1.189#diff) (2026-02-11)


### Features

* **PageSection:** moved PageSection to core and implemented tests and stories ([55754d6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/55754d68e7cffe3abf01f6993ca8631426445025)), closes [#VAN-35](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-35)
* **VideoPlayer:** add fallback source support and implemented stories and tests for VideoPlayer ([d0e8f1d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d0e8f1d2bfdc2c27ef53b2022409de0288ec8fd0)), closes [#VAN-23](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-23)
* **VideoPlayer:** move error listener to dedicated effect with proper cleanup ([e3e2c25](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e3e2c25b6ae0f0a5b48e2743cb4bb541d56c6e7f)), closes [#VAN-23](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-23)


### Bug Fixes

* **list-page:** use spacing vars and fix wrong imports ([fb864b8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/fb864b880120ac0046a4f831217e2f3e1b8f294c)), closes [#VAN-35](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-35)
* **VideoPlayer:** test errors ([230cb84](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/230cb84a80018b74129d78b903c277b33d42b5d0))

### [0.1.189](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.189%0Dv0.1.188#diff) (2026-02-05)

### [0.1.188](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.188%0Dv0.1.187#diff) (2026-02-05)

### [0.1.187](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.187%0Dv0.1.186#diff) (2026-02-05)


### Features

* create use-relative-time-format hook ([60ce106](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/60ce1063a3935aa56bf3fc52cb25dd8f45efc258)), closes [#VAN-24](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-24)


### Bug Fixes

* update default searchableProps to use constant and reorder imports ([43873ae](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/43873ae138c5bad041c19c0f5a2d9a997cfa710f))

### [0.1.186](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.186%0Dv0.1.185#diff) (2026-01-28)

### [0.1.185](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.185%0Dv0.1.184#diff) (2026-01-27)


### Features

* **Header:** added section level header variants ([00f152b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/00f152b9d57134acd415ab1ce1b01649329b37d5)), closes [#VAN-32](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-32)
* **Header:** exported component ([7cbf9b0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7cbf9b082a9f02275dafb62c7c88d738ff115ddd))
* Update Gallery type definition to correspond with ddd 2.8.34 ([e3a0e33](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e3a0e3302d93772348a745dbe6c0c2d00404a68c)), closes [#VAN-30](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-30)

### [0.1.184](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.184%0Dv0.1.183#diff) (2026-01-19)

### [0.1.183](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.183%0Dv0.1.182#diff) (2026-01-16)

### [0.1.182](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.182%0Dv0.1.181#diff) (2026-01-16)

### [0.1.181](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.181%0Dv0.1.180#diff) (2026-01-16)


### Features

* implement Fuzzy search into SearchableSelect ([263268d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/263268df7ae1747ef10247b11ebc6382a6d1a657)), closes [#VAN-29](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-29)

### [0.1.180](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.180%0Dv0.1.179#diff) (2026-01-14)

### [0.1.179](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.179%0Dv0.1.178#diff) (2026-01-14)

### [0.1.178](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.178%0Dv0.1.177#diff) (2026-01-14)

### [0.1.177](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.177%0Dv0.1.176#diff) (2026-01-14)

### [0.1.176](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.176%0Dv0.1.175#diff) (2026-01-14)

### [0.1.175](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.175%0Dv0.1.174#diff) (2026-01-14)

### [0.1.174](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.174%0Dv0.1.173#diff) (2026-01-14)

### [0.1.173](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.173%0Dv0.1.172#diff) (2026-01-14)

### [0.1.172](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.172%0Dv0.1.171#diff) (2026-01-14)

### [0.1.171](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.171%0Dv0.1.170#diff) (2026-01-14)

### [0.1.170](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.170%0Dv0.1.169#diff) (2026-01-14)

### [0.1.169](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.169%0Dv0.1.168#diff) (2026-01-14)

### [0.1.168](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.168%0Dv0.1.167#diff) (2026-01-14)

### [0.1.167](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.167%0Dv0.1.166#diff) (2026-01-14)

### [0.1.166](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.166%0Dv0.1.165#diff) (2026-01-14)

### [0.1.165](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.165%0Dv0.1.164#diff) (2026-01-14)

### [0.1.164](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.164%0Dv0.1.163#diff) (2026-01-14)

### [0.1.163](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.163%0Dv0.1.162#diff) (2026-01-14)

### [0.1.162](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.162%0Dv0.1.161#diff) (2026-01-14)

### [0.1.161](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.161%0Dv0.1.160#diff) (2026-01-14)

### [0.1.160](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.160%0Dv0.1.159#diff) (2026-01-14)

### [0.1.159](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.159%0Dv0.1.158#diff) (2026-01-13)

### [0.1.158](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.158%0Dv0.1.157#diff) (2026-01-13)

### [0.1.157](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.157%0Dv0.1.156#diff) (2026-01-13)

### [0.1.156](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.156%0Dv0.1.155#diff) (2026-01-13)

### [0.1.155](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.155%0Dv0.1.154#diff) (2026-01-13)

### [0.1.154](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.154%0Dv0.1.153#diff) (2026-01-13)

### [0.1.153](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.153%0Dv0.1.152#diff) (2026-01-13)

### [0.1.152](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.152%0Dv0.1.151#diff) (2026-01-13)

### [0.1.151](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.151%0Dv0.1.150#diff) (2026-01-12)

### [0.1.150](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.150%0Dv0.1.149#diff) (2026-01-12)

### [0.1.149](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.149%0Dv0.1.148#diff) (2025-12-10)


### Features

* **Table:** added column shadow effect ([ee31bcd](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ee31bcda455a32561d9e93be8d7ab7cd255e99ac)), closes [#VAN-22](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-22)
* **Table:** created stories and tests for Table component ([b473a79](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b473a794b0d9afaf08c9cbfc9c88093f6e83eec4)), closes [#VAN-22](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-22)
* **table:** renamed shadow prop on Table column ([6f13ece](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6f13ece5de2a0ebec1e71cc2c09a166f9b247ef8))

### [0.1.148](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.148%0Dv0.1.147#diff) (2025-12-10)


### Features

* add text ai gradient effect using `mark` ([5e0a6dd](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5e0a6ddb314440fc0941433d9991744d1d66084a)), closes [#VAN-20](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-20)

### [0.1.147](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.147%0Dv0.1.146#diff) (2025-12-09)

### [0.1.146](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.146%0Dv0.1.145#diff) (2025-12-09)


### Features

* add SearchableSelect component and its props to the WordPress index ([5fb83bb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5fb83bb0bb762cb568e6e6cf36889cddb4624b90))

### [0.1.145](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.145%0Dv0.1.144#diff) (2025-12-05)


### Features

* add ServiceUseCase story and improve ActionBar stack handling logic ([c0e52af](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c0e52afa174416ba03fdfdcfddb13a5b42c425de))

### [0.1.144](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.144%0Dv0.1.143#diff) (2025-12-05)

### [0.1.143](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.143%0Dv0.1.142#diff) (2025-12-05)

### [0.1.142](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.142%0Dv0.1.141#diff) (2025-12-05)


### Features

* Add hidden option to Select and allow SearchableSelect to use hidden items ([ca3ee53](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ca3ee531fc32d66071256b4192dbf2848d8d3921))

### [0.1.141](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.141%0Dv0.1.140#diff) (2025-12-05)

### [0.1.140](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.140%0Dv0.1.139#diff) (2025-12-04)


### Features

* implement DrawerService closeLast ([e29977f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e29977fe4b51dc58554408becc0dcc6232ac6155))

### [0.1.139](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.139%0Dv0.1.138#diff) (2025-12-04)

### [0.1.138](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.138%0Dv0.1.137#diff) (2025-12-04)


### Features

* added to do comment back ([35306cc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/35306cce5838217871caca13a832e4fe8b14b6c2))


### Bug Fixes

* **Slider:** value label positioning and styling, fixed trail opacity ([97b547a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/97b547a84f8a17686c65c79ecf52e0e27c55ee69)), closes [#VAN-18](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-18)

### [0.1.137](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.137%0Dv0.1.136#diff) (2025-12-04)


### Bug Fixes

* disable body scroll when pop modals are displayed ([b54c845](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b54c8451e2d27255912dbeff707fea3a0a9a8be5)), closes [#VAN-19](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-19)

### [0.1.136](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.136%0Dv0.1.135#diff) (2025-12-04)


### Features

* add ModalStepper story variations and update use-stepper logic for hidden steps handling ([101a03f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/101a03febe0c0b8d8017c0d2a5082c4d1c8ba584))

### [0.1.135](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.135%0Dv0.1.134#diff) (2025-12-03)


### Features

* expose default GoogleMapsMarker ([9797bdf](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9797bdf2bfc7dd557414379a218467d51fd807ca))

### [0.1.134](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.134%0Dv0.1.133#diff) (2025-12-03)


### Features

* expose GoogleMapsCircle wrapper ([d18c79f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d18c79f9220958fbffb808e14cfa23f4b70439d2))

### [0.1.133](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.133%0Dv0.1.132#diff) (2025-11-27)


### Features

* export SVGObject type ([ec828cd](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ec828cd4dfdfab71174a0d5d6d099d965f031542))

### [0.1.132](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.132%0Dv0.1.131#diff) (2025-11-27)


### Features

* **icon:** added new active browser and search-engines icons ([602798f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/602798f72b9ee29812b94b821773cab31fc9e309))

### [0.1.131](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.131%0Dv0.1.130#diff) (2025-11-25)


### Features

* export SocialMediaLink component ([fb4b739](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/fb4b739c4acb470191d321d376bea1e5a857accb))

### [0.1.130](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.130%0Dv0.1.129#diff) (2025-11-25)

### [0.1.129](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.129%0Dv0.1.128#diff) (2025-11-17)


### Bug Fixes

* **Slider:** center positioning for Slider component ([af03260](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/af032602a6a2694ff4ab6cdd3cfaeb422199c664))

### [0.1.128](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.128%0Dv0.1.127#diff) (2025-11-17)


### Features

* check if series is defined in LineChart ([f78cb8f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f78cb8fca35219a0d1204633b9011cb69afb42d2))

### [0.1.127](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.127%0Dv0.1.126#diff) (2025-11-12)


### Features

* expose YouTube and Pinterest as avatars ([905706c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/905706cda47beb2eb7aedb9130b72fa2c6f3acfc))

### [0.1.126](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.126%0Dv0.1.125#diff) (2025-11-10)


### Features

* **icon:** added browser active icon ([c227c6c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c227c6c954978550a9820928f42b7e4e29e11cae))
* **icon:** added business active in IconNames ([e8b7f40](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e8b7f4041bf1e66734ff5c907d8f2d0b51efddc4))
* **Icon:** added new active icons ([536d5ec](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/536d5ec1254cc5b57d131c13a95214124155ddce)), closes [#VAN-15](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-15)

### [0.1.125](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.125%0Dv0.1.124#diff) (2025-11-07)

### [0.1.124](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.124%0Dv0.1.123#diff) (2025-11-07)

### [0.1.123](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.123%0Dv0.1.122#diff) (2025-11-07)

### [0.1.122](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.122%0Dv0.1.121#diff) (2025-11-07)

### [0.1.121](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.121%0Dv0.1.120#diff) (2025-11-07)

### [0.1.120](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.120%0Dv0.1.119#diff) (2025-11-07)

### [0.1.119](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.119%0Dv0.1.118#diff) (2025-11-07)

### [0.1.118](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.118%0Dv0.1.117#diff) (2025-11-07)

### [0.1.117](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.117%0Dv0.1.116#diff) (2025-11-07)

### [0.1.116](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.116%0Dv0.1.115#diff) (2025-11-07)

### [0.1.115](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.115%0Dv0.1.114#diff) (2025-11-07)

### [0.1.114](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.114%0Dv0.1.113#diff) (2025-11-07)

### [0.1.113](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.113%0Dv0.1.112#diff) (2025-11-07)

### [0.1.112](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.112%0Dv0.1.111#diff) (2025-11-07)

### [0.1.111](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.111%0Dv0.1.110#diff) (2025-11-07)

### [0.1.110](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.110%0Dv0.1.109#diff) (2025-11-07)

### [0.1.109](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.109%0Dv0.1.108#diff) (2025-11-07)

### [0.1.108](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.108%0Dv0.1.107#diff) (2025-11-07)

### [0.1.107](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.107%0Dv0.1.104#diff) (2025-11-07)


### Bug Fixes

* make open prop be optional ([35ccc6f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/35ccc6f1396cd2b048b0649e91fdc21d4e1fce14)), closes [#VAN-13](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-13)

### [0.1.106](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.106%0Dv0.1.105#diff) (2025-11-07)

### [0.1.105](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.105%0Dv0.1.104#diff) (2025-11-07)

### [0.1.104](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.104%0Dv0.1.103#diff) (2025-11-07)

### [0.1.103](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.103%0Dv0.1.102#diff) (2025-11-07)

### [0.1.102](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.102%0Dv0.1.101#diff) (2025-11-07)

### [0.1.101](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.101%0Dv0.1.100#diff) (2025-11-07)

### [0.1.100](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.100%0Dv0.1.99#diff) (2025-11-07)

### [0.1.99](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.99%0Dv0.1.98#diff) (2025-11-07)

### [0.1.98](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.98%0Dv0.1.97#diff) (2025-11-07)

### [0.1.97](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.97%0Dv0.1.96#diff) (2025-11-07)

### [0.1.96](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.96%0Dv0.1.95#diff) (2025-11-07)

### [0.1.95](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.95%0Dv0.1.94#diff) (2025-11-07)

### [0.1.94](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.94%0Dv0.1.93#diff) (2025-11-07)

### [0.1.93](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.93%0Dv0.1.92#diff) (2025-11-07)

### [0.1.92](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.92%0Dv0.1.91#diff) (2025-11-06)

### [0.1.91](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.91%0Dv0.1.90#diff) (2025-11-06)

### [0.1.90](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.90%0Dv0.1.86#diff) (2025-11-06)

### [0.1.89](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.89%0Dv0.1.88#diff) (2025-11-06)

### [0.1.88](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.88%0Dv0.1.87#diff) (2025-11-06)

### [0.1.87](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.87%0Dv0.1.86#diff) (2025-11-06)

### [0.1.86](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.86%0Dv0.1.85#diff) (2025-11-05)

### [0.1.84](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.84%0Dv0.1.83#diff) (2025-11-04)

### [0.1.83](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.83%0Dv0.1.82#diff) (2025-11-04)

### [0.1.82](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.82%0Dv0.1.81#diff) (2025-11-04)

### [0.1.81](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.81%0Dv0.1.80#diff) (2025-11-04)

### [0.1.80](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.80%0Dv0.1.79#diff) (2025-11-04)

### [0.1.79](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.79%0Dv0.1.78#diff) (2025-11-04)

### [0.1.78](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.78%0Dv0.1.77#diff) (2025-11-04)

### [0.1.77](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.77%0Dv0.1.76#diff) (2025-11-04)


### Features

* add MUI Components Showcase story for demoing Vanguard components leveraging Material-UI ([23f6753](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/23f675354a3f1c1a619ec2a60bd02aa1c72ae192))
* update MUIComponentsShowcase with PopoverModal enhancements and refactor DocumentDisplay/Upload props ([aa3be83](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/aa3be831c5323769a013e56bb69919e37314a2a9))

### [0.1.76](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.76%0Dv0.1.75#diff) (2025-10-31)

### [0.1.75](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.75%0Dv0.1.74#diff) (2025-10-31)


### Bug Fixes

* button should be aligned based on parent text-align property ([4ad572d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4ad572d5c465876014447ffe8b5345d79bbbd3f0)), closes [#BUF-3267](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/BUF-3267)

### [0.1.74](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.74%0Dv0.1.73#diff) (2025-10-30)

### [0.1.73](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.73%0Dv0.1.72#diff) (2025-10-30)

### [0.1.72](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.72%0Dv0.1.71#diff) (2025-10-29)


### Features

* improvements to SearchableSelect ([2ca83e5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/2ca83e5f7322eae0147f14dee4fb77da11ed903f))

### [0.1.71](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.71%0Dv0.1.70#diff) (2025-10-29)


### Features

* restyle drawer, add header and anchor props ([f92e7ea](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f92e7ea571d45627474c83f4fde4d7d66615d69b)), closes [#VAN-1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-1)


### Bug Fixes

* refactor scss classes ([5317fee](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5317fee4986ff92aadea5703d96241f5c6117adb)), closes [#VAN-1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-1)
* remove useless prop ([a8bd665](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a8bd6651bdf07c9ae50757d50c87e7bfaeec3afa)), closes [#VAN-1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-1)

### [0.1.70](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.70%0Dv0.1.69#diff) (2025-10-29)


### Features

* add additional FrostedGlass stories (Showcase, MultipleSections) and detailed documentation file for usage and styling ([f0aad08](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f0aad0898d50ac4dd1f4fe89f24c3b04b9daf3a6))
* add additional stories for Form component (WithClassName, WithOnSubmit, BasicChildren, WithOnChange) and mark Form as completed in progress ([8a39b6d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8a39b6d023dc57bb6f398a5d1931196180c2b3aa))
* add additional stories for Form component (WithClassName, WithOnSubmit, BasicChildren, WithOnChange) and mark Form as completed in progress ([1e6c772](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1e6c772b400910d81cc747c36ebd9963358769cf))
* add AI status to StatusBadge component ([85599a6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/85599a6cb93f9013ab5e742fa365dcdbdd98ef15))
* add comprehensive stories for Icon component and update documentation ([291af6b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/291af6b3069011ad5edbec21f222947e342b71fc))
* add comprehensive stories for IconButton component and mark as completed in progress ([4241a4f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4241a4fa2ebfc60f83d8b47827c7e6fdc5f8a045))
* add comprehensive stories for IllustrationBlob component and enhance dynamic import handling ([1dea48d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1dea48d393653f7ed4a27c5676ff9b1c8cb5e828))
* add comprehensive stories for IllustrationBlob component and enhance dynamic import handling ([8d13c9a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8d13c9ac75ae089889982525219bf93663c240ce))
* add comprehensive stories for ImgLoader component and improve title/description handling ([e2e9322](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e2e9322c845d60b2bccf58f276dda654b46a2fda))
* add comprehensive stories for ImgWithLoader component and mark as completed in progress ([5b8b9a2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5b8b9a2b50437b9c7458197fd26b3e15b3876dc8))
* add comprehensive stories for InfoBox component ([f0eb6fa](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f0eb6fa83dc6f53b8addc3ba5782460802b0801b))
* add comprehensive stories for Input component validations and reorganize story structure ([73bf5b1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/73bf5b1b710d343201ae2c7c03ac978cca173b62))
* add comprehensive stories for Label component and enhance testability ([9ef1998](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9ef19985bc0ffe2a4591feaa655a6069d9dbb8b9))
* add comprehensive stories for LineAlert and Link components ([8cf619c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8cf619c01caa8be3669ed19d335092f3dbcef0a7))
* add comprehensive stories for LinkConditional and List components ([9c535b3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9c535b3ee2886fea4e4d78751f41893c8da773bd))
* add play functions to InfoBox stories for improved testability ([ba5a97c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ba5a97c113fe1a1adb7eddfb7c339b0beb117a4e))
* add play functions to InfoBox stories for improved testability ([9595d2d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9595d2dcecab82d12ff023fe490ba6fc75ffa0e4))
* add stories for FadeCarouselAuto component with variations (Default, WithGap, WithSpeed, WithInterval, CustomProps) ([5e83d57](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5e83d578636e8c466ff36a30e37e1e42ab7b76b8))
* enhance ESLint configuration with additional plugins and stricter rules ([093f119](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/093f1194acd6d925cdfdded960f8f53716554862))
* enhance Icon component with new stories and color parsing logic ([0a2eecc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0a2eecc8a7af6bc8ea574ea18112bc7f88cda6c4))
* remove ResellerLogo ([cf0c923](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/cf0c923f2589bf4b7ee47d8b83ea675fb0e08e7a))


### Bug Fixes

* lint issues ([c1411bf](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c1411bf9fbe83caef2bde85c747b1c8dc5b714a1))
* **Slider:** component is not positioning right because of the padding, removed for small version the margin set to thumbs ([5635a0b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5635a0b201253b0a2b05149245a890c6587aabec))
* type definitions ([0ec60cc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0ec60cc50dd7b6b5a88c5b38d60f9264a81736f1)), closes [#VAN-5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-5)
* types for event handler ([376c3c2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/376c3c2b2a0427759ee2291015bf90e3d658ccf8)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* update `ai` status colors in `status-badge-get-colors-based-on-status.ts` ([89ed4c0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/89ed4c06e7f899533b968146e4ed8791374f9f88))
* update testIcons in IconButton stories to replace 'heart' with 'home' icon ([70f6e88](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/70f6e8883b61efadee95e2424a10f33a06cf2064))

### [0.1.69](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.69%0Dv0.1.68#diff) (2025-10-14)


### Features

* add stories for Drawer component with variations (Default, WithCloseButton, WithZIndex, WithHideBackdrop) ([b3e3872](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b3e38720934e9036899b345c45aaa8322a2ad561))
* add stories for FadeCarouselAuto component with variations (Default, WithGap, WithSpeed, WithInterval, CustomProps) ([ac408c1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ac408c1247ae058a647aac55961ec3e6584ed0fe))
* add stories for FadeCarouselAuto component with variations (Default, WithGap, WithSpeed, WithInterval, CustomProps) ([8d09665](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8d096654045d4d5845d47464e010313dd68b775e))
* add stories for FadeCarouselAuto component with variations (Default, WithGap, WithSpeed, WithInterval, CustomProps) ([70a5bfb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/70a5bfb28958186d6f41b7e3cafd5a36dbe7fef8))


### Bug Fixes

* **Slider:** The slider thumbs are vertically misaligned with the track ([5eb0f59](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5eb0f59e4de392018c3e03d9d9bdeae7c8c715b4)), closes [#VAN-9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-9)

### [0.1.68](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.68%0Dv0.1.67#diff) (2025-10-14)


### Features

* add modal usage documentation and integrate description into storybook ([5bd9ef7](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5bd9ef7b4f57df0f9d91bdd81a2d72cf5ed16c30))
* add stories for AutocompleteWithAnchor and CheckBox components ([7f47947](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7f4794790e0b3b914e31fa392b17ebf3725cdfaa))
* add stories for Avatar and AutocompleteWithAnchor components ([0c26132](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0c2613243a2f97931cff2f7bf887cb9c6b667a87))
* add stories for AvatarCheckbox component ([13ad4a6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/13ad4a6717e6654d11b8166ad0e00977c9a4aa56))
* add stories for AvatarStack component ([12ebcc6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/12ebcc6b970d72346530877643b8d0e4ace1d755))
* add stories for BigAssEditModal with custom bodyClassName and testId configurations ([64d330c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/64d330ce20668c0496f27603289afdbd4d52dc91))
* add stories for Button component variations ([44aea66](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/44aea668ff81ed7d9fa8822777a41180239ec78f))
* add stories for ClipboardText and Collapse components ([b1a8341](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b1a83417e2b37ae5ac394ac06eee589cd32e068c))
* add stories for ClipboardText and Collapse components ([cc4b18c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/cc4b18cef11862dfd4fc35ee3da74ef7efd3ce7e))
* add stories for DateRange, DateRangeInput, and DateTimePicker components with variations and helper configurations ([00abe22](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/00abe223817a8b9246600250ea42a9c864749f27))
* add stories for Divider, DocumentDisplay, and DocumentUpload components with variations and interactions ([efa6b99](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/efa6b99c31448569df10765511fb372fb1256a7e))
* add stories for Divider, DocumentDisplay, and DocumentUpload components with variations and interactions ([74ec98c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/74ec98c775bf32b12317e07b1f11317a420fb430))
* add stories for Drawer component with variations (Default, WithCloseButton, WithZIndex, WithHideBackdrop) ([35a9075](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/35a9075f83e822bcd30c8ba9b56afdd27466164d))
* add stories for Drawer component with variations (Default, WithCloseButton, WithZIndex, WithHideBackdrop) ([7a0e6ea](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7a0e6ea8678afcd402fb14febd0964c1087a4fc1))
* add stories for EditModal component with various configurations ([3ee2e9a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3ee2e9a584cec3e6faec91709a58c3caf6dd7340))
* add stories for ImplementDetailsModal with variations (Default, WithData, WithoutData) ([dd6353d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/dd6353d4430d3e13d6d84ea5167dc70713bb1194))
* add stories for MultiSelectDrawer and TextEditDrawer components ([0b38b25](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0b38b25384c66fe27b6797197957755265390d87))
* add stories for PhotoCarouselModal with variations (Default, SingleImage, WithDefaultItem) and helper configurations ([edb0467](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/edb04674433df8f06c4795a2d42bb317669182af))
* add stories for PhotoCarouselModal with variations (Default, SingleImage, WithDefaultItem) and helper configurations ([08d3c76](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/08d3c7664be7e9b1637678cfd265b92d9e2e4733))
* add stories for TestModal with default configuration and interactions ([8e2aee8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8e2aee84cc87c3ca976a2dbfb37413aee2a2b138))
* add testId prop to AreaChart component and update BigLegend stories ([293fbbd](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/293fbbdf7c4da6f938452c5ef9a8f1587cc5e7e5))
* add testId prop to CreditCard component and update ComponentContainer stories ([e586cff](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e586cffaa10ae0cafbd90ca74968b2019271eacb))
* enhance chart components with CSS variable resolution and add showcase stories ([f17144f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f17144fe4b8cc9a8a86db820ddd5755067ec4dd1))


### Bug Fixes

* **HSBChart:** Incorrect text color in HSBChart custom tooltip ([778146e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/778146e982b1924708a042ec070d886b5ffb5c01)), closes [#VAN-11](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-11)
* remove unused import from Default.story.tsx ([14a6716](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/14a671645e4c79f4d4d0d7f75cbc944520ee4a5f))
* **Tab:** Tabs component displays labels in uppercase by default ([23319e8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/23319e86c2cefd218b218edd9b1644d3d70f5f03)), closes [#VAN-10](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-10)
* **Text:** Text Component — HTML Rendering Issue in Non-Translated Mode ([e6615c5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e6615c50da92dfa211b74668adf8531ade79c520)), closes [#VAN-8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-8)

### [0.1.67](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.67%0Dv0.1.66#diff) (2025-10-06)


### Features

* add modal usage documentation and integrate description into storybook ([8a0918e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8a0918eee06b8deaa4958f358df82e338cde9649))

### [0.1.66](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.66%0Dv0.1.65#diff) (2025-10-06)


### Features

* add stories for AnimatedSwitchConditional component with various animations and conditions ([46b8403](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/46b8403329641b73edfefc598e868cbe01a9749a))
* add stories for AnimatedSwitchConditional component with various animations and conditions ([30f43cb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/30f43cb642ca72b35696620e29de7be2da72fad8))
* add stories for ArcGauge component with various configurations ([f3e3412](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f3e3412ecf553ace7adc089d6870a86f21f4dda4))
* add stories for AssetPreloader component with various asset preloading scenarios ([a622885](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a622885be7b59cc7c1712191c79bf1f09255dd53))
* implement modal cleanup and management with new context and service ([0c57c85](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0c57c857d4ca4d3e2f686859b94b8e936c8e8cfd))
* mark Autocomplete component as completed in progress documentation ([8e03d46](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/8e03d46ff6333c5927f83f62346ac10b620f79d2))
* mark Autocomplete component as completed in progress documentation ([d5fab1a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d5fab1aebdbe799a0160b710f71d4a40809d4992))

### [0.1.65](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.65%0Dv0.1.64#diff) (2025-10-01)


### Features

* add ActionCard stories with various configurations and mock actions ([3ace9be](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3ace9be8b0594457d93bac53e31473ab8a561933))
* add Alert component stories with various message types and update documentation ([72c1e30](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/72c1e301a42952a8ebe79655a20b0c2dc249bd20))
* add repository overview and storybook organization guidelines and updated tabs tests ([c1d8905](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c1d8905f4d6e5b03077045b0dac2bee35fc4c68f))
* add stories for AIAssistant and AiGlow components with various configurations ([129c1ce](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/129c1cea92028264c3f9b63a15a4ada511b616bd))
* add stories for AIOrb component with various states and sizes ([3c4ece7](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3c4ece7a5e1509bdf2c502f3b83cbe3dd500c6fa))
* add stories for AnimatedConditional component with various configurations ([1fe8ec5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1fe8ec51e8658eb4d32bcf5340814ff524a31f0a))
* add story files for BigLegendItem component with various configurations and tests ([1a32943](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1a329434aa4bb412be8d1daba4f59e2a80496138))
* add story tests for various input types including number, password, and themed inputs ([04563f5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/04563f5241c7993505700093fc2500066df60b16))
* add Story type annotations to text component stories for improved type safety ([49ffb15](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/49ffb1566a5a8951062300aef7859be548bb5b19))
* add TimePicker stories with improved structure and testing utilities ([5020bb9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5020bb918509fa6014c468e4fd631adc6185b0df))
* add validation stories for credit card, SSN, zip code, IP address, MAC address, hex color, username, password strength, slug, unicode, multi-byte character counting, RTL languages, mixed scripts, emoji, diacritics, range, search, telephone, and URL inputs ([0ff2ab8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0ff2ab88b5cd551e0db903e87b8e020c1834998f))
* added missing exports ([d8d28be](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d8d28beeebfe956789c1d728864a359552bac4ca))
* comment out ColorPicker interaction tests for refactoring ([1cc4387](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1cc438754c61e37a2a34f76c9f8fb2b16d4e3192))
* comment out DatePicker interactions in showcase stories for refactoring ([58de7ec](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/58de7ecef0c7431bd9442efc638a89bfb014526d))
* enhance ActionBar stories with new message and footer templates ([286321e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/286321ead5d5b2325d02e8beac6e3f97cabfbca0))
* enhance Tab component stories with Story type imports and consistent export patterns ([c37c08a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c37c08a3c31b57395622533a080b01a3fdabfb8b))
* enhance ToggleButton component and stories with testId attributes for improved testing ([21c0e4a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/21c0e4af9ba7f5c7bbc5dc328992cfc3e84dd98d))
* enhance validation testing stories and improve input handling in test helpers ([6699988](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6699988d4df9fa57ae57ef3a25310ccde742120c))
* enhance validation tests by improving error handling and input scenarios ([a8c9eae](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a8c9eae3db3953f2bdcd3511bd1e772ab75d1b20))
* refactor ActionBar stories for improved structure and reusability ([e01ceef](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e01ceef4cdd5c572e1c64549edcc80289844977c))
* refactor ActionBar stories for improved structure and reusability ([67ddb41](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/67ddb41efcb89ac1f26bab994206f1520d370fc2))
* refactor Divider stories for improved structure and reusability ([48cf48d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/48cf48d4663fadafc165de9311c6e9ad675ee3af))
* refactor Divider stories for improved structure and reusability ([5bccf90](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5bccf903885952ddc5f493146641da08a17009e8))
* refactor FormControl stories for improved structure and reusability ([9101072](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9101072f39e672b97e21ab01659bd6f5898c85c9))
* refactor Label stories for improved structure and reusability ([b25f7f9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b25f7f9f2a726102db92169d595b5f393bd75be2))
* refactor Loader stories for improved structure and testability ([131877c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/131877cb86362817fbddd41f361186ee88d2592d))
* refactor RadioButton stories for improved structure and reusability ([ae6b4c3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ae6b4c393c5765bfe0f9b59a44c8b23c00835610))
* refactor RadioButton stories for improved structure and reusability ([61cb80b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/61cb80b10f8276a8e16bb502324dfa6df7b0cec1))
* refactor story imports to use screen for improved consistency ([e0e40fe](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e0e40fe31721efc3c8c28bf1427e30247010dd63))
* refactor TabPanel stories and enhance accessibility with role attributes ([d796d32](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d796d3289519536f1066e5a20f643d5e68a9defd))
* refactor TagList stories for improved structure and reusability ([d4fbec6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d4fbec6db95d56d8e24b719813da5ef79218ca25))
* refactor ToggleButton and stories for improved structure and clarity ([437aeef](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/437aeefb5d09b4c382b4f5120265ce5a088ccef2))
* refactor ToggleButtonGroup stories for improved organization and clarity ([ce72eea](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ce72eeaa17f4544d5489213fbf63a50afed55e97))
* removed PaymentModal component and PaymentModal export in index ([447445f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/447445feadf51ad6407e3b46d474dc58e26ebd25))
* standardize Accordion stories structure and improve test coverage ([0d0dfed](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0d0dfeda4e74f68474b9d3755a23154f89a19532))
* update BigLegend component and stories for improved data accuracy and rendering logic ([6e999c0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6e999c0cb8e6d9d742548f91d82dd47a6326eeff))
* update BigLegend component and stories for improved data accuracy and rendering logic ([5e58f8a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/5e58f8a11e0858ec89b2171dc2d2be491dbec46a))
* update DateRange component and stories for improved testability and structure ([234bcf9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/234bcf9efb6eecd787f84324ce7ccf1f454ce23b))
* update DateRange component and stories for improved testability and structure ([4c438d8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4c438d803f76ab87ec0329e82a42b44f1c9129ce))
* update package.json to simplify test:ui command and manage dependencies ([84aedcb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/84aedcba554e269a76c0438265aa12222d6f23e5))
* update storybook organization guidelines and enhance text component stories with balanced text tests ([b7601e5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b7601e5be3fb93447396cbeb332f12beebf810b0))
* update Tabs stories to use waitFor for improved async handling and enhance icon tests ([559e8c0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/559e8c0f92d7aa05541678e36a69ab2245d82009))
* update Tabs stories to use waitFor for improved async handling and enhance icon tests ([d2a4096](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d2a40961d63310bb2d15aab62f8876f71f9125f9))


### Bug Fixes

* test failures for AnimatedConditional and AiAssistant ([230bdd9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/230bdd95438e52f2b2aab8bb6ce25d0a1d6211ea))

### [0.1.64](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.64%0Dv0.1.63#diff) (2025-09-25)

### [0.1.63](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.63%0Dv0.1.62#diff) (2025-09-25)


### Features

* add ensure-index-es script to generate index.es.js from src/index.ts ([bf6bed4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/bf6bed4c3603c4246c701ce56a8d7ba1b9885f68))

### [0.1.62](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.62%0Dv0.1.61#diff) (2025-09-24)

### [0.1.61](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.61%0Dv0.1.60#diff) (2025-09-24)

### [0.1.60](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.60%0Dv0.1.59#diff) (2025-09-24)

### [0.1.59](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.59%0Dv0.1.58#diff) (2025-09-24)

### [0.1.58](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.58%0Dv0.1.57#diff) (2025-09-24)


### Features

* exported all vanguard components used in rc-webapp for library import and added customizations and differences from rc-webapp to rc-webapp-vanguard ([a4e0c1a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a4e0c1a8a876b0dc4f2a55b422226f036ce2161c))

### [0.1.57](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.57%0Dv0.1.56#diff) (2025-09-24)


### Features

* add button demo story ([39883db](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/39883db895d3bc235c45b2c58313ac9bc16059bd))
* add story for hover state of button ([6161c20](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6161c2021878e957ab59d3df09ee6a65779f0cc5))
* add Storybook stories for Textarea component with various props ([ecbbaa4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ecbbaa41c37e6f8d025df3788e50fd18c2de5209))
* button storybook documentation and tests ([1a4a2fd](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1a4a2fd13ba8b15d39b6e1c0aa006a137caf2f53)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* documentation and types ([3296334](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/32963345af886cd2da39eb6cc20c7731361654f1)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* enhance accessibility and extend props for Text component ([fed87a6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/fed87a6bae956990298c6ccc779aea248f359582))
* improve testing for See More and Textarea components ([69e811b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/69e811beaec9895dee5856916064f3f8c5908e9b))
* muted button ([bdcefe5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/bdcefe567d4122ea546bfe071cc72b09bc1de2e6))
* remove deprecated button sizes ([3b304dc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3b304dc919270786d852f61c219feb28485a84aa)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* remove transparent button ([acd20d0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/acd20d0c9f4d8ba8df55c12ef8a50d88bc288edc)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* UI tweaks ([fbb2ea4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/fbb2ea439786d42d5b5510ccc78ee1151973285b)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)


### Bug Fixes

* button styles ([12c6e90](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/12c6e90c6b0153ccbf4f47508e37417cced55985))
* disabled button icon color ([c8144e2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c8144e2e6c6f1391df89bc2e1074006b08578d62)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)
* disabled state ([ffa726e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ffa726e56814272b7aa6177a7c01a2e67d34d4a5))
* missing roboto font ([00f891f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/00f891f610ee2cc2505ebf72d5fb6c4aaf3f1fd8)), closes [#VAN-2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/VAN-2)

### [0.1.56](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.56%0Dv0.1.55#diff) (2025-09-16)

### [0.1.55](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.55%0Dv0.1.54#diff) (2025-09-16)

### [0.1.54](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.54%0Dv0.1.53#diff) (2025-09-16)


### Features

* add ModalRootReducer and SnackbarRoot exports to index ([21cb5a5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/21cb5a59cf59b9841cd4804b57dfc46f2a75d0a1))
* add new story files and default exports for various components ([acc9568](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/acc9568a3aaa34eddb750a56fd96c0233529e12f))
* update ColorPicker stories to use 'color' prop and improve import paths ([024c81c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/024c81c1b00b94e08d24e538c636d3385f4b7aaa))

### [0.1.53](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.53%0Dv0.1.51#diff) (2025-09-12)


### Features

* add hex color validation and normalization functions; implement in ColorPicker component ([3436ccc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3436ccc0982221c5c36d7840653014e5a1d5f8c4))
* add input components with validation and update showcase stories ([f64bc62](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f64bc62e4dceafad9082a176e2c57258c6276c63))
* add showcase form component with integrated ColorPicker and validation tests ([49b1c42](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/49b1c42624223345ef1b3292f883d8ab734fc49e))
* add showcase form component with integrated ColorPicker and validation tests ([16d923d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/16d923db264d69c9802698380b849fcf5d4f6b62))
* add tests for white color input in ColorPicker; validate hex normalization ([ae3d28c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ae3d28c66ed5c1113942debf316a40dcc58b7518))
* add validation stories for ColorPicker and Input components ([fc34ad6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/fc34ad664ff5c63d75c11c9f28d7a8d67ff8e127))
* better expose for Tabs ([d28ee74](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d28ee742ecdfc8b01569d8b0c449ab1bbc24f2d8))
* **Button:** refactor Storybook demos with comprehensive helper utilities ([07caff1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/07caff15dbbe91fdfc30be4f8e4a007d45a6f01d))
* configure Storybook testing with selective test execution ([f4d8be6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f4d8be6dacbe18ae4ca3c818772ddc9d06964146))
* enable automatic hex color validation in ColorPicker and update related stories ([ed0fb7f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ed0fb7fe1e26f7f6ae4637aac9b40578b6511422))
* enhance ColorPicker and Form components with improved state management and validation tracking ([917d0be](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/917d0be7708b3124e339f23814859d4ccb50dcd7))
* enhance ColorPicker component with Form context support and refactor InputBase integration ([d9b1627](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d9b162740aaa0ab9460e96252380362639ef5388))
* enhance vitest configuration with path aliases for improved module resolution ([7ef5da4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7ef5da40fa49944cfbb60322e684eedab20db3c4))
* expand Storybook coverage and enhance testing infrastructure ([1fd0551](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1fd0551da6529f2dd8907fcbf2615e408b91642b))
* expand Storybook coverage and enhance testing infrastructure ([4dcf960](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4dcf960a274aa5248194c958869eece3579a220a))
* implement hex color validation in ColorPicker and InputBase components ([2392116](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/23921162ec8fe5fc2b069b06c26b846447f8d492))
* replace InputDate with DatePicker component and update related tests and stories ([dd7d98c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/dd7d98caf1e22198091a68227fdea66766293ce0))
* update ColorPicker component to use color prop; enhance validation and styling ([11ea4cb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/11ea4cbfb8ea19b23e0cb2ee7dbc5a00edded6ed))


### Bug Fixes

* improve hex color validation error message; add spacing in isValidHexColor function ([2680097](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/26800973cc66e2f8dba93985086f0bbbf424acaa))
* update hex validation error message for clarity and guidance ([2aa8837](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/2aa8837a6c28c84726995be40a0339cdf4cdcce1))
* update hex validation error messages to use centralized error keys for consistency ([251884f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/251884fe5186ebe3be779a8f42c46931877d0529))

### [0.1.52](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.52%0Dv0.1.51#diff) (2025-09-10)


### Features

* add hex color validation and normalization functions; implement in ColorPicker component ([3436ccc](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3436ccc0982221c5c36d7840653014e5a1d5f8c4))
* better expose for Tabs ([d28ee74](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d28ee742ecdfc8b01569d8b0c449ab1bbc24f2d8))
* **Button:** refactor Storybook demos with comprehensive helper utilities ([07caff1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/07caff15dbbe91fdfc30be4f8e4a007d45a6f01d))
* configure Storybook testing with selective test execution ([f4d8be6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f4d8be6dacbe18ae4ca3c818772ddc9d06964146))
* enhance vitest configuration with path aliases for improved module resolution ([7ef5da4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7ef5da40fa49944cfbb60322e684eedab20db3c4))
* expand Storybook coverage and enhance testing infrastructure ([1fd0551](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1fd0551da6529f2dd8907fcbf2615e408b91642b))
* expand Storybook coverage and enhance testing infrastructure ([4dcf960](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4dcf960a274aa5248194c958869eece3579a220a))

### [0.1.51](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.51%0Dv0.1.50#diff) (2025-09-02)


### Features

* implement static analysis system for dynamic import optimization ([c63c7da](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c63c7da96fe82607cbfa0c62724fed42c28d4fc9))

### [0.1.50](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.50%0Dv0.1.49#diff) (2025-09-02)

### [0.1.49](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.49%0Dv0.1.48#diff) (2025-09-01)

### [0.1.48](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.48%0Dv0.1.47#diff) (2025-09-01)


### Features

* **cli:** add rebuild command to force postinstall build ([4320699](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4320699b85e067ba09980383e8409546adcc2ea3))

### [0.1.47](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.47%0Dv0.1.46#diff) (2025-09-01)

### [0.1.46](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.46%0Dv0.1.45#diff) (2025-09-01)


### Features

* implement intelligent asset cleanup system based on .vanguardrc configuration ([2e7768d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/2e7768d9957d9c804b0b7e0cfbc3166b0ae0ea64))

### [0.1.45](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.45%0Dv0.1.44#diff) (2025-08-29)

### [0.1.44](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.44%0Dv0.1.43#diff) (2025-08-29)

### [0.1.43](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.43%0Dv0.1.42#diff) (2025-08-29)

### 0.1.42 (2025-08-29)

### [0.1.41](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.41%0Dv0.1.40#diff) (2025-08-27)

### [0.1.40](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.40%0Dv0.1.39#diff) (2025-08-26)

### [0.1.39](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.39%0Dv0.1.38#diff) (2025-08-26)

### [0.1.38](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.38%0Dv0.1.37#diff) (2025-08-26)


### Features

* enhance icon asset analysis with specific icon extraction ([6c7f921](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/6c7f9215cd8b81661178068ceda2184931cd159b))

### [0.1.37](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.37%0Dv0.1.36#diff) (2025-08-22)

### 0.1.36 (2025-08-22)

### 0.1.36 (2025-08-22)

### [0.1.35](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.35%0Dv0.1.34#diff) (2025-08-20)


### Bug Fixes

* implement component-based asset filtering for selective builds ([7e2ec7c](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7e2ec7cef253b046874fe7786bd425d25108390a))

### [0.1.34](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.34%0Dv0.1.33#diff) (2025-08-20)


### Features

* improve exports for some components ([e5b2c61](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/e5b2c6165e54e332f2dd6caf80d5cbf26a4649e8))

### [0.1.33](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.33%0Dv0.1.32#diff) (2025-08-20)


### Features

* expose AvatarIconMap ([9860ef8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9860ef89232179523d9346320dc8afe1246cecd8))

### [0.1.32](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.32%0Dv0.1.31#diff) (2025-08-20)


### Features

* implement comprehensive asset optimization system ([0e15406](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0e15406b626d8c24daeed07ec00555585a892fc3))

### [0.1.31](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.31%0Dv0.1.30#diff) (2025-08-19)

### [0.1.30](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.30%0Dv0.1.29#diff) (2025-08-19)

### [0.1.29](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.29%0Dv0.1.28#diff) (2025-08-19)

### [0.1.28](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.28%0Dv0.1.27#diff) (2025-08-19)


### Features

* implement selective component installation system ([3a0a8bf](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3a0a8bfa64ef44b22e2b0416271edbc978da58a9))

### [0.1.27](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.27%0Dv0.1.26#diff) (2025-08-19)


### Features

* **AiGlow:** enhance component with configurable border radius and improved stories ([94ba845](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/94ba845e792daf5eb3c771ea17a5d780eab39e17))
* enhance theming system and improve code formatting ([c819825](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c819825a10a69f2adc84cf0cbc04198af0c1a7e2))

### [0.1.26](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.26%0Dv0.1.25#diff) (2025-08-18)


### Features

* moved to TS-go as a primary build tool ([ebb0d04](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ebb0d04d42f07c35673fab329e858f584be9151d))
* upgrade Storybook to v9.1.2 and improve test infrastructure ([0852da7](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0852da79952eb59f05f0ee5a9081328906ea582f))


### Bug Fixes

* **InputBase:** Add type assertion and update form config import ([c9c1944](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/c9c1944767e46bddd3cfe3a6d7aaf813296bb6db))
* **InputBase:** Add type assertion and update form config import ([4db5e0d](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/4db5e0dfadacbaf0e46c8259194cf11dccbc7c4d))

### [0.1.25](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.25%0Dv0.1.24#diff) (2025-08-14)

### [0.1.24](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.24%0Dv0.1.23#diff) (2025-08-13)

### [0.1.23](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.23%0Dv0.1.22#diff) (2025-08-13)

### [0.1.22](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.22%0Dv0.1.21#diff) (2025-08-13)


### Features

* enhance Storybook configuration and add input utility for testing ([3b4e1bb](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/3b4e1bbbbb1b66b7778fa83651983306db95ec1d))

### [0.1.21](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.21%0Dv0.1.20#diff) (2025-08-12)


### Features

* changes to npm packages ([a8911e8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a8911e859204349a23839a7695ca644ea67162b8))
* refactor ModalRoot and use-get-modals for improved state management and add locale support in DateTimePicker ([34fbb37](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/34fbb374dd13647d7fc174c5fbc25c16a7c9f872))
* resolve errors on the app ([b1c91ea](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b1c91ea95e295c5f748be1dc5cb7fb8d99f99e35))
* update npm packages and fix storybook issues ([7d3688b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/7d3688b1c4b842c6b2c4ecd2fae6a61cb37e5369))


### Bug Fixes

* limit drawer size to the width of the screen ([bad4b62](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/bad4b6273da622e2d1a398c1d0e01c1addb770a7)), closes [#BUF-2913](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/issues/BUF-2913)

### [0.1.20](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.20%0Dv0.1.19#diff) (2025-08-12)


### Features

* change from rc-webapp ([07e4610](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/07e46104e30dd0d54e91174a283b8c47ff9043f9))
* updated InfoBox component as in webapp ([d80a038](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/d80a038995d793c56ac222135ff1179e52465879))
* updated Tab and Tabs component as in webapp ([f81e930](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f81e930bc006dec606d1f3a872f6f224ef3054a1))

### [0.1.19](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.19%0Dv0.1.18#diff) (2025-02-06)

### [0.1.18](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.18%0Dv0.1.17#diff) (2025-02-06)

### [0.1.17](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.17%0Dv0.1.16#diff) (2025-02-06)

### [0.1.16](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.16%0Dv0.1.15#diff) (2025-02-06)

### [0.1.15](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.15%0Dv0.1.14#diff) (2025-02-06)

### [0.1.14](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.14%0Dv0.1.13#diff) (2025-02-05)

### [0.1.13](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.13%0Dv0.1.12#diff) (2025-02-05)

### [0.1.12](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.12%0Dv0.1.11#diff) (2025-02-05)

### [0.1.11](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.11%0Dv0.1.10#diff) (2025-02-05)

### [0.1.10](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.10%0Dv0.1.9#diff) (2025-02-05)

### [0.1.9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.9%0Dv0.1.8#diff) (2025-02-05)

### [0.1.8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.8%0Dv0.1.7#diff) (2025-02-05)

### [0.1.7](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.7%0Dv0.1.6#diff) (2025-02-05)

### [0.1.6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.6%0Dv0.1.5#diff) (2025-02-05)

### [0.1.5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.5%0Dv0.1.4#diff) (2025-02-05)

### [0.1.3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.3%0Dv0.1.2#diff) (2025-02-03)

### [0.1.4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.4%0Dv0.1.2#diff) (2025-02-03)

### [0.1.3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.3%0Dv0.1.2#diff) (2025-02-03)

### [0.1.2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.2%0Dv0.1.1#diff) (2025-02-03)


### Features

* add AIBudgetEnd to index.ts export ([cec7c5a](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/cec7c5a59af01fb5b0b679a6e33cf31d1bda9318))

### [0.1.1](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.1%0Dv0.1.0#diff) (2025-02-03)


### Features

* add Styled SVG to index.ts export ([94bc032](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/94bc0326680b9e27c634159fbfaabc7ae7bacb77))

## [0.1.0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.1.0%0Dv0.0.104#diff) (2025-02-03)


### ⚠ BREAKING CHANGES

* testing the conventional commit

### Features

* testing the conventional commit ([616e7c8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/616e7c823b7c7baf99d8ba8fb6369050bbb2a935))

### [0.0.104](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.104%0Dv0.0.103#diff) (2025-02-03)


### Features

* testing the convetional commits ([43b9610](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/43b9610c31e414ceb453985183454adefcb78775))

### [0.0.103](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.103%0Dv0.0.102#diff) (2025-02-03)


### Bug Fixes

* fix library build process ([ae55ef2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/ae55ef26faa45298be16f7f90f6ff21f954e8772))

### [0.0.102](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.102%0Dv0.0.101#diff) (2025-02-03)

### [0.0.101](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.101%0Dv0.0.100#diff) (2025-02-03)

### [0.0.100](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.100%0Dv0.0.99#diff) (2025-01-16)

### [0.0.99](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.99%0Dv0.0.98#diff) (2025-01-16)

### [0.0.98](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.98%0Dv0.0.97#diff) (2025-01-16)

### [0.0.97](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.97%0Dv0.0.96#diff) (2025-01-16)

### [0.0.96](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.96%0Dv0.0.95#diff) (2025-01-15)

### [0.0.95](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.95%0Dv0.0.94#diff) (2025-01-08)

### [0.0.94](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.94%0Dv0.0.93#diff) (2025-01-06)

### [0.0.93](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.93%0Dv0.0.92#diff) (2025-01-06)

### [0.0.92](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.92%0Dv0.0.91#diff) (2025-01-06)

### [0.0.91](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.91%0Dv0.0.90#diff) (2025-01-05)

### [0.0.90](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.90%0Dv0.0.89#diff) (2025-01-05)

### [0.0.89](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.89%0Dv0.0.88#diff) (2025-01-05)

### [0.0.88](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.88%0Dv0.0.87#diff) (2025-01-04)

### [0.0.87](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.87%0Dv0.0.86#diff) (2025-01-04)

### [0.0.86](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.86%0Dv0.0.85#diff) (2025-01-03)

### [0.0.85](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.85%0Dv0.0.84#diff) (2025-01-03)

### [0.0.84](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.84%0Dv0.0.83#diff) (2025-01-02)

### [0.0.83](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.83%0Dv0.0.82#diff) (2025-01-02)

### [0.0.82](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.82%0Dv0.0.81#diff) (2025-01-02)

### [0.0.81](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.81%0Dv0.0.80#diff) (2025-01-02)

### [0.0.80](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.80%0Dv0.0.79#diff) (2025-01-02)

### [0.0.79](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.79%0Dv0.0.78#diff) (2025-01-01)

### [0.0.78](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.78%0Dv0.0.77#diff) (2025-01-01)

### [0.0.77](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.77%0Dv0.0.76#diff) (2025-01-01)

### [0.0.76](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.76%0Dv0.0.75#diff) (2025-01-01)

### [0.0.75](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.75%0Dv0.0.74#diff) (2025-01-01)

### [0.0.74](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.74%0Dv0.0.73#diff) (2025-01-01)

### [0.0.73](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.73%0Dv0.0.72#diff) (2024-12-23)

### [0.0.72](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.72%0Dv0.0.71#diff) (2024-12-23)

### [0.0.71](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.71%0Dv0.0.70#diff) (2024-12-23)

### [0.0.70](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.70%0Dv0.0.69#diff) (2024-12-23)

### [0.0.69](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.69%0Dv0.0.68#diff) (2024-12-23)

### [0.0.68](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.68%0Dv0.0.67#diff) (2024-12-23)

### [0.0.67](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.67%0Dv0.0.66#diff) (2024-12-23)

### [0.0.66](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.66%0Dv0.0.65#diff) (2024-12-23)

### [0.0.65](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.65%0Dv0.0.64#diff) (2024-12-23)

### [0.0.63](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.63%0Dv0.0.62#diff) (2024-12-23)

### [0.0.62](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.62%0Dv0.0.61#diff) (2024-12-22)

### [0.0.61](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.61%0Dv0.0.60#diff) (2024-12-22)

### [0.0.60](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.60%0Dv0.0.59#diff) (2024-12-22)

### [0.0.59](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.59%0Dv0.0.58#diff) (2024-12-22)

### [0.0.58](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.58%0Dv0.0.57#diff) (2024-12-22)

### [0.0.57](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.57%0Dv0.0.56#diff) (2024-12-21)

### [0.0.56](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.56%0Dv0.0.55#diff) (2024-12-21)

### [0.0.55](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.55%0Dv0.0.54#diff) (2024-12-20)

### [0.0.54](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.54%0Dv0.0.53#diff) (2024-12-20)

### [0.0.53](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.53%0Dv0.0.52#diff) (2024-12-20)

### [0.0.52](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.52%0Dv0.0.51#diff) (2024-12-20)

### [0.0.51](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.51%0Dv0.0.50#diff) (2024-12-20)

### [0.0.50](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.50%0Dv0.0.49#diff) (2024-12-19)

### [0.0.49](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.49%0Dv0.0.48#diff) (2024-12-18)

### [0.0.48](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.48%0Dv0.0.47#diff) (2024-12-17)

### [0.0.47](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.47%0Dv0.0.46#diff) (2024-12-16)

### [0.0.46](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.46%0Dv0.0.45#diff) (2024-12-16)

### [0.0.45](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.45%0Dv0.0.44#diff) (2024-12-13)

### [0.0.44](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.44%0Dv0.0.43#diff) (2024-12-13)

### [0.0.43](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.43%0Dv0.0.42#diff) (2024-12-13)

### [0.0.42](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.42%0Dv0.0.41#diff) (2024-12-13)


### Bug Fixes

* alias on generate typings ([9db047f](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/9db047f32b9b3e7444c6064a27888d81ffca1d72))

### [0.0.41](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.41%0Dv0.0.40#diff) (2024-12-13)

### [0.0.40](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.40%0Dv0.0.39#diff) (2024-12-13)

### [0.0.39](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.39%0Dv0.0.38#diff) (2024-12-13)


### Features

* exported Form from vanguard ([db40d12](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/db40d1281687475677a088ff6434a4cedd386907))

### [0.0.38](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.38%0Dv0.0.37#diff) (2024-12-13)

### [0.0.37](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.37%0Dv0.0.36#diff) (2024-12-13)

### [0.0.36](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.36%0Dv0.0.35#diff) (2024-12-13)


### Features

* migrated redux to peer dependency and synced version with main app ([b7f39a2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/b7f39a2a66ae58f15c92f7cef81d2e481ae708ef))

### [0.0.35](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.35%0Dv0.0.34#diff) (2024-12-13)

### [0.0.34](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.34%0Dv0.0.33#diff) (2024-12-12)

### [0.0.33](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.33%0Dv0.0.32#diff) (2024-12-12)

### [0.0.32](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.32%0Dv0.0.31#diff) (2024-12-12)

### [0.0.31](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.31%0Dv0.0.30#diff) (2024-12-12)

### [0.0.30](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.30%0Dv0.0.29#diff) (2024-12-12)

### [0.0.29](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.29%0Dv0.0.28#diff) (2024-12-12)

### [0.0.28](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.28%0Dv0.0.27#diff) (2024-12-12)

### [0.0.27](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.27%0Dv0.0.26#diff) (2024-12-12)

### [0.0.26](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.26%0Dv0.0.25#diff) (2024-12-12)

### [0.0.25](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.25%0Dv0.0.24#diff) (2024-12-12)

### [0.0.24](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.24%0Dv0.0.23#diff) (2024-12-12)

### [0.0.23](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.23%0Dv0.0.22#diff) (2024-12-12)

### [0.0.22](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.22%0Dv0.0.21#diff) (2024-12-12)

### [0.0.21](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.21%0Dv0.0.20#diff) (2024-12-12)

### [0.0.20](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.20%0Dv0.0.19#diff) (2024-12-12)

### [0.0.19](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.19%0Dv0.0.18#diff) (2024-12-12)

### [0.0.18](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.18%0Dv0.0.17#diff) (2024-12-12)

### [0.0.17](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.17%0Dv0.0.16#diff) (2024-12-12)

### [0.0.16](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.16%0Dv0.0.15#diff) (2024-12-12)

### [0.0.15](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.15%0Dv0.0.14#diff) (2024-12-12)

### [0.0.14](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.14%0Dv0.0.13#diff) (2024-12-12)

### [0.0.13](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.13%0Dv0.0.12#diff) (2024-12-12)

### [0.0.12](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.12%0Dv0.0.11#diff) (2024-12-12)

### [0.0.11](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.11%0Dv0.0.10#diff) (2024-12-11)

### [0.0.10](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.10%0Dv0.0.9#diff) (2024-12-11)


### Bug Fixes

* build errors ([1c5fe3b](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1c5fe3b5d55c341a11d3592d2f899374a1a3194d))

### [0.0.9](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.9%0Dv0.0.8#diff) (2024-12-11)

### [0.0.8](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.8%0Dv0.0.7#diff) (2024-12-11)

### [0.0.7](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.7%0Dv0.0.6#diff) (2024-12-06)

### [0.0.6](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.6%0Dv0.0.5#diff) (2024-12-05)

### [0.0.5](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.5%0Dv0.0.4#diff) (2024-12-04)


### Features

* Text component added from rc-webapp ([bad48c3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/bad48c3b442c1f10d33dae8ef5761076d21f3e6f))

### [0.0.4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.4%0Dv0.0.3#diff) (2024-12-03)


### Features

* **helpers:** import helper functions ([f7a6c2e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/f7a6c2eb2a6efff581cce969c48ce6da6953275f))

### [0.0.3](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.3%0Dv0.0.2#diff) (2023-05-17)


### Features

* added standard-version build script for release ([173dc8e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/173dc8eeaecab667332362e1e3d0be8ce18fa972))

### [0.0.2](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/branches/compare/v0.0.2%0Dv0.0.1#diff) (2023-05-17)


### Features

* added storybook ([a582b6e](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/a582b6e265780f52d5e79014bd410ea06281f748))
* wip ActionCard vanguard component. ([1461ed4](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/1461ed4a38351790be56049fc497743bd72601a1))

### 0.0.1 (2023-05-03)


### Features

* added husky to commitlint ([619ffc0](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/619ffc081bef54c58925cff5438c9edc0b499fc3))
* added vite for testing in component library ([0ec6d25](https://bitbucket.org/rankingcoach/rc-webapp-vanguard/commits/0ec6d256ef9aa405e42f38fdd9fef36b0d50cb61))
