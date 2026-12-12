/// <reference path="./global.d.ts" />
/// <reference types="vite/client" />
// Export ORDER is load-bearing: Rollup emits vanguard.css in module order, so reordering exports reorders the CSS
// cascade (6d1ba080 flipped .rc-text vs utility margins). biome.json turns organizeImports off for this file.

export * as VanguardStyle from './styles/general.module.tsx';

// Export styles helpers
export type { ComponentContainerProps } from './core/ComponentContainer/ComponentContainer.tsx';
export { ComponentContainer } from './core/ComponentContainer/ComponentContainer.tsx';
export * from './styles';

// Text
export type { LinkReplacements, LinkReplacementsData, TextProps, TextReplacements } from './core/Text';
export type { Props, SeeMoreConfig, TextWordBreak } from './core/Text';
export { FontWeights, Text, TextTypes } from './core/Text';
export { childrenAsText } from './core/Text';
export type { TextHighlightedProps } from './core/TextHighlighted';
export { TextHighlighted } from './core/TextHighlighted';

// RelativeTime
export type { RelativeTimeProps } from './core/RelativeTime';
export { RelativeTime } from './core/RelativeTime';

// TextIcon
export type { TextIconProps } from './common/TextIcon/TextIcon.tsx';
export { TextIcon } from './common/TextIcon/TextIcon.tsx';

// Textarea
export type { TextareaProps } from './core/Textarea';
export { Textarea } from './core/Textarea';

// Button
export type { ButtonProps, ButtonShape } from './core/Button';
export { Button, ButtonSizes, ButtonTextColors, ButtonTypes } from './core/Button';

// Form
export type { FormStatus } from './core/Form';
export type { ValidationResultWithInfo } from './core/Form';
export { extractErrorScopes, extractSetErrorsFromConfig, Form } from './core/Form';

// CheckBox
export type { CheckBoxProps } from './core/CheckBox';
export { CheckBox } from './core/CheckBox';

// Link
export type {
  InputAdornmentProps,
  InputCounterProps,
  InputEventsProps,
  InputFormConfigProps,
  InputHighlightsProps,
  InputLabelProps,
  InputPopoverProps,
  InputSelectProps,
  InputValueProps,
} from './core/_internal';
export { InputBase } from './core/_internal';
export type { IMaskInputProps } from './core/IMaskInput';
export { IMaskInput } from './core/IMaskInput';
export type { InputProps } from './core/Input';
export { Input } from './core/Input';
export type { LinkProps } from './core/Link';
export { Link } from './core/Link';
export type { SelectOptionProp, SelectOptionProps, SelectProps, SelectValueChangeDetails } from './core/Select';
export type { SelectOptionsComponentProps } from './core/Select';
export { Select } from './core/Select';

// Menu
export type { MenuItemConfig, MenuProps } from './core/Menu';
export { Menu } from './core/Menu';

// MenuItem
export type { MenuItemIconPosition, MenuItemProps } from './core/MenuItem';
export { MenuItem } from './core/MenuItem';

// Tabs
export type { TabProps } from './core/Tabs';
export type { TabConfig, TabsProps } from './core/Tabs';
export { Tabs } from './core/Tabs';

// Icon
export type { IconProps } from './core/Icon';
export { Icon, IconNames, IconSize } from './core/Icon';

// InfoIcons
export type { InfoIconProps } from './common/InfoIcon/InfoIcon.tsx';
export { InfoIcon } from './common/InfoIcon/InfoIcon.tsx';
export type { InfoIconModalProps } from './common/InfoIcon/InfoIconModal/InfoIconModal.tsx';
export { InfoIconModal } from './common/InfoIcon/InfoIconModal/InfoIconModal.tsx';

// GeneratedWithAIPill
export type { GeneratedWithAIPillProps } from './common/GeneratedWithAIPill/GeneratedWithAIPill.tsx';
export { GeneratedWithAIPill } from './common/GeneratedWithAIPill/GeneratedWithAIPill.tsx';

// Accordion
export type { AccordionProps } from './core/Accordion';
export { Accordion } from './core/Accordion';

// PageSection
export type { PageSectionProps, PageSectionWithoutTitle, PageSectionWithTitle } from './core/PageSection';
export { PageSection, PageSectionBackground, PageSectionRoundedEdges } from './core/PageSection';

// PageSectionLoading
export type { PageSectionLoadingProps } from './common/PageSectionLoading/PageSectionLoading.tsx';
export { PageSectionLoading } from './common/PageSectionLoading/PageSectionLoading.tsx';

// FrostedGlass
export { AnimatedConditional } from './core/AnimatedConditional';
export type { FrostedGlassProps } from './core/FrostedGlass';
export { FrostedGlass } from './core/FrostedGlass';

// Modals
export type { EditModalProps } from './core/CustomModals';
export type { ModalBackdrop, ModalProps } from './core/Modal';
export type { ModalFooterAction, ModalFooterProps, SubButtonProps } from './core/Modal';
export type { ModalType } from './core/Modal';
export type { ModalResponse } from './core/Modal';
export type { ModalResponseHandler, ModalState, StandardModalProps } from './core/Modal';
export type { ComponentWithId, ModalOpts, ModalWindowMetadata, ModalWindow, ModalWindowEvent } from './core/Modal';
export type { Step } from './core/Modal';
export type { NavigationModalProps } from './core/Modal';
export { FullScreenModalContainer } from './core/Modal';
export { Modal } from './core/Modal';
export { ModalBody } from './core/Modal';
export { ModalProvider, useModalContext } from './core/Modal';
export { ModalFooter } from './core/Modal';
export { ModalHeader } from './core/Modal';
export { ModalRoot } from './core/Modal';
export { ModalService } from './core/Modal';
// OverlayStacking: the shared z-index ledger used by ModalService, Drawer and Popover
export type { OverlayKind } from './core/OverlayStacking';
export { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from './core/OverlayStacking';
export type {
  ModalSplitViewCollapseMode,
  ModalSplitViewCollapseToggle,
  ModalSplitViewResize,
  SplitViewElement,
} from './core/Modal';
export { ModalSplitView } from './core/Modal';
export { ModalStepper } from './core/Modal';
export { NavigationModal } from './core/Modal';
export type { ModalPresentationState } from './core/Modal';
export { useModalPresentation } from './core/Modal';
// CustomModals
export { BigAssEditModal } from './core/CustomModals';
export { EditModal } from './core/CustomModals';

// Tags
export type { TagProps, TagVariant } from './core/TagList';
export { Tag } from './core/TagList';
export { TagType } from './core/TagList';
export { TagList } from './core/TagList';

// List, ListShowMore
export type { ListElementSchema, ListProps, ListType } from './core/List';
export type { ListShowMoreProps } from './core/List';
export { List } from './core/List';
export { ListShowMore } from './core/List';

// Popover
export type { PopoverPosition, PopoverProps, PopoverTheme } from './core/Popover';
export { Popover } from './core/Popover';

// Tooltip: compound parts over the own tooltip primitive (Popover stays the ready-made tooltip)
export type { TooltipArrowProps, TooltipPopupProps, TooltipRootProps, TooltipTriggerProps } from './core/Tooltip';
export { Tooltip } from './core/Tooltip';

// Render
export type { RenderProps } from './core/Render';
export { Render } from './core/Render';

// Switch
export type { LoadingBoolean, SwitchProps } from './core/Switch';
export { Switch } from './core/Switch';

// Skeleton
export type { SkeletonProps } from './core/Skeleton';
export { Skeleton, SkeletonTypes } from './core/Skeleton';

// CircularGauge
export type { CircularGaugeProps } from './core/CircularGauge';
export { CircularGauge } from './core/CircularGauge';

// AnimatedNumber
export type { AnimatedNumberProps, UseAnimatedValueOptions } from './core/AnimatedNumber';
export { AnimatedNumber, useAnimatedValue } from './core/AnimatedNumber';

// TrendIndicator
export type { TrendDeltaProps, TrendDirection, TrendIndicatorProps } from './core/TrendIndicator';
export { formatMagnitude, getTrend, TREND_THRESHOLD, TrendDelta, TrendIndicator } from './core/TrendIndicator';

// SegmentBar
export type { SegmentBarProps, SegmentBarSegment } from './core/SegmentBar';
export { SegmentBar } from './core/SegmentBar';

// Toggle
export type { TogglerOption, TogglerState, TogglerWithTextProps } from './core/TogglerWithText';
export { TogglerWithText } from './core/TogglerWithText';

// EditableCard
export type { EditableCardProps, EditableCardTitleAIType } from './common/EditableCard/EditableCard.tsx';
export { EditableCard } from './common/EditableCard/EditableCard.tsx';

// StatusBadge
export type {
  StatusBadgeBoostStatus,
  StatusBadgeIconVariant,
  StatusBadgePostStatus,
  StatusBadgeProps,
  StatusBadgeReviewStatus,
  StatusBadgeSize,
  StatusBadgeStatus,
} from './core/StatusBadge';
export type { StatusBadgeIconProps } from './core/StatusBadge';
export { StatusBadge } from './core/StatusBadge';
export { StatusBadgeIcon } from './core/StatusBadge';

// Autocomplete
export type {
  AutocompleteInputProps,
  AutocompleteListboxProps,
  AutocompleteOptionProps,
  AutocompleteOptionState,
  AutocompleteProps,
  AutocompleteRootProps,
  AutocompleteValueChangeDetails,
} from './core/Autocomplete';
export { Autocomplete } from './core/Autocomplete';

// SVG
export { SvgImage } from './core/SvgImage';

// AIOrb
export type { AIOrbProps } from './core/AIOrb';
export { AIOrb, AIOrbSize, AIOrbStatus } from './core/AIOrb';

// Lottie
export type {
  Listener,
  LottieOptions,
  LottieRef,
  LottieRefCurrentProps,
  PartialListener,
} from './core/LottieAnimationLoader';
export type { Action, Axis, InitInteractivity, InteractivityProps, Position } from './core/LottieAnimationLoader';
export type { LottieAnimationLoaderProps, LottieAnimationType } from './core/LottieAnimationLoader';
export { useLottie } from './core/LottieAnimationLoader';
export {
  getContainerCursorPosition,
  getContainerVisibility,
  useInitInteractivity,
  useLottieInteractivity,
} from './core/LottieAnimationLoader';
// lottieAnimation: a dummy value kept for backward compatibility
export { lottieAnimation } from './helpers/lottie-animation';
export type { LottieBaseProps } from './core/LottieAnimationLoader';
export { LottieAnimationLoader } from './core/LottieAnimationLoader';
export { LottieBase } from './core/LottieAnimationLoader';

// Slide transition
export type { SlideTransitionProps } from './core/SlideTransition';
export { SlideTransition } from './core/SlideTransition';

// CardMotion
export type { CardMotionProps } from './core/CardMotion';
export { CardMotion } from './core/CardMotion';

// OnboardingWelcomeAnimation
export type { OnboardingWelcomeAnimationProps } from './common/OnboardingWelcomeAnimation/OnboardingWelcomeAnimation.tsx';
export { OnboardingWelcomeAnimation } from './common/OnboardingWelcomeAnimation/OnboardingWelcomeAnimation.tsx';

// StyledSVG
export type { RcSvgProps } from './core/StyledSVG';
export { StyledSVG } from './core/StyledSVG';

// AIBudgetEnd
export type { AIBudgetEndProps } from './common/AIBudgetEnd/AIBudgetEnd.tsx';
export { AIBudgetEnd } from './common/AIBudgetEnd/AIBudgetEnd.tsx';

// Avatar
export type { KeyOfAvatarIconMap, ValueOfAvatarIconMap } from './core/Avatar';
export type { AvatarIcon, AvatarProps, AvatarSize } from './core/Avatar';
export type { AvatarPreloadProps } from './core/Avatar';
export { AvatarIconMap } from './core/Avatar';
export { Avatar } from './core/Avatar';
export { AvatarPreload } from './core/Avatar';

// AiGlow
export type { AiGlowProps } from './core/AiGlow';
export { AiGlow } from './core/AiGlow';

// ArcGauge
export type { ArcGaugeProps } from './core/ArcGauge';
export { ArcGauge } from './core/ArcGauge';

// BenchmarkGauge
export type {
  BenchmarkGaugeLegendInteraction,
  BenchmarkGaugeMarkerType,
  BenchmarkGaugeProps,
  MarkerRenderContext,
} from './core/BenchmarkGauge';
export { BenchmarkGauge } from './core/BenchmarkGauge';

// ActionBar
export type { ActionBarProps } from './core/ActionBar';
export type { ActionBarFooterButton, ActionBarFooterProps } from './core/ActionBar';
export { actionBarService } from './core/ActionBar';
export { ActionBar } from './core/ActionBar';
export { ActionBarRoot } from './core/ActionBar';

// ActionButton
export type { ActionButtonProps } from './core/ActionButton';
export { ActionButton } from './core/ActionButton';

// ActionCard
export type { ActionCardProps } from './core/ActionCard';
export type { ActionCardActionProps } from './core/ActionCard';
export { ActionCard } from './core/ActionCard';
export { ActionCardAction } from './core/ActionCard';
export { ActionCardActions } from './core/ActionCard';
export { ActionCardBody } from './core/ActionCard';
export { ActionCardHeader } from './core/ActionCard';
export { ActionCardInfo } from './core/ActionCard';

// AIAssistant
export type {
  AIAssistantAdjustCallback,
  AIAssistantAdjustContext,
  AIAssistantAdjustOptions,
  AIAssistantKeyword,
  AIAssistantProps,
  AIAssistantStatus,
} from './core/AIAssistant';
export { AIAssistant } from './core/AIAssistant';

// Alert
export type { AlertProps } from './core/Alert';
export { Alert } from './core/Alert';

// Alert
export { AnimatedSwitchConditional } from './core/AnimatedSwitchConditional';

// AppBar
export { AppBar } from './core/AppBar';

// AssetPreloader
export type { AssetPreloaderProps } from './core/AssetPreloader';
export { AssetPreloader } from './core/AssetPreloader';

// AvatarCheckbox
export type { AvatarCheckboxProps } from './core/AvatarCheckbox';
export { AvatarCheckbox } from './core/AvatarCheckbox';

// AvatarCheckbox
export type { AvatarStackItem, AvatarStackProps } from './core/AvatarStack';
export { AvatarStack } from './core/AvatarStack';

// Charts
export type { AreaChartProps } from './core/Charts';
export type { BarChartProps, BarChartSeries } from './core/Charts';
export type { BigLegendProps } from './core/Charts';
export type { BigLegendItemProps } from './core/Charts';
export type { ChartTabsProps } from './core/Charts';
export type { DonutChartDirectoriesProps } from './core/Charts';
export type { DonutChartStatisticsProps } from './core/Charts';
export type { DonutChartProps } from './core/Charts';
export type { HSBChartProps, HSBChartSeries, RenderBigLegendFnType } from './core/Charts';
export type { BigLegendDataTypeBase, LineChartBaseProps, lineChartBaseSeriesType } from './core/Charts';
export { AreaChart } from './core/Charts';
export { BarChart } from './core/Charts';
export { BigLegend } from './core/Charts';
export { BigLegendItem } from './core/Charts';
export { ChartsPlaceholder } from './core/Charts';
export { ChartTabs } from './core/Charts';
export { DonutChartDirectories } from './core/Charts';
export { DonutChartStatistics } from './core/Charts';
export { DonutChart } from './core/Charts';
export { HSBChart } from './core/Charts';
export { LineChartBase } from './core/Charts';

// ClipboardText
export type { ClipboardTextProps } from './core/ClipboardText';
export { ClipboardText } from './core/ClipboardText';

// Breadcrumbs
export type { BreadcrumbsProps } from './core/Breadcrumbs';
export { Breadcrumbs } from './core/Breadcrumbs';

// Chip
export type { ChipProps } from './core/Chip';
export { Chip } from './core/Chip';

// Collapse
export { Collapse } from './core/Collapse';

// DataTable
export type {
  DataTableCellProps,
  DataTableProps,
  DataTableRowProps,
  DataTableRowsPerPageProps,
  DataTableSectionProps,
  DataTableSelectionCountProps,
} from './core/DataTable';
export {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableFoot,
  DataTableHead,
  DataTableRow,
  DataTableRowsPerPage,
  DataTableSelectionCount,
} from './core/DataTable';

// Fade
export type { FadeProps } from './core/Fade';
export { Fade } from './core/Fade';

// FocusTrap
export type { FocusTrapProps } from './core/FocusTrap';
export { FocusTrap } from './core/FocusTrap';

// Pagination
export type { PaginationProps } from './core/Pagination';
export { Pagination } from './core/Pagination';

// TreeView
export type { TreeItemProps, TreeViewExpandedChangeDetails, TreeViewProps, TreeViewValueChangeDetails } from './core/TreeView';
export { TreeItem, TreeView } from './core/TreeView';

// VanguardThemeProvider
export type { VanguardThemeProviderProps } from './core/VanguardThemeProvider';
export { VanguardThemeProvider } from './core/VanguardThemeProvider';
// VanguardStoreProvider (Redux removal, Option A): the consumer store for the form binding, no react-redux in Vanguard
export type { VanguardStoreProviderProps } from './core/VanguardStoreProvider';
export { useVanguardStore, VanguardStoreProvider } from './core/VanguardStoreProvider';
// .vanguard project config (5.0): `@rankingcoach/vanguard/config`
export type {
  VanguardBehaviourKnobs,
  VanguardComponentDefaults,
  VanguardKnobId,
  VanguardPreset,
  VanguardProjectConfig,
} from './vanguard-config/vanguard-config';
export { defineVanguardConfig, VANGUARD_TOKEN_KNOBS } from './vanguard-config/vanguard-config';
export type {
  VanguardAction,
  VanguardActionCreator,
  VanguardDispatch,
  VanguardPayloadAction,
  VanguardSliceActions,
  VanguardStore,
} from './core/_internal/store-contract';

// ColorPicker
export type { ColorPickerProps } from './core/ColorPicker';
export { ColorPicker } from './core/ColorPicker';

// CreditCard
export type { CreditCardProps } from './core/CreditCard';
export { CreditCard, CreditCardType } from './core/CreditCard';

// CustomDrawers
export type { MultiSelectDrawerProps } from './core/CustomDrawers';
export type { TextEditDrawerProps } from './core/CustomDrawers';
export { MultiSelectDrawer } from './core/CustomDrawers';
export { TextEditDrawer } from './core/CustomDrawers';

// DatePicker
export type { DatePickerProps } from './core/DatePicker';
export { DatePicker } from './core/DatePicker';

// DateRangeInput
export { DateRangeInput } from './core/DateRangeInput';

// DateRangePicker
export type { StaticRangeWithDefault } from './core/DateRangePicker';
export type { DateRangePickerProps, DateRangePickerReturn, DateRangePickerState } from './core/DateRangePicker';
export {
  areDatesEqual,
  createDatePickerRange,
  ensureIsRealDate,
  formatDateForComparison,
} from './core/DateRangePicker';
export { DateRangePicker } from './core/DateRangePicker';
export { DateRangePickerIMaskInput as maskInput } from './core/DateRangePicker/DateRangePickerIMaskInput.tsx';

// DateTimePicker
export type { DateTimePickerProps } from './core/DateTimePicker';
export {
  isBackendDateAfterNow,
  isDateTimePickerAfterNow,
  mapBackendDateToDateTimePicker,
  mapDateTimePickerToBackendDate,
  mapDateTimePickerToBackendDatePlusOneDay,
  mapDateTimePickerToUnix,
  mapToBackendDate,
} from './core/DateTimePicker';
export { DateTimePicker } from './core/DateTimePicker';

// Divider
export { Divider } from './core/Divider';

// Documents
export type { DocumentDataType, DocumentFileMimeType, MediaItemFileType } from './core/Documents';
export type { DocumentDisplayProps } from './core/Documents';
export type { DocumentUploadProps } from './core/Documents';
export {
  CONTENT_TYPE_IMAGE_ANY,
  CONTENT_TYPE_IMAGE_JPEG,
  CONTENT_TYPE_IMAGE_JPG,
  CONTENT_TYPE_IMAGE_PNG,
  CONTENT_TYPE_UNKNOWN,
  CONTENT_TYPE_VIDEO_MOV,
  CONTENT_TYPE_VIDEO_MP4,
  ContentType,
  CONTENY_TYPE_APPLICATION_PDF,
} from './core/Documents';
export { DocumentDisplay } from './core/Documents';
export { DocumentUpload } from './core/Documents';

//DragAndDropFile
export type { DragAndDropFileProps } from './core/DragAndDropFile';
export { DragAndDropFile } from './core/DragAndDropFile';

//Drawer
export type { AllowedDrawerProps, DrawerProps } from './core/Drawer';
export type { BaseDrawerProps } from './core/Drawer';
export { Drawer } from './core/Drawer';
export { DrawerRoot } from './core/Drawer';
export { DrawerService } from './core/Drawer';

//DropdownMenu
export type { DropdownMenuItemProps, DropdownMenuProps } from './core/DropdownMenu';
export { DropdownMenu } from './core/DropdownMenu';

//ExportXLS
export type { ExportXLSProps } from './core/ExportXLS';
export { ExportXLS, useExportXLS } from './core/ExportXLS';

//FadeCarouselAuto
export type { FadeCarouselAutoProps } from './core/FadeCarouselAuto';
export { FadeCarouselAuto } from './core/FadeCarouselAuto';

//FadedCarousel
export type { FadedCarouselProps } from './core/FadedCarousel';
export { FadedCarousel } from './core/FadedCarousel';

//FileSelect
export { MediaItemSelectInput } from './core/FileSelect';
export { MediaItemTransformer } from './core/FileSelect';
export { ImageCompressorTransformer } from './core/FileSelect';
export { ImageCropperTransformer } from './core/FileSelect';
export { VideoTrimmerTransformer } from './core/FileSelect';
export { MediaItemProcessor } from './core/FileSelect';
export { DocumentContentProcessor } from './core/FileSelect';
export { ImageContentProcessor } from './core/FileSelect';
export { ImageMetadataProcessor } from './core/FileSelect';
export { VideoMetadataProcessor } from './core/FileSelect';
export { VideoThumbnailProcessor } from './core/FileSelect';
export { MediaItemValidator } from './core/FileSelect';
export { CsvContentValidator } from './core/FileSelect';
export { FileSizeValidator } from './core/FileSelect';
export { FileTypeValidator } from './core/FileSelect';
export { ImageResolutionValidator } from './core/FileSelect';
export { VideoDurationValidator } from './core/FileSelect';
export { VideoResolutionValidator } from './core/FileSelect';
export { POST_VIDEO_VALIDATION_REQUIREMENTS } from './core/FileSelect';

//FlagAdornment
export type { FlagAdornmentProps } from './core/FlagAdornment';
export { FlagAdornment } from './core/FlagAdornment';

//Gallery
export type { MediaItemFile } from './core/Gallery';
export type { GalleryChange } from './core/Gallery';
export { Gallery, GALLERY_PHOTO_SCOPE, GalleryMediaItemType } from './core/Gallery';
export { GalleryMediaItem } from './core/Gallery';
export { PhotoPlaceholder } from './core/Gallery';

//GallerySummary
export { GallerySummary } from './core/GallerySummary';

//GlobalStateComponent
export type { GlobalStateComponentProps } from './core/GlobalStateComponent';
export { GlobalStateComponent } from './core/GlobalStateComponent';

//GoogleMaps
export type { GoogleMapsProps } from './core/GoogleMaps';
export type { GoogleMapsCircleProps } from './core/GoogleMaps';
export type { GoogleMapsMarkerProps } from './core/GoogleMaps';
export type { GoogleMapsMarkerDefaultProps } from './core/GoogleMaps';
export type { AdvancedMarkerProps } from './core/GoogleMaps';
export type { GoogleMapsAdvancedMarkerProps } from './core/GoogleMaps';
export type { GoogleMapsAdvancedMarkerContentProps } from './core/GoogleMaps';
export { panToOffset } from './core/GoogleMaps';
export { GoogleMaps } from './core/GoogleMaps';
export { GoogleMapsCircle } from './core/GoogleMaps';
export { MarkerF } from './core/GoogleMaps';
export { GoogleMapsMarker } from './core/GoogleMaps';
export { GoogleMapsMarkerDefault } from './core/GoogleMaps';
export { defaultGoogleMarker, defaultMarkerIcon } from './core/GoogleMaps';
export { AdvancedMarker, AdvancedMarkerF } from './core/GoogleMaps';
export { GoogleMapsAdvancedMarker } from './core/GoogleMaps';
export { GoogleMapsAdvancedMarkerContent } from './core/GoogleMaps';

// IconButton
export type { IconButtonProps } from './core/IconButton';
export { IconButton } from './core/IconButton';

// IllustrationBlob
export type { IllustrationBlobProps } from './core/IllustrationBlob';
export { IllustrationBlob } from './core/IllustrationBlob';

// ImgLoader
export type { ImgLoaderProps } from './core/ImgLoader';
export { ImgLoader } from './core/ImgLoader';

// ImgWithLoader
export type { ImgWithLoaderProps } from './core/ImgWithLoader';
export { ImgWithLoader } from './core/ImgWithLoader';

// InfoBox
export type { InfoBoxProps } from './core/InfoBox';
export { InfoBox } from './core/InfoBox';

// Label
export type { LabelProps } from './core/Label';
export { Label } from './core/Label';

// LineAlert
export type { LineAlertProps } from './core/LineAlert';
export { LineAlert } from './core/LineAlert';

// LinkConditional
export type { LinkConditionalProps } from './core/LinkConditional';
export { LinkConditional } from './core/LinkConditional';

// ListItems
export type { ListItemType } from './core/ListItems';
export type { ListItemsProps } from './core/ListItems';
export { ListItems } from './core/ListItems';

// ListLoader
export { ListLoader } from './core/ListLoader';

// Loader
export { Loader } from './core/Loader';

// Notification
export type { NotificationProps } from './core/Notification';
export type { NotificationActionProps } from './core/Notification';
export { ContentPlaceholder } from './core/Notification';
export { Notification } from './core/Notification';
export { NotificationAction } from './core/Notification';
export { NotificationReview } from './core/Notification';
export { NotificationSocialPost } from './core/Notification';

// NotificationSource
export type { NotificationSourceProps } from './core/NotificationSource';
export { NotificationSource } from './core/NotificationSource';

// PhoneNumber
export type { PhoneNumberProps } from './core/PhoneNumber';
export { PhoneNumber } from './core/PhoneNumber';

// PopoverModal
export type { PopoverModalProps } from './core/PopoverModal';
export { PopoverModal } from './core/PopoverModal';

// ProgressBar
export type { ProgressBarProps } from './core/ProgressBar';
export { ProgressBar } from './core/ProgressBar';

// ProgressCircle
export type { ProgressCircleProps } from './core/ProgressCircle';
export { ProgressCircle } from './core/ProgressCircle';

// QuoteContainer
export { QuoteContainer } from './core/QuoteContainer';

// RadioButton
export type { RadioData } from './core/RadioButton';
export { RadioButton } from './core/RadioButton';

// RadioButtonGroup
export type { RadioButtonGroupProps } from './core/RadioButtonGroup';
export { RadioButtonGroup } from './core/RadioButtonGroup';

// Rating
export type { RatingProps } from './core/Rating';
export { Rating } from './core/Rating';

// RcErrorBoundary
export type { ErrorBoundaryProps } from './core/RcErrorBoundry';
export type { VanguardErrorLogEntry, VanguardErrorLogger } from './core/RcErrorBoundry';
export { ErrorBoundary, generateErrorBoundaryData, setVanguardErrorLogger } from './core/RcErrorBoundry';

// RcNavLink
export type { LinkComponentProps } from './core/RcNavLink';
export { RcNavLink } from './core/RcNavLink';

// RichTextEditor
export type { RichTextEditorAiProps, RichTextEditorProps, RichTextEditorValueChangeDetails } from './core/RichTextEditor';
export { RichTextEditor } from './core/RichTextEditor';
export type { SanitizeHtmlOptions } from './helpers/sanitize-html';
export { sanitizeHtml } from './helpers/sanitize-html';

// SearchableSelect
export type { SearchableSelectProps } from './core/SearchableSelect';
export { SearchableSelect } from './core/SearchableSelect';

// Slider
export type { SliderProps } from './core/Slider';
export { Slider } from './core/Slider';

//SlideCarousel
export type { SlideCarouselProps } from './core/SlideCarousel';
export { SlideCarousel } from './core/SlideCarousel';

// SmallLoader
export type { SmallLoaderProps } from './core/SmallLoader';
export { SmallLoader } from './core/SmallLoader';

// Snackbar
export { Snackbar } from './core/Snackbar';

// SnackbarRoot
export { SnackbarRoot } from './core/SnackbarRoot';
export { snackbarService } from './core/SnackbarRoot';

// SocialMediaLink
export type { SocialMediaLinkProps } from './core/SocialMediaLink';
export { SocialMediaLink } from './core/SocialMediaLink';

// StandardModals
export { AcceptModal } from './core/StandardModals';
export { ConfirmModal } from './core/StandardModals';
export { DateRangeModal } from './core/StandardModals';
export { ErrorModal } from './core/StandardModals';
export { LoadingModal } from './core/StandardModals';
export { SuccessModal } from './core/StandardModals';

// StarRating
export type { StarValueChangedEventHandler } from './core/StarRating';
export type { StarRatingProps } from './core/StarRating';
export { Star } from './core/StarRating';
export { StarRating } from './core/StarRating';

// Table
export type {
  TableClientPagination,
  TableColumnProps,
  TableDataProps,
  TableOptionsProps,
  TableProps,
  TableRowProps,
  TableRowSelectionChangeDetails,
  TableRowSelectionOptions,
  TableSort,
  TableSortDirection,
} from './core/Table';
export type { TableBodyProps } from './core/Table';
export type { TableCellProps } from './core/Table';
export type { TableFooterProps } from './core/Table';
export type { TableHeaderProps } from './core/Table';
export type { TablePageSummaryProps } from './core/Table';
export type {
  TableToolbarColumnPicker,
  TableToolbarDownload,
  TableToolbarOptions,
  TableToolbarProps,
  TableToolbarSearch,
} from './core/Table';
export type { CtaWithIconProps } from './core/Table';
export { Table } from './core/Table';
export { TablePageSummary, TableToolbar } from './core/Table';
export { TableBody } from './core/Table';
export { TableCell } from './core/Table';
export { TableFooter } from './core/Table';
export { TableHeader } from './core/Table';
export { CtaWithIcon } from './core/Table';

// TimePicker
export type { TimePickerProps } from './core/TimePicker';
export { TimePicker } from './core/TimePicker';

// ToggleButton
export { ToggleButton } from './core/ToggleButton';

// ToggleButtonGroup
export { ToggleButtonGroup } from './core/ToggleButtonGroup';

// Toolbar
export { Toolbar } from './core/Toolbar';

// VideoPlayer
export type { VideoPlayerProps } from './core/VideoPlayer';
export { VideoPlayer } from './core/VideoPlayer';
export { videoPlayerService } from './core/VideoPlayer';
export { isYouTubeUrl } from './core/VideoPlayer';

//Header
export type { HeaderProps } from './core/Header';
export { Header, HeaderTypes } from './core/Header';

/**
 * Custom hooks
 *
 */
export type { SVGObject } from './custom-hooks/use-dynamic-import/use-dynamic-import.ts';
export { useDynamicImport } from './custom-hooks/use-dynamic-import/use-dynamic-import.ts';
export type {
  DynamicRequestOpts,
  VanguardConfig,
} from './custom-hooks/use-dynamic-import/use-selective-dynamic-import.ts';
export { useSelectiveDynamicImport } from './custom-hooks/use-dynamic-import/use-selective-dynamic-import.ts';
export type { FormConfig, FormConfigElement, FormFieldType } from './custom-hooks/useFormConfig.ts';
export { useFormConfig } from './custom-hooks/useFormConfig.ts';
export type { UseFormStoreOptions, UseFormStoreResult } from './custom-hooks/use-form-store.ts';
export { useFormStore } from './custom-hooks/use-form-store.ts';
export type { UseMediaQueryOptions } from './custom-hooks/use-media-query';
export { useMediaQuery } from './custom-hooks/use-media-query';
// Locale + currency from the VanguardEnvironment, or explicit arguments (W3: rc-webapp call sites move to it)
export { useFormatNumberWithCurrency } from './custom-hooks/use-format-number-with-currency';
export { classNames } from './helpers/classNames';
export { hexToRgb, hexToRgba } from './helpers/hex-to-rgba';

// Examples
export type { SelectiveImportExampleProps } from './examples/SelectiveImportExample';
export { SelectiveImportExample } from './examples/SelectiveImportExample';

// Ambient environment (5.0): the host's locale, currency, rights, feature flags, Google Maps keys and asset resolver
export type {
  VanguardEnvironment,
  VanguardEnvironmentProviderProps,
} from './core/VanguardEnvironment/VanguardEnvironment';
export {
  DEFAULT_VANGUARD_ENVIRONMENT,
  useIsFeatureEnabled,
  useIsVanguardEnvironmentProvided,
  useVanguardEnvironment,
  VanguardEnvironmentProvider,
} from './core/VanguardEnvironment/VanguardEnvironment';

// Ambient activity: one module instance for AgentFace and the host (exported from the root only, never per subpath)
export {
  AMBIENT_IDLE_AFTER_MS,
  AMBIENT_SCROLL_SETTLE_MS,
  installAmbientActivity,
  isAmbientActive,
  isAmbientScrolling,
  onAmbientActive,
  reportAmbientRunningTurn,
  subscribeAmbientActivity,
} from './services/ambient-activity.service';
export { useAmbientActive, useReportAmbientRunningTurn } from './custom-hooks/use-ambient-active';
