/** Healthy MUI-dependent declarations: gated only in the default consumer with MUI installed. */
import { styled } from '@mui/material/styles';
import { Input } from '@rankingcoach/vanguard/Input';
import { Menu as VanguardMenu } from '@rankingcoach/vanguard/Menu';
import { Modal as VanguardModal } from '@rankingcoach/vanguard/Modal';
import { ToggleButtonGroup as VanguardToggleButtonGroup } from '@rankingcoach/vanguard/ToggleButtonGroup';
import type { InputProps } from '@rankingcoach/vanguard/Input';
import type { AutocompleteProps } from '@rankingcoach/vanguard/Autocomplete';
import type { AccordionProps } from '@rankingcoach/vanguard/Accordion';
import type { MenuProps } from '@rankingcoach/vanguard/Menu';
import type { Expect, NotAny } from './_helpers';

export type MuiTypeHealth = [
  Expect<NotAny<NonNullable<InputProps['textFieldProps']>>>,
  Expect<NotAny<AutocompleteProps['options']>>,
  Expect<NotAny<AutocompleteProps['onValueChange']>>,
  Expect<NotAny<AccordionProps['accordionId']>>,
  Expect<NotAny<MenuProps['open']>>,
];

export const validLegacyInput = <Input textFieldProps={{ variant: 'outlined', InputProps: { readOnly: true }, inputProps: { maxLength: 12 }, InputLabelProps: { shrink: true }, SelectProps: { native: false } }} />;
// @ts-expect-error unknown TextField variant must stay rejected
export const badVariant = <Input textFieldProps={{ variant: 'invalid-fixture-variant' }} />;
// @ts-expect-error Input readOnly must stay boolean
export const badReadOnly = <Input textFieldProps={{ InputProps: { readOnly: 'yes' } }} />;
// @ts-expect-error InputLabel shrink must stay boolean
export const badShrink = <Input textFieldProps={{ InputLabelProps: { shrink: 'yes' } }} />;

// Menu compound parts (arch stream gap 1, watchdog ruling (a)): a consumer's MUI `styled(Menu)` still accepts Menu's
// props; the statics stay on `Menu` itself.

const StyledVanguardMenu = styled(VanguardMenu)({ marginTop: 4 });
export const StyledMenuUsage = ({ anchor }: { anchor: HTMLElement | null }) => (
  <StyledVanguardMenu open anchorEl={anchor} onOpenChange={() => undefined} items={[{ key: 'a', children: 'A' }]} />
);

// Alias-only compound parts (plan §41.7): `styled(Modal)` and `styled(ToggleButtonGroup)` still accept their props.
const StyledVanguardModal = styled(VanguardModal)({ marginTop: 4 });
const StyledVanguardToggleButtonGroup = styled(VanguardToggleButtonGroup)({ marginTop: 4 });
export const StyledAliasPartsUsage = () => (
  <>
    <StyledVanguardModal onClose={() => undefined} backdrop="immersive" />
    <StyledVanguardToggleButtonGroup value="a" exclusive onValueChange={() => undefined} />
  </>
);
