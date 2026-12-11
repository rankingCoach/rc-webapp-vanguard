import { ToggleButton } from '../ToggleButton/ToggleButton';
import { ToggleButtonGroup as Group } from './ToggleButtonGroup';

export type ToggleButtonGroupParts = { Root: typeof Group; Item: typeof ToggleButton };

/**
 * `ToggleButtonGroup` with its compound parts (plan §41.7), aliases only: `.Root` is the group itself, `.Item` is
 * ToggleButton. In its own module so ToggleButtonGroup.tsx gains no import; the type is spelled out so the declaration
 * emit can name it.
 */
export const ToggleButtonGroup: typeof Group & ToggleButtonGroupParts = Object.assign(Group, {
  Root: Group,
  Item: ToggleButton,
});
