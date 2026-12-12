/**
 * GATED consumer declaration fixture: declarations reached through public subpaths (G5, 5.0: `./dist/*` is no longer
 * exported). AIAssistantPanel had no public path besides `./dist/*`; it is checked as unreachable now.
 * AutocompleteWithAnchor (also deep-only) is in realistic-usage.tsx: its autocompleteProps need MUI to compile.
 */
import type { VerificationPinInput as VerificationPinInputDeclaration } from '@rankingcoach/vanguard/common/VerificationPinInput';
import type { hexToRgba as hexToRgbaDeclaration } from '@rankingcoach/vanguard/helpers';
// @ts-expect-error [G5] deep declaration paths are closed
import type { AIAssistantPanel as AIAssistantPanelDeclaration } from '@rankingcoach/vanguard/dist/types/core/AIAssistant/AIAssistentPanel/AIAssistantPanel.d.ts';

import type { Equal, Expect } from './_helpers';

export type DeepPanelIsGone = AIAssistantPanelDeclaration;
declare const VerificationPinInput: typeof VerificationPinInputDeclaration;
declare const hexToRgba: typeof hexToRgbaDeclaration;

export type SubpathTypeChecks = [Expect<Equal<typeof hexToRgba, (hexColor: string, alpha: number) => string>>];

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
