/**
 * GATED consumer declaration fixture: declarations reached through public subpaths (G5, 5.0: `./dist/*` is no longer
 * exported). AIAssistantPanel had no public path besides `./dist/*`; it is checked as unreachable now.
 * AutocompleteWithAnchor (also deep-only) is in realistic-usage.tsx: its autocompleteProps need MUI to compile.
 */
import type { VerificationPinInput as VerificationPinInputDeclaration } from '@rankingcoach/vanguard/common/VerificationPinInput';
import type { hexToRgba as hexToRgbaDeclaration } from '@rankingcoach/vanguard/helpers';
// rc-webapp `_common` deep modules, re-exported by their folder's subpath (G1 export gaps)
import type { aiBudgetExceededMessage as aiBudgetExceededMessageDeclaration } from '@rankingcoach/vanguard/common/AIBudgetEnd';
import type { ListingServiceDisconnectButton as ListingServiceDisconnectButtonDeclaration } from '@rankingcoach/vanguard/common/ListingServiceTitle';
import type { buildQrCodeModuleRows as buildQrCodeModuleRowsDeclaration } from '@rankingcoach/vanguard/common/QrCodeSvg';
import type { ChartLegendSeries } from '@rankingcoach/vanguard/common/ChartLegendLine';
import type { ColumnDef, EntityListConfig, EntityListError } from '@rankingcoach/vanguard/common/EntityListPage';
import type { useLanguageOptions } from '@rankingcoach/vanguard/common/LanguageSelect';
import type { ListingServiceConnectionPlaceholder } from '@rankingcoach/vanguard/common/ListingServiceConnectionStatus';
import type { MIN_URL_LENGTH_TOBE_SHORTENED } from '@rankingcoach/vanguard/common/ShortenUrlModal';
import type { TutorialStep } from '@rankingcoach/vanguard/common/Tutorial';
import type {
  BridgeStatus,
  ElementMeta,
  ElementSelection,
  withEditorParams,
} from '@rankingcoach/vanguard/common/WebsitePreview';
// @ts-expect-error [G5] deep declaration paths are closed
import type { AIAssistantPanel as AIAssistantPanelDeclaration } from '@rankingcoach/vanguard/dist/types/core/AIAssistant/AIAssistentPanel/AIAssistantPanel.d.ts';

import type { Equal, Expect } from './_helpers';

export type DeepPanelIsGone = AIAssistantPanelDeclaration;
declare const VerificationPinInput: typeof VerificationPinInputDeclaration;
declare const hexToRgba: typeof hexToRgbaDeclaration;
declare const ListingServiceDisconnectButton: typeof ListingServiceDisconnectButtonDeclaration;

export type SubpathTypeChecks = [
  Expect<Equal<typeof hexToRgba, (hexColor: string, alpha: number) => string>>,
  Expect<Equal<typeof aiBudgetExceededMessageDeclaration, string>>,
  Expect<Equal<ReturnType<typeof buildQrCodeModuleRowsDeclaration>, string[]>>,
];
export type DisconnectButtonProps = Parameters<typeof ListingServiceDisconnectButton>[0];
// W3 round 2: names rc-webapp imports from inside these folders
export type Round2Names = [
  ChartLegendSeries,
  ColumnDef<{ id: number }>,
  EntityListConfig<never, { id: number }>,
  typeof EntityListError,
  typeof useLanguageOptions,
  typeof ListingServiceConnectionPlaceholder,
  typeof TutorialStep,
  BridgeStatus,
  ElementMeta,
  ElementSelection,
  typeof withEditorParams,
  typeof MIN_URL_LENGTH_TOBE_SHORTENED,
];

export const SubpathUsage = () => (
  <>
    <VerificationPinInput adornment={<span>#</span>} pinMask="0000" label="PIN" pinIsIncorrect={false} />
    <span style={{ color: hexToRgba('#ff0000', 0.5) }} />

    {/* @ts-expect-error [VerificationPinInput.pinMask] required */}
    <VerificationPinInput adornment={null} />
  </>
);

// @ts-expect-error [hexToRgba.alpha] must be a number
hexToRgba('#fff', '0.5');
