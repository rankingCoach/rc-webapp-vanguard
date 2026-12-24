import styles from './Button.module.scss';
import { useHover } from '@custom-hooks/use-hover';
import { classNames } from '@helpers/classNames';
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import React, { RefObject, useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { Grow } from '../../primitives/react/Transitions/Grow';
import { subscribePresetSwitch, useComponentDefaults, useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';
import { Icon, IconSize } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { FontWeights, Text, TextReplacements, TextTypes } from '../Text/Text';

const isDefaultLookOverlay = () =>
  typeof document !== 'undefined' && document.body?.getAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE) === 'default';
const isNotDefaultLookOverlay = () => false;
const subscribeToNoPresetChanges = () => () => {};

/**
 * Types
 */
/**
 * One size set for every button type: the same size gives the same footprint whatever the type.
 *
 * | size               | height (mobile / desktop) | text  |
 * | ------------------ | ------------------------- | ----- |
 * | `small`            | 32 / 24px                 | 12px  |
 * | `medium` (default) | 40 / 32px                 | 12px  |
 * | `large`            | 40 / 40px                 | 14px  |
 * | `extraLarge`       | 40 / 48px                 | 16px  |
 *
 * Migrating from the pre-2.7 sizes: the non-muted types used to be bigger. Bump them one step to keep their footprint:
 * `small` → `medium` (32 / 40px), `medium` → `extraLarge` (48 / 40px), `large` → `extraLarge` (60 → 48px /
 * 48 → 40px, shorter). See the "Size Matrix" story under Vanguard/Button.
 */
export enum ButtonSizes {
  small = 'small',
  medium = 'medium',
  large = 'large',
  extraLarge = 'extra-large',
}

export enum ButtonTypes {
  default = 'default',
  /**
   * Being replaced by `muted` (VAN-82). Both share the same sizes, so swap the type and keep the size.
   * Muted has no border and a see-through fill; on dark or coloured backgrounds use `inverted`.
   * See the "Secondary To Muted" story under Vanguard/Button.
   */
  secondary = 'secondary',
  primary = 'primary',
  shimmer = 'shimmer',
  muted = 'muted',
}

/**
 * Text colours the default button supports besides its own (`textColor` prop). Each key maps to a rest colour in
 * `$default-text-colors` (Button.module.scss); the hover colour is derived from it. Add a product's accent here.
 */
export enum ButtonTextColors {
  /** Ado's colour (`--agent-base`), e.g. the Needs-you row action */
  ado = 'ado',
  /** The text colour (`--fn-fg`): a quiet action that must not read as a link, e.g. a row's ⋮ on a white tile */
  neutral = 'neutral',
}

// One class per text colour, generated from `$default-text-colors` in Button.module.scss
const TEXT_COLOR_CLASSES: Record<ButtonTextColors, string> = {
  [ButtonTextColors.ado]: styles.textColorAdo,
  [ButtonTextColors.neutral]: styles.textColorNeutral,
};

type eventFn = (event: React.MouseEvent) => void;
type simpleFn = () => void;

export type ButtonShape = 'default' | 'round';

/**
 * Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
interface CommonButtonProps {
  testId?: string;
  /** Accessible name of the `<button>`; required for icon-only buttons (no `children`). */
  ariaLabel?: string;
  /**
   * Native `type` attribute of the `<button>` (`type` picks the visual variant). Omitted by default, so the browser
   * default applies: `submit` inside a `<form>`. Pass `'button'` for controls inside a form that must not submit it.
   */
  htmlType?: 'button' | 'submit' | 'reset';
  /** @deprecated */
  className?: string;
  children?: string;
  targetRef?: RefObject<HTMLSpanElement>;

  /** @deprecated */
  color?: string;
  /** @deprecated */
  hoverColor?: string;
  /** @deprecated */
  fontWeight?: FontWeights;
  /** @deprecated */
  textType?: TextTypes;
  /** @deprecated use `rounded` prop instead */
  shape?: ButtonShape;
  rounded?: boolean;
  /**
   * Controls how a long label behaves.
   * - `no-wrap` (default): the label stays on a single line.
   * - `wrap`: the label wraps onto multiple lines and the button grows in height.
   *   The button is capped to its parent's width so wrapping kicks in once the label no longer fits.
   *   Words are only broken when a single word is wider than the button; inside a flex row, give the
   *   button's parent `min-width: 0` if it must shrink below its longest word.
   */
  textWrap?: 'wrap' | 'no-wrap';

  /** @deprecated use `icon` and `iconPosition` props instead */
  iconLeft?: IconNames;
  /** @deprecated use `icon` and `iconPosition` props instead */
  iconRight?: IconNames;
  /** @deprecated */
  iconSize?: IconSize;
  /** @deprecated */
  iconColor?: string;
  /** @deprecated */
  iconHoverColor?: string;
  /** @deprecated */
  iconFillColor?: string;
  /** @deprecated */
  iconLargeOnHover?: boolean;
  iconHasCircle?: boolean;
  icon?: IconNames;
  iconPosition?: 'left' | 'right';

  w100?: boolean;

  isLoading?: boolean;
  disabled?: boolean;
  visible?: boolean;
  uppercase?: boolean;

  replacements?: TextReplacements;
  /** Whether the label is translated (default `true`). Set to `false` for labels that must be shown as-is. */
  translate?: boolean;

  onClick?: eventFn | simpleFn;
  onMouseDown?: eventFn | simpleFn;
  debounce?: number;
}

type BaseButtonProps = CommonButtonProps & {
  type?: Exclude<ButtonTypes, ButtonTypes.muted>;
  size?: ButtonSizes;
  /**
   * Only for `primary` (the default type) and `shimmer`; ignored on `default` and `secondary`.
   * For dark or coloured surfaces (e.g. the recommended card): a white fill with the text and icon in Ado's base
   * colour (`--agent-base`), tinted 12% toward that colour on hover, and a white focus ring.
   * Shimmer keeps its sweep, as a faint band of the same tint. Ignored when `accent` applies.
   */
  inverted?: boolean;
  /**
   * Only for `primary` (the default type) and `shimmer`; ignored on `default` and `secondary`.
   * For the main action on a dark petrol surface only (design language GST-33), never on white: a solid agent-accent
   * fill (`--agent-accent`) with the accent text colour (`--agent-accent-text`), lightened on hover, and a white
   * focus ring. Shimmer keeps its sweep, as a light band of the accent. Takes precedence over `inverted`.
   */
  accent?: boolean;
  /**
   * Default type only (ignored by the other types): colours the label and icon, rest and hover, from a fixed set.
   * The fill, focus ring and disabled state stay the default button's. Takes precedence over the deprecated
   * `color` / `hoverColor`.
   */
  textColor?: ButtonTextColors;
  // these are specifically forbidden for the non-muted button
  blurred?: never;
  onDark?: never;
  pressed?: never;
};

export type MutedButtonProps = CommonButtonProps & {
  type: Extract<ButtonTypes, ButtonTypes.muted>;
  size?: ButtonSizes;
  /**
   * Adds a 32px backdrop blur behind the fill (glass look). The blur lives on its own layer,
   * so the fill keeps blending with the page.
   */
  blurred?: boolean;
  /**
   * The colour set for dark surfaces (photos, dark cards, the canvas hero): a white 18% fill
   * (28% on hover) blended with `plus-lighter`, white text, icon and focus ring.
   * Leave it `false` on light surfaces, where the fill is multiplied.
   */
  inverted?: boolean;
  /**
   * Glass for busy or dark backdrops (photos, Ado's bubble): swaps the text, icon and focus-ring
   * colours and uses its own `--button-muted[-inverted]-on-dark-*` fills, blended normally.
   * - default + `onDark`: dark glass (black 60%, 70% on hover), white text and ring.
   * - `inverted` + `onDark`: light glass (white 60%, 70% on hover), dark (#263349) text and the blue ring.
   */
  onDark?: boolean;
  /** Toggle state: renders `aria-pressed` and keeps the hover layer shown while `true`. */
  pressed?: boolean;
  /** Ignored on muted: the accent fill is for `primary` and `shimmer` only. */
  accent?: boolean;
};

export type ButtonProps = BaseButtonProps | MutedButtonProps;

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const Button = (inProps: ButtonProps) => {
  // .vanguard default-prop knobs (components.Button); a prop passed here always wins
  // A legacy `shape` is an explicit `rounded`: resolve it before the knobs fill the missing props (R1-10 F7).
  const props = useComponentDefaults(
    'Button',
    inProps.shape !== undefined && inProps.rounded === undefined
      ? { ...inProps, rounded: inProps.shape === 'round' }
      : inProps,
  );
  // .vanguard behaviour knob: the small/large icon swap on hover (iconLargeOnHover)
  const hoverIconGrow = useVanguardBehaviour('button.hoverIconGrow');
  const {
    iconLeft,
    iconRight,
    children,
    disabled,
    debounce,
    textWrap = 'no-wrap',
    fontWeight,
    textType,
    className,
    visible,
    iconSize,
    iconFillColor,
    iconHasCircle,
    iconLargeOnHover,
    color,
    hoverColor,
    isLoading,
    testId,
    replacements,
    translate = true,
    type = ButtonTypes.primary,
    size = ButtonSizes.medium,
    onClick,
    onMouseDown,
    uppercase,
    w100,
    shape = 'default',
    ariaLabel,
    htmlType,
  } = props;

  let { icon, iconPosition = 'left', rounded = false, iconColor, targetRef, iconHoverColor } = props;

  // Extract the variant-only props: blurred, onDark & pressed are muted-only, inverted is muted, primary & shimmer,
  // accent is primary & shimmer
  const blurred = 'blurred' in props ? props.blurred : false;
  const inverted = 'inverted' in props ? props.inverted : false;
  const accent = 'accent' in props ? props.accent : false;
  const onDark = 'onDark' in props ? props.onDark : false;
  const pressed = 'pressed' in props ? props.pressed : undefined;
  const isMuted = type === ButtonTypes.muted;
  const isAccent = !!accent && (type === ButtonTypes.primary || type === ButtonTypes.shimmer);
  // accent takes precedence over inverted
  const isFilledInverted = !!inverted && !isAccent && (type === ButtonTypes.primary || type === ButtonTypes.shimmer);
  const hasInvertedClass = isFilledInverted || (isMuted && !!inverted);
  // A solid fill for dark surfaces (inverted or accent primary / shimmer)
  const isSolidOnDark = isFilledInverted || isAccent;
  // These colours live in CSS, the icon follows the text colour
  const iconFollowsText = isMuted || isSolidOnDark;
  const textColor = type === ButtonTypes.default && 'textColor' in props ? props.textColor : undefined;

  // Maintain support for iconLeft & iconRight props, but only use icon internally;
  // icon props takes precedence over iconLeft/iconRight and iconRight over iconLeft.
  if (!icon) {
    if (iconLeft) {
      icon = iconLeft;
      iconPosition = 'left';
    }

    if (iconRight) {
      icon = iconRight;
      iconPosition = 'right';
    }
  }

  // Maintain support for shape prop, but only use rounded internally;
  rounded = rounded || shape === 'round';

  const [lastClick, setLastClick] = useState(0);
  // Refs
  const tmpRef = useRef(null);
  if (!targetRef) {
    targetRef = tmpRef;
  }
  const btnRef: RefObject<HTMLButtonElement> = useRef(null);

  // Js Hover State
  const btnHovered = useHover(targetRef);

  // Default loading button
  if (isLoading && !icon && !iconColor) {
    icon = IconNames.save;
  }

  /**
   * Label & Icon Color
   */
  if (!iconColor) {
    if (color) {
      iconColor = color;
    } else if (isSolidOnDark) {
      iconColor = 'currentColor';
    } else {
      switch (type) {
        case ButtonTypes.default:
          iconColor = '--button-default-text-color';
          break;
        case ButtonTypes.secondary:
          iconColor = '--button-secondary-text-color';
          break;
        case ButtonTypes.primary:
          iconColor = '--button-primary-text-color';
          break;
        case ButtonTypes.shimmer:
          iconColor = '--button-shimmer-text-color';
          break;
        case ButtonTypes.muted:
          // The muted colours live in CSS (surface flags), the icon follows the text colour
          iconColor = 'currentColor';
          break;
      }
    }
  }

  if (!iconHoverColor) {
    if (hoverColor) {
      iconHoverColor = hoverColor;
    } else if (isSolidOnDark) {
      iconHoverColor = 'currentColor';
    } else {
      switch (type) {
        case ButtonTypes.default:
          iconHoverColor = '--button-default-hover-text-color';
          break;
        case ButtonTypes.secondary:
          iconHoverColor = '--button-secondary-hover-text-color';
          break;
        case ButtonTypes.primary:
          iconHoverColor = '--button-primary-hover-text-color';
          break;
        case ButtonTypes.shimmer:
          iconHoverColor = '--button-shimmer-hover-text-color';
          break;
        case ButtonTypes.muted:
          iconHoverColor = 'currentColor';
          break;
      }
    }
  } else if (isSolidOnDark) {
    iconHoverColor = 'currentColor';
  } else {
    switch (type) {
      case ButtonTypes.default:
        iconHoverColor = '--button-default-hover-text-color';
        break;
      case ButtonTypes.secondary:
        iconHoverColor = '--button-default-text-color';
        break;
      case ButtonTypes.primary:
        iconHoverColor = '--button-primary-text-color';
        break;
      case ButtonTypes.shimmer:
        iconHoverColor = '--button-shimmer-text-color';
        break;
      case ButtonTypes.muted:
        iconHoverColor = 'currentColor';
        break;
    }
  }

  // A text colour lives in CSS (rest and hover); the icon follows the label unless an icon colour was given
  if (textColor) {
    iconColor = props.iconColor ?? 'currentColor';
    iconHoverColor = props.iconHoverColor ?? 'currentColor';
  }

  const getLabelColor = useCallback(() => {
    if (disabled || textColor) return undefined;
    return hoverColor ? (btnHovered ? hoverColor : color) : color;
  }, [disabled, textColor, btnHovered, hoverColor, color]);

  const followsDefaultLookFace =
    !!icon &&
    !props.iconColor &&
    !props.iconHoverColor &&
    !hoverColor &&
    !disabled &&
    !isFilledInverted &&
    (type === ButtonTypes.primary || type === ButtonTypes.secondary ||
      (type === ButtonTypes.shimmer && !color) ||
      (type === ButtonTypes.default && textColor !== ButtonTextColors.ado));
  const defaultLookIcon = useSyncExternalStore(
    followsDefaultLookFace ? subscribePresetSwitch : subscribeToNoPresetChanges,
    followsDefaultLookFace ? isDefaultLookOverlay : isNotDefaultLookOverlay,
    isNotDefaultLookOverlay,
  );

  const getIconColor = useCallback(() => {
    if (defaultLookIcon) return 'currentColor';
    // Muted & inverted keep following the text colour when disabled; the 0.4 opacity comes from CSS
    if (disabled) return iconFollowsText ? iconColor : undefined;
    return iconHoverColor ? (btnHovered ? iconHoverColor : iconColor) : iconColor;
  }, [defaultLookIcon, disabled, iconFollowsText, btnHovered, iconHoverColor, iconColor]);

  /**
   * Get Button Icon
   */

  const getButtonIconSize = () => {
    if (iconSize) {
      return iconSize;
    }
    return IconSize.small;
  };

  const isIconSizeDifferentOnHover = () => {
    if (iconSize === 'large' || !hoverIconGrow) {
      return false;
    }
    return iconLargeOnHover;
  };

  const getButtonTypeClass = (): string => {
    switch (type) {
      case ButtonTypes.default:
        return styles.buttonDefault;
      case ButtonTypes.primary:
        return styles.buttonPrimary;
      case ButtonTypes.secondary:
        return styles.buttonSecondary;
      case ButtonTypes.shimmer:
        return styles.buttonShimmer;
      case ButtonTypes.muted:
        return styles.buttonMuted;
      default:
        return styles.buttonPrimary;
    }
  };

  const getSizeClass = (): string => {
    switch (size) {
      case ButtonSizes.small:
        return styles.sizeSmall;
      case ButtonSizes.medium:
        return styles.sizeMedium;
      case ButtonSizes.large:
        return styles.sizeLarge;
      case ButtonSizes.extraLarge:
        return styles.sizeExtraLarge;
      default:
        return styles.sizeMedium;
    }
  };

  const BtnIcon = (iconName?: IconNames, enlargeable = false, isLarge = false) => {
    if (!iconName) return null;
    return (
      <span className={enlargeable || isLarge ? styles.buttonIconContainer : ''}>
        <Icon
          type={isLarge ? IconSize.large : getButtonIconSize()}
          className={classNames(styles.buttonIcon, isLoading ? styles.loaderSpinner : '')}
          color={getIconColor()}
          fillColor={iconFillColor}
          hasCircle={disabled || isLoading ? false : iconHasCircle}
          testId={testId ? `${testId}_icon` : ''}
        >
          {iconName}
        </Icon>
      </span>
    );
  };

  const handleButtonClick = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    if (debounce) {
      const now = Date.now();

      if (now - lastClick < debounce) {
        return;
      }
      setLastClick(now);
    }
    if (disabled || isLoading) {
      return;
    }

    // Blur
    if (btnRef && btnRef.current) {
      btnRef?.current?.blur();
    }

    // Callback
    onClick && onClick(e);
  };

  const handleOnMouseDown: React.MouseEventHandler<HTMLSpanElement> = (e) => {
    if (disabled || isLoading) {
      return;
    }

    // Callback
    onMouseDown && onMouseDown(e);
  };

  /**
   * Button Hidden
   */
  if (visible === false) {
    return null;
  }

  /**
   * -------------------------------------------------------------------------------------------------------------------
   * Return View
   * -------------------------------------------------------------------------------------------------------------------
   */
  return (
    <span
      data-testid={testId}
      ref={targetRef}
      className={classNames(styles.buttonContainer, w100 ? styles.buttonContainerFullWidth : '')}
      onClick={handleButtonClick}
      onMouseDown={handleOnMouseDown}
    >
      <button
        ref={btnRef}
        type={htmlType}
        data-testid={`${testId ? `${testId}_` : ''}button`}
        // UI SDK part + state attributes (present-or-absent); classes and DOM unchanged.
        data-slot="button"
        data-disabled={disabled ? '' : undefined}
        data-pressed={isMuted && pressed ? '' : undefined}
        disabled={!!disabled}
        className={classNames(
          'material-ripple',
          styles.button,
          getButtonTypeClass(),
          getSizeClass(),
          className ? className : '',
          children && children?.length ? '' : styles.buttonLabelHidden,
          icon && iconPosition === 'left' ? styles.hasIconLeft : '',
          icon && iconPosition === 'right' ? styles.hasIconRight : '',
          rounded ? styles.shapeRound : '',
          textWrap === 'wrap' ? styles.buttonTextWrap : '',
          blurred ? styles.blurred : '',
          hasInvertedClass ? styles.inverted : '',
          isAccent ? styles.accent : '',
          isMuted && onDark ? styles.onDark : '',
          textColor ? TEXT_COLOR_CLASSES[textColor] : '',
        )}
        aria-pressed={isMuted ? pressed : undefined}
        aria-label={ariaLabel}
      >
        {isMuted && <span className={styles.buttonHoverLayer} aria-hidden="true" />}
        <div className={styles.buttonInnerContainer}>
          {icon && iconPosition === 'left' ? (
            isIconSizeDifferentOnHover() && !isLoading && !disabled ? (
              <div className={styles.iconOnHoverContainer}>
                <div className={styles.iconSmallOnHover}>
                  <Grow in={!btnHovered}>{BtnIcon(icon, true) ?? <></>}</Grow>
                </div>
                <div className={styles.iconLargeOnHover}>
                  <Grow in={btnHovered}>{BtnIcon(icon, false, true) ?? <></>}</Grow>
                </div>
              </div>
            ) : (
              BtnIcon(icon)
            )
          ) : null}

          {children && (
            <Text
              replacements={replacements}
              translate={translate}
              // Forward the raw prop (not the defaulted value) so the rendered Text markup stays unchanged for existing buttons
              textWrap={props.textWrap}
              type={textType ? textType : undefined}
              fontWeight={fontWeight ? fontWeight : FontWeights.medium}
              className={styles.buttonText}
              color={getLabelColor()}
              uppercase={uppercase}
            >
              {children}
            </Text>
          )}

          {icon && iconPosition === 'right' ? (
            isIconSizeDifferentOnHover() && !isLoading && !disabled ? (
              <div className={styles.iconOnHoverContainer}>
                <div className={styles.iconSmallOnHover}>
                  <Grow in={!btnHovered}>{BtnIcon(icon, true) ?? <></>}</Grow>
                </div>
                <div className={styles.iconLargeOnHover}>
                  <Grow in={btnHovered}>{BtnIcon(icon, false, true) ?? <></>}</Grow>
                </div>
              </div>
            ) : (
              BtnIcon(icon)
            )
          ) : null}
        </div>
      </button>
    </span>
  );
};
