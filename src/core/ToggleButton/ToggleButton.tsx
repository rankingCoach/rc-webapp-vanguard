import { classNames } from '@helpers/classNames';
import { Icon } from '@vanguard/Icon/Icon';
import React from 'react';
import {
  detailsFromEvent,
  type NonCancelableChangeDetails,
  type PressedChangeHandler,
  withoutCancel,
} from '../../primitives/core/change-details';
import { ROVING_ITEM_ATTR } from '../../primitives/core/roving-focus';
import { isValueSelected } from '../../primitives/core/selection';
import { ButtonBase, ButtonBaseProps } from '../../primitives/react/ButtonBase/ButtonBase';
import { SxCompat, sxToStyle } from '../../primitives/react/sx-compat';
import { useToggleGroup, useToggleGroupPosition } from '../../primitives/react/ToggleGroup/toggle-group-context';
import { useVanguardTypography } from '../../primitives/react/typography-context';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

type ToggleButtonColor = 'standard' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';

/** Same props as before (formerly MUI ToggleButtonProps), now on Vanguard's own core. */
/** Native button form attributes MUI's ToggleButtonProps carried (consumer prop-type contract, .472); forwarded. */
type ButtonFormAttributes = Pick<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'form' | 'formAction' | 'formEncType' | 'formMethod' | 'formNoValidate' | 'formTarget' | 'name'
>;

// No `data-*` index signature in the exported props (consumer prop-type contract, .472); JSX still accepts data-*.
type Props = Omit<ButtonBaseProps, 'onChange' | 'onClick' | 'value' | `data-${string}`> &
  ButtonFormAttributes & {
    value: NonNullable<any>;
    /** The pressed state. By default, a group supplies it from its value. */
    pressed?: boolean;
    /** Reports a requested press. The button's prop or its group controls the pressed state. */
    onPressedChange?: PressedChangeHandler<NonCancelableChangeDetails<'press'>>;
    onClick?: (event: React.MouseEvent<HTMLElement>, value: any) => void;
    size?: 'small' | 'medium' | 'large';
    color?: ToggleButtonColor;
    fullWidth?: boolean;
    disableFocusRipple?: boolean;
    /** MUI `classes` keys (toggleButtonClasses), plus the extra palette colours. */
    classes?: Partial<
      Record<
        'root' | 'disabled' | 'selected' | 'sizeSmall' | 'sizeMedium' | 'sizeLarge' | 'fullWidth' | ToggleButtonColor,
        string
      >
    >;
    /** Accepts every MUI SxProps shape; only flat CSS objects apply (see sx-compat). */
    sx?: SxCompat;
    testId?: string;
  };

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const ToggleButton = (props: Props) => {
  const group = useToggleGroup();
  const position = useToggleGroupPosition();
  const typography = useVanguardTypography();
  const {
    testId,
    className,
    children,
    value,
    pressed = isValueSelected(props.value, group?.value),
    onPressedChange,
    onClick,
    size = group?.size ?? 'medium',
    color = (group?.color as ToggleButtonColor | undefined) ?? 'standard',
    fullWidth = group?.fullWidth ?? false,
    disabled = group?.disabled ?? false,
    disableFocusRipple = false,
    classes,
    sx,
    style,
    tabIndex,
    ...rest
  } = props;
  const isIconOnly = React.isValidElement(children) && children.type === Icon;

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    if (onClick) {
      onClick(event, value);
      if (event.defaultPrevented) return;
    }
    if (onPressedChange) {
      onPressedChange(!pressed, withoutCancel(detailsFromEvent('press', event)) as NonCancelableChangeDetails<'press'>);
    } else {
      group?.onChange(event, value);
    }
  };

  return (
    <ComponentContainer testId={testId} className={'ToggleButton-container'}>
      <ButtonBase
        data-slot="toggle-button"
        data-value={typeof value === 'object' ? undefined : String(value)}
        data-pressed={pressed ? '' : undefined}
        data-disabled={disabled ? '' : undefined}
        {...(group ? { [ROVING_ITEM_ATTR]: '' } : {})}
        {...rest}
        className={classNames(
          group?.groupedClassName ?? '',
          'MuiToggleButton-root',
          pressed ? 'Mui-selected' : '',
          disabled ? 'Mui-disabled' : '',
          fullWidth ? 'MuiToggleButton-fullWidth' : '',
          `MuiToggleButton-size${capitalize(size)}`,
          classes?.[`size${capitalize(size)}` as 'sizeSmall'] ?? '',
          `MuiToggleButton-${color}`,
          classes?.[color] ?? '',
          fullWidth ? (classes?.fullWidth ?? '') : '',
          typography === 'vanguard' ? 'vg-typography-vanguard' : '',
          classes?.root ?? '',
          pressed ? (classes?.selected ?? '') : '',
          disabled ? (classes?.disabled ?? '') : '',
          className,
          position
            ? classNames(`MuiToggleButtonGroup-${position}Button`, group?.positionClassNames?.[position] ?? '')
            : '',
          isIconOnly ? 'ToggleButton-icon-only' : '',
        )}
        style={sx || style ? { ...sxToStyle(sx, 'ToggleButton'), ...style } : undefined}
        value={value}
        disabled={disabled}
        focusRipple={!disableFocusRipple}
        tabIndex={tabIndex ?? 0}
        aria-pressed={pressed}
        onClick={handleClick}
      >
        {children}
      </ButtonBase>
    </ComponentContainer>
  );
};
