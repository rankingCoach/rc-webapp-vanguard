import './InputBase.scss';

import { REGEX } from '@config/regex';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { FormConfigElement, FormFieldType } from '@custom-hooks/useFormConfig';
import { classNames } from '@helpers/classNames';
import { debounce } from '@helpers/debounce';
import { uuidv4 } from '@helpers/generate-uid';
import { preventInput } from '@helpers/input-preventions/prevent-input';
import { isBlockedNumericKey } from '@helpers/input-preventions/prevent-numeric-input';
import { sanitizeHtml } from '@helpers/sanitize-html';
import { highlightedTextMaxLength } from '@helpers/string-helpers';
import { isValidHexColor } from '@helpers/validators/hex-color/hex-color';
import { translationService } from '@services/translation.service';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@vanguard/OverlayStacking/OverlayStackingService';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements } from '@vanguard/Text/Text';
import React, { CSSProperties, MutableRefObject, ReactNode, useEffect, useRef, useState } from 'react';
import {
  type ChangeDetails,
  type ChangeSource,
  detailsFromEvent,
  type NonCancelableChangeDetails,
  type ValueChangeHandler,
  withoutCancel,
} from '../../../primitives/core/change-details';
import type { SelectValueChangeRequest } from '../../../primitives/react/TextField/SelectTextField';
import { type FieldBinding, useFieldBinding } from '../../../primitives/react/form/use-field-binding';
import { Skeleton } from '../../../primitives/react/Skeleton/Skeleton';
import { useResolvedFormConfig } from '../../Form/use-resolved-form-config';
import type { VanguardTextFieldProps } from '../mui-legacy-props';
import { MuiTextField as TextField } from './MuiTextField';
import { chainTextFieldHandler, mergeTextFieldSlots } from './merge-text-field-props';
import { useNumberInputGuard } from './use-number-input-guard';

const BottomContainerRender = (
  label: rcInputBaseProps['label'],
  length: number,
  binding: Pick<FieldBinding, 'validation' | 'errors'>,
  replacements: rcInputBaseProps['replacements'],
  hasError: boolean,
  infoText: rcInputBaseProps['infoText'],
  counter: rcInputBaseProps['counter'],
  maxLength: rcInputBaseProps['maxLength'],
  helperLinkText: rcInputBaseProps['helperLinkText'],
  onHelperLinkClick: rcInputBaseProps['onHelperLinkClick'],
  value: rcInputBaseProps['value'],
  helperLinkDisabled: rcInputBaseProps['helperLinkDisabled'],
  helperLinkHref: rcInputBaseProps['helperLinkHref'],
) => {
  // Text Replacements
  const textReplacements = {
    field_name: label, // Case text contains field_name
    length: length ? length : '0', // Case text contains current input length
    ...(binding.validation as any), //Add the keys from the validation to make sure we have them in input
    ...binding.validation?.replacements, // Error Messages translation variables
    ...replacements, // Info Text translation variables
  };

  // Info Text
  const errorInk = 'var(--vanguard-field-error-ink, var(--e500))';
  let helperText: string | ReactNode = '';
  if (hasError) {
    helperText = (
      <Text
        className={'vanguard-input-error-text'}
        testId="vanguard-input-error-text"
        fontWeight={FontWeights.regular}
        color={errorInk}
        replacements={textReplacements}
        aria-live="polite"
        aria-atomic="true"
      >
        {binding.errors ? binding.errors[0] : null}
      </Text>
    );
  } else if (infoText) {
    helperText = (
      <Text className={'vanguard-input-info-text'} fontWeight={FontWeights.regular} replacements={textReplacements}>
        {infoText}
      </Text>
    );
  }

  // Counter
  let counterComponent;
  if (counter) {
    counterComponent = (
      <Text
        className={'vanguard-input-counter'}
        fontWeight={FontWeights.regular}
        color={hasError ? errorInk : ''}
        translate={false}
      >
        {length ? length : '0'}
        {maxLength && `/${maxLength}`}
      </Text>
    );
  }

  // HelperLink
  let helperLinkComponent;
  if (helperLinkText && onHelperLinkClick) {
    helperLinkComponent = (
      <Link
        onClick={() => {
          onHelperLinkClick(value ?? '');
        }}
        className="vanguard-input-helper-link-button"
        disabled={helperLinkDisabled}
        href={helperLinkHref}
      >
        {helperLinkText}
      </Link>
    );
  }

  // No bottom container
  if (!helperText && !counterComponent && !helperLinkComponent) {
    return null;
  }

  return (
    <span className="vanguard-input-bottom-container">
      <Render if={!!helperText || !!counterComponent}>
        <span className="vanguard-input-bottom-container-line">
          {helperText}
          {counterComponent}
        </span>
      </Render>

      {helperLinkComponent}
    </span>
  );
};

/**
 * Props: Value
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputBaseValueType = string | number | ({ key: string | number; value: string } & Record<string, any>); // @todo test case when number;
export type InputValueProps = {
  value?: InputBaseValueType;
  defaultValue?: string | number; // @todo test case when number;
  valueAsDefaultValue?: boolean;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  infoText?: string;
  id?: string;
  replacements?: TextReplacements;
  triggerChangeOnStateFieldChange?: boolean;
  autoFocus?: boolean;
};

/**
 * Props: Label
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputLabelProps = {
  label?: string | false;
  labelType?: 'floating' | 'static' | 'outer' | 'hidden';
  labelStyle?: CSSProperties;
  /**
   * Hides the "Optional" hint appended to the label of non-required fields.
   * Has no effect on required fields (they never show the hint).
   */
  hideOptionalLabel?: boolean;
};

/**
 * Props: Popover
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputPopoverProps = {
  popoverMessage?: string;
  popoverPosition?: 'top' | 'bottom' | 'left' | 'right';
};

/**
 * Props: Counter
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputCounterProps = {
  counter?: boolean;
  maxLength?: number;
};

/**
 * Props: Helper Link
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputHelperLinkProps = {
  helperLinkText?: string;
  onHelperLinkClick?: (value: InputBaseValueType) => void;
  helperLinkDisabled?: boolean;
  helperLinkHref?: string;
};

/**
 * Props: Highlights
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputHighlightsProps = {
  highlightWords?: string[];
  prohibitedWords?: string[];
  highlightUrl?: boolean;
  highlightUrlType?: 'positive' | 'negative' | 'info';
  highlightLengthExceeded?: boolean;

  onProhibitedWordFound?: (word?: string, config?: FormConfigElement) => void;
  onHighlightWordFound?: (word?: string, config?: FormConfigElement) => void;
};

/**
 * Props: Textarea
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputTextareaProps = {
  multiline?: boolean;
  rows?: number;
  minRows?: number;
  maxRows?: number;
  allowBreakLines?: boolean;
};

/**
 * Props: Select
 * ---------------------------------------------------------------------------------------------------------------------
 */

export type InputSelectProps = {
  select?: boolean;
  nativeSelect?: boolean;
  selectRenderValue?: (key: string) => React.ReactNode;
  selectDisplayEmpty?: boolean;
  menuItemHeight?: number;
  maxMenuItemsUntilScroll?: number;
  theme?: 'default' | 'grey'; // Think about implementing this for other Input Types as well
};

/**
 * Props: Size
 * ---------------------------------------------------------------------------------------------------------------------
 * `small`: the compact 32px filled field (muted fill, no outline at rest, 13px text; a Select gets 12px medium text and
 * a 16px chevron). Meant for toolbars, without a visible label (`labelType="hidden"`).
 */
export type InputSizeProps = {
  size?: 'small' | 'medium';
};

/**
 * Props: Events
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputEventsProps = {
  onFocus?: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement, Element>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement, Element>) => void;
  onKeyUp?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onInput?: (e: React.FormEvent<HTMLDivElement>) => void;
  onChange?: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onClick?: (event: React.MouseEvent) => void;
  onStepUpNumericClick?: (event: React.MouseEvent) => void;
  onStepDownNumericClick?: (event: React.MouseEvent) => void;
};

/**
 * Props: Form Config
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputFormConfigProps = {
  formconfig?: FormConfigElement; // @todo rename to formConfig
  /**
   * F3: bind to the nearest <Form config>'s field of this name, at any depth, without passing `formconfig`.
   * An explicit `formconfig` wins.
   */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  inputRef?: MutableRefObject<HTMLInputElement | HTMLTextAreaElement | null>;
};

/**
 * Props: Adornment Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type InputAdornmentProps = {
  isLoading?: boolean;
  adornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  roundedNumericCTAType?: boolean;
};

type PopoverHighlightVariant = 'basicLink';
export type PopoverHighlightType = {
  /**
   * This determines what we detect at the moment we have only link but in the future we could have regex etc
   * */
  detector: 'link';
  /**
   * This determines the color / hover color of the detected element
   * */
  variant: PopoverHighlightVariant;
};
/**
 * Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type rcInputBaseProps = {
  className?: string;
  formFieldType?: FormFieldType;
  popoverHighlight?: PopoverHighlightType;
  type?: React.InputHTMLAttributes<unknown>['type']; //text|number|password|etc
  children?: React.ReactNode;
  textFieldProps?: VanguardTextFieldProps; //use to set any MUI prop which is not publicly exposed in "rcInputBasePropsBase" type
  testId?: string;
} & InputValueProps &
  InputSizeProps &
  InputAdornmentProps &
  InputLabelProps &
  InputPopoverProps &
  InputCounterProps &
  InputTextareaProps &
  InputSelectProps &
  InputHighlightsProps &
  InputEventsProps &
  InputFormConfigProps &
  InputHelperLinkProps;

export type InputBaseValueChangeHandler = ValueChangeHandler<
  string,
  NonCancelableChangeDetails<'input-change' | 'imperative'>
>;

const SmallSelectChevron = ({ className }: { className?: string }) => (
  <Icon className={classNames(className, 'vanguard-input-select-chevron')} color={'var(--fn-fg-light)'}>
    {IconNames.caretDown}
  </Icon>
);

/**
 * ---------------------------------------------------------------------------------------------------------------------
 * Component: InputBase
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const InputBaseControl = (
  props: rcInputBaseProps & {
    onValueChange?: InputBaseValueChangeHandler;
    onBeforeSelectValueChange?: SelectValueChangeRequest;
    boundValueSync?: 'skip' | 'include-zero';
    readonly?: boolean;
  },
) => {
  const {
    id,
    className,
    formFieldType = 'InputBase',
    type = 'Text',
    roundedNumericCTAType = false,
    value,
    defaultValue,
    valueAsDefaultValue,
    placeholder,
    disabled,
    readonly,
    label,
    labelType = 'floating',
    infoText,
    popoverMessage,
    popoverPosition = 'top',
    multiline,
    rows,
    minRows = 3,
    maxRows = 6,
    allowBreakLines,
    highlightUrl,
    highlightWords,
    prohibitedWords,
    highlightLengthExceeded,
    counter,
    select = false,
    selectRenderValue,
    selectDisplayEmpty,
    menuItemHeight = 36,
    maxMenuItemsUntilScroll = 7,
    formconfig: formconfigProp,
    field,
    index: fieldIndex,
    children,
    onFocus,
    onBlur,
    onKeyUp,
    onKeyDown,
    onInput,
    onClick,
    onChange,
    onValueChange,
    onBeforeSelectValueChange,
    boundValueSync,
    onStepUpNumericClick,
    onStepDownNumericClick,
    testId,
    isLoading,
    adornment,
    endAdornment,
    textFieldProps = {},
    replacements,
    onProhibitedWordFound,
    onHighlightWordFound,
    triggerChangeOnStateFieldChange,
    theme = 'default',
    autoFocus,
    highlightUrlType = 'negative',
    popoverHighlight,
    helperLinkText,
    onHelperLinkClick,
    helperLinkDisabled,
    helperLinkHref,
    labelStyle,
    hideOptionalLabel = false,
    size = 'medium',
  } = props;
  // F3: explicit formconfig (legacy, child-walking Form) or `field` resolved from the nearest Form's context.
  const formconfig = useResolvedFormConfig(formconfigProp, field, fieldIndex);
  // F1 + item 2: the form-binding seam is the one place this input reads and writes its form state.
  const binding = useFieldBinding(formconfig);
  const inputSource = useRef<ChangeSource | undefined>(undefined);

  const isSmall = size === 'small';

  let { maxLength } = props;

  const width = useWindowResize(100);

  /**
   * Form Config
   * -------
   */
  // Component Type
  if (formconfig) {
    binding.fieldType = formFieldType;
  }

  // Input Ref
  let { inputRef } = props;
  if (formconfig) {
    inputRef = binding.inputRef;
  } else if (!inputRef) {
    inputRef = useRef(null);
  }

  // Length field
  const [length, setLength] = useState((value && typeof value === 'string' && value.length) ?? 0);

  /**
   * Select dropdown stacking
   * -------
   * MUI renders the Select dropdown as a Menu (a Modal/Popover portal) pinned to
   * the static `theme.zIndex.modal` (1300). That ignores the OverlayStackingService
   * ledger, so when the Select lives inside a stacked modal/drawer the dropdown
   * paints *behind* the surface that opened it. We register as a 'popover' on open
   * (sitting above everything currently mounted) and release the slot on close.
   */
  const selectMenuIdRef = useRef<string>(`select-menu-${uuidv4()}`);
  const [selectMenuZIndex, setSelectMenuZIndex] = useState(OVERLAY_BASE_Z_INDEX);

  const onSelectMenuOpen = () => {
    setSelectMenuZIndex(OverlayStackingService.register(selectMenuIdRef.current, 'popover'));
  };
  const onSelectMenuClose = () => {
    OverlayStackingService.unregister(selectMenuIdRef.current);
    setSelectMenuZIndex(OVERLAY_BASE_Z_INDEX);
  };
  // Release the slot if the input unmounts while the menu is still open.
  useEffect(() => () => OverlayStackingService.unregister(selectMenuIdRef.current), []);

  // A number input reports value="" for an invalid intermediate (e.g. a lone
  // "-"), which makes MUI drop the floating label onto that character. Track
  // badInput so we can keep the label shrunk while such a value is shown.
  const [numberHasBadInput, setNumberHasBadInput] = useState(false);

  useNumberInputGuard(inputRef, formFieldType === 'InputNumber');

  // Highlights backdrop
  const useBackdrop = Boolean(highlightLengthExceeded || highlightWords || highlightUrl || prohibitedWords);
  const backDropRef = useRef<HTMLDivElement>(null);
  const highlightsRef = useRef<HTMLDivElement>(null);

  const resizeBackdrop = React.useCallback(() => {
    if (useBackdrop && backDropRef.current && inputRef && inputRef.current) {
      const inputRect = inputRef.current.getBoundingClientRect();
      const wrapperRect = backDropRef.current.parentElement?.getBoundingClientRect();
      backDropRef.current.style.height = `${inputRect.height}px`;
      backDropRef.current.style.width = `${inputRect.width}px`;
      if (wrapperRect) {
        // Align the backdrop with the input box (outer/hidden label variants shift the field down)
        backDropRef.current.style.top = `${inputRect.top - wrapperRect.top}px`;
        backDropRef.current.style.left = `${inputRect.left - wrapperRect.left}px`;
      }
      if (highlightsRef.current) {
        // scrollTop/scrollLeft assignment clamps when the mirror is shorter than the
        // textarea (trailing newlines render no final line box under pre-wrap);
        // a transform tracks the textarea exactly
        highlightsRef.current.style.transform = `translate(${-inputRef.current.scrollLeft}px, ${-inputRef.current.scrollTop}px)`;
      }
    }
  }, [useBackdrop, inputRef]);

  const debouncedResizeBackdrop = React.useMemo(() => debounce(resizeBackdrop, 100), [resizeBackdrop]);

  // Keep the backdrop geometry in sync with the textarea whenever TextareaAutosize
  // grows/shrinks (typing, programmatic value changes, container resize)
  useEffect(() => {
    if (!useBackdrop || !inputRef?.current) return;
    const observer = new ResizeObserver(() => resizeBackdrop());
    observer.observe(inputRef.current);
    return () => observer.disconnect();
  }, [useBackdrop, inputRef, resizeBackdrop]);

  useEffect(() => {
    if (typeof value === 'string') {
      setLength(value.length);
    } else {
      setLength(0);
    }
  }, [value]);

  useEffect(() => {
    debouncedResizeBackdrop();
  }, [width, debouncedResizeBackdrop]);

  // The textarea may have grown while the loading skeleton was shown
  // (e.g. AI writing a post) — re-sync geometry once loading ends
  useEffect(() => {
    if (!isLoading) {
      resizeBackdrop();
    }
  }, [isLoading, resizeBackdrop]);

  if (formconfig) {
    if (binding.validation && 'maxLength' in binding.validation) {
      maxLength = binding.validation?.maxLength;
    }
  }

  // Required field
  let { required } = props;
  if (binding.validation?.required === true || binding.validation?.required === false) {
    required = binding.validation?.required;
  }

  // Errors state
  let [hasError, setHasError] = useState(binding.hasError ?? false);
  if (formconfig) {
    hasError = !!binding.hasError;
  }
  if (binding.setHasError) {
    setHasError = binding.setHasError;
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: item 2 behaviour-neutral refactor keeps the pre-existing dependency list (form state now read through `binding`)
  useEffect(() => {
    if (formconfig) {
      binding.hasError = hasError;
    }
  }, [hasError]);

  // Set State Value
  // biome-ignore lint/correctness/useExhaustiveDependencies: item 2 behaviour-neutral refactor keeps the pre-existing dependency list (form state now read through `binding`)
  useEffect(() => {
    if (!formconfig) return;
    binding.hasError = hasError;

    if (boundValueSync === 'skip') {
      setLength(0);
      return;
    }

    const boundValue = binding.value;
    if (!boundValue && !(boundValueSync === 'include-zero' && boundValue === 0)) return;

    const inputElement = binding.inputRef?.current;
    if (formFieldType !== 'Autocomplete' && inputElement) {
      inputElement.value = boundValue;
      if (triggerChangeOnStateFieldChange) {
        onChange?.({ target: { value: boundValue } } as any);
        onValueChange?.(
          inputElement.value,
          withoutCancel(detailsFromEvent('imperative') as ChangeDetails<'imperative'>),
        );
      }
    }
    if (boundValue) setLength(boundValue.length);
  }, [binding.value, boundValueSync]);

  useEffect(() => {
    updateBackdrop(boundValueSync === 'skip' ? '' : binding.value);
    // Re-sync geometry and scroll position after programmatic value changes;
    // the ResizeObserver picks up any later autosize adjustment
    resizeBackdrop();
  }, [binding.value, boundValueSync, prohibitedWords]);
  // Is Valid
  const doValidate = (): boolean => binding.validate();

  useEffect(() => {
    if (value && highlightUrl && typeof value === 'string') {
      updateBackdrop(value);
      resizeBackdrop();
    }
  }, [highlightUrl, value, highlightUrlType]);
  /**
   * UI: Label
   * -------
   */
  const getLabelProps = () => {
    if (!label) return { shrink: true, style: labelStyle };
    if (labelType === 'static') return { shrink: true, style: labelStyle };
    if (labelType === 'outer') return { shrink: true, style: labelStyle };
    if (formFieldType === 'InputNumber' && numberHasBadInput) return { shrink: true, style: labelStyle };
    return null;
  };

  const getLabelTypeClasses = () => {
    if (!label || labelType === 'hidden') return 'vanguard-label-hidden';
    if (labelType === 'outer') return 'vanguard-label-outer';
    return '';
  };

  const getLabel = () => {
    if (!label || labelType === 'hidden') {
      return null;
    }
    return (
      <>
        {translationService.get(label, replacements).value}
        {!required && !hideOptionalLabel && (
          <span
            className={'vanguard-input-label-optional'}
            style={{ color: labelStyle?.color ? `rgb(from ${labelStyle.color} r g b / 0.7)` : undefined }}
          >
            {translationService.get('Optional', undefined).value}
          </span>
        )}
      </>
    );
  };

  /**
   * UI: Adornment
   */

  const roundedNumericTypeCTA = (
    <div style={{ marginRight: '20px', display: 'flex', flexDirection: 'row', gap: '8px', cursor: 'pointer' }}>
      <Icon
        role={'button'}
        testId={'button-step-down'}
        onClick={(e) => {
          if (!readonly) onStepDownNumericClick?.(e);
        }}
        color={'var(--n500)'}
        fillColor={'var(--n100)'}
        hasCircle={true}
      >
        {IconNames.remove}
      </Icon>
      <Icon
        role={'button'}
        testId={'button-step-up'}
        onClick={(e) => {
          if (!readonly) onStepUpNumericClick?.(e);
        }}
        color={'var(--n500)'}
        fillColor={'var(--n100)'}
        hasCircle={true}
      >
        {IconNames.add}
      </Icon>
    </div>
  );

  const showAdornment = (what: React.ReactNode): React.ReactNode | null => {
    if (!what) return null;
    return what;
  };

  const showStartAdornment = (): React.ReactNode | null => {
    return showAdornment(adornment);
  };

  const showEndAdornment = (): React.ReactNode | null => {
    return showAdornment(endAdornment);
  };

  const ownAdornments = {
    ...(adornment ? { startAdornment: showStartAdornment() } : {}),
    ...(endAdornment ? { endAdornment: showEndAdornment() } : {}),
    ...(formFieldType === 'InputNumber' && roundedNumericCTAType ? { endAdornment: roundedNumericTypeCTA } : {}),
  };
  if (Object.keys(ownAdornments).length) {
    textFieldProps.InputProps = { ...textFieldProps.InputProps, ...ownAdornments };
  }

  /**
   * UI: Render Input Bottom Container (InfoText/ErrorMessage, Counter)
   * -------
   */
  const BottomContainer = BottomContainerRender.bind(
    null,
    label,
    length,
    binding,
    replacements,
    hasError,
    infoText,
    counter,
    maxLength,
    helperLinkText,
    onHelperLinkClick,
    value,
    helperLinkDisabled,
    helperLinkHref,
  );

  /**
   * UI: Highlights
   * -------
   */
  const [backdrop, setBackdrop] = useState<{ __html: string }>({ __html: '' });
  const escapeHtml = (text: string) => text?.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const updateBackdrop = (content: string) => {
    if (!useBackdrop) {
      setBackdrop({ __html: '' });
      return;
    }

    // Escape user content so the backdrop text matches the textarea text
    // character-for-character; otherwise sanitizeHtml strips tag-like text
    // (e.g. "<b>") and every highlight after it drifts out of position
    content = escapeHtml(content);

    if (highlightLengthExceeded && maxLength) {
      if (content?.length > maxLength) {
        content = highlightedTextMaxLength(content, maxLength, 'vanguard-input-mark-red');
      }
    }

    if (highlightWords && highlightWords.length) {
      highlightWords.forEach((word) => {
        const escapedWord = escapeHtml(word);
        content = content?.replace(escapedWord, `<span class="vanguard-input-mark-green">${escapedWord}</span>`);
        if (content?.includes(escapedWord) && onHighlightWordFound) {
          onHighlightWordFound(word, formconfig);
        }
      });
    }

    if (prohibitedWords && prohibitedWords.length) {
      prohibitedWords.forEach((word) => {
        const escapedWord = escapeHtml(word);
        content = content?.replace(escapedWord, `<span class="vanguard-input-mark-red">${escapedWord}</span>`);
        if (content?.includes(escapedWord) && onProhibitedWordFound) {
          onProhibitedWordFound(word, formconfig);
        }
      });
    }

    if (highlightUrl) {
      if (content && content.search(REGEX.url) >= 0) {
        let highlightClass = '';
        switch (highlightUrlType) {
          case 'negative':
            highlightClass = 'vanguard-input-mark-red';
            break;
          case 'positive':
            highlightClass = 'vanguard-input-mark-green';
            break;
          case 'info':
            highlightClass = 'vanguard-input-mark-blue';
            break;
        }
        content = content.replace(REGEX.url, `<span class="${highlightClass}">$&</span>`);
      }
    }

    const sanitizedContent = sanitizeHtml(content, {
      allowedAttributes: { span: ['class'] },
      allowedClasses: ['vanguard-input-mark-red', 'vanguard-input-mark-green', 'vanguard-input-mark-blue'],
    });
    setBackdrop({ __html: sanitizedContent });
  };

  /**
   * UI: Placeholder
   */
  const getPlaceholder = (): string | undefined => {
    if (placeholder) {
      return translationService.get(placeholder, replacements).value;
    }
    return undefined;
  };

  /**
   * UI: Apply Popover
   */
  const applyPopover = (children: React.ReactElement) => {
    if (popoverMessage) {
      return (
        <Popover position={popoverPosition} message={popoverMessage} wrapChildren={false}>
          {children}
        </Popover>
      );
    }
    return children;
  };

  /**
   * Input Type: Textarea
   * -------
   */
  const getTextareaProps = () => {
    if (!multiline) return null;

    return {
      multiline,
      rows,
      minRows,
      maxRows,
    };
  };

  /**
   * Input Type: Select
   * -------
   */
  const getSelectSlotDefaults = () => {
    if (!select) return undefined;

    return {
      renderValue: selectRenderValue,
      ...(onBeforeSelectValueChange ? { onBeforeValueChange: onBeforeSelectValueChange } : {}),
      onOpen: onSelectMenuOpen,
      onClose: onSelectMenuClose,
      ...(isSmall ? { IconComponent: SmallSelectChevron } : {}),
      MenuProps: {
        // Keep the dropdown above the modal or drawer that opened it.
        style: { zIndex: selectMenuZIndex },
        slotProps: { paper: { style: { maxHeight: menuItemHeight * maxMenuItemsUntilScroll } } },
      },
    };
  };

  /**
   * Events
   * -------
   */
  const onFocusFn = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement, Element>) => {
    onFocus && onFocus(e);
  };
  const onBlurFn = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement, Element>) => {
    onBlur && onBlur(e);
  };

  const onKeyUpFn = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyUp && onKeyUp(e);
  };
  const onKeyDownFn = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown && onKeyDown(e);
    if (e.code === 'Enter' && !allowBreakLines) {
      e.preventDefault();
    }

    const isShortcut = e.ctrlKey || e.metaKey || e.altKey;
    if (formFieldType === 'InputNumber' && !isShortcut && isBlockedNumericKey(e.key)) {
      e.preventDefault();
    }

    preventInput(e, formconfig, value as any);
  };

  const onInputFn = (e: React.FormEvent<HTMLDivElement>) => {
    onInput && onInput(e);
    if (formFieldType === 'InputNumber') {
      setNumberHasBadInput(!!inputRef.current?.validity?.badInput);
    }
  };
  const onClickFn = (e: React.MouseEvent) => {
    onClick && onClick(e);
  };

  const onChangeFn = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onChange && onChange(e);
    if (onValueChange) {
      const details = detailsFromEvent('input-change', e.nativeEvent) as ChangeDetails<'input-change'>;
      if (inputSource.current && (details.source === 'virtual' || details.source === 'programmatic')) {
        details.source = inputSource.current;
      }
      inputSource.current = undefined;
      onValueChange(String(e.target?.value ?? e.currentTarget?.value ?? ''), withoutCancel(details));
    }

    let valueInChangeFn: any;

    if (formconfig) {
      if (binding.canWrite) {
        if (
          formFieldType == 'InputBase' ||
          formFieldType == 'Input' ||
          formFieldType == 'InputNumber' ||
          formFieldType == 'ColorPicker'
        ) {
          valueInChangeFn = binding.toStored(e.currentTarget.value);
          // scalar only (array writes store the mapped value as-is): number parsing, hex-only colours
          binding.write(valueInChangeFn, (value) => {
            if (formFieldType == 'InputNumber') return { value: parseInt(value as string) };
            if (formFieldType == 'ColorPicker') return isValidHexColor(value as string) ? { value } : { skip: true };
            return { value };
          });
        }
        if (formFieldType == 'Textarea') {
          valueInChangeFn = e.currentTarget.value;

          if (!allowBreakLines) {
            // remove breaklines if text was pasted
            valueInChangeFn = e.currentTarget.value.replace(/(\r\n|\n|\r)/gm, ' ');
          }

          valueInChangeFn = binding.toStored(valueInChangeFn);
          binding.write(valueInChangeFn);
        }
        if (formFieldType == 'Select') {
          valueInChangeFn = binding.toStored(e.currentTarget?.value || e.target?.value);
          binding.write(valueInChangeFn);
        }
      }

      // Validate field
      debounce(() => {
        console.log('VALIDATIIIIIING');
        doValidate();
      }, 100);

      // MUI Select updates its native input asynchronously after the change
      // event, so eagerly sync the DOM ref to prevent getValue() reading
      // a stale value during change detection.
      if (formFieldType === 'Select' && binding.inputRef?.current) {
        binding.inputRef.current.value = e.target?.value ?? '';
      }
      // Form Callback
      binding.notifyChange();
    } else {
      valueInChangeFn = e.currentTarget?.value ?? '';
    }

    if (valueInChangeFn && typeof valueInChangeFn === 'string') {
      setLength(valueInChangeFn.length);
    } else {
      setLength(0);
    }
    //setInnerValue(valueInChangeFn);

    if (useBackdrop) {
      if (allowBreakLines) {
        updateBackdrop(e.currentTarget.value);
      } else {
        // remove breaklines if text was pasted
        updateBackdrop(e.currentTarget.value.replace(/(\r\n|\n|\r)/gm, ' '));
      }
      // Measuring synchronously here would read the pre-growth size; wait until
      // TextareaAutosize has recomputed its height before syncing geometry/scroll
      requestAnimationFrame(resizeBackdrop);
    }
  };

  const onPasteFn = () => {
    setTimeout(() => {
      // Resize backdrops size according to textarea component itself, and it's content
      resizeBackdrop();
    }, 0);
  };

  const onScrollFn = () => {
    // Backdrop scroll has to be same as inputRef's for correct highlights
    resizeBackdrop();
  };

  const fieldHandlers = {
    onFocus: chainTextFieldHandler(onFocusFn, textFieldProps.onFocus),
    onBlur: chainTextFieldHandler(onBlurFn, textFieldProps.onBlur),
    onKeyUp: chainTextFieldHandler(onKeyUpFn, textFieldProps.onKeyUp),
    onKeyDown: chainTextFieldHandler(onKeyDownFn, textFieldProps.onKeyDown),
    onInput: chainTextFieldHandler(onInputFn, textFieldProps.onInput),
    onChange: chainTextFieldHandler(onChangeFn, textFieldProps.onChange),
    onPaste: chainTextFieldHandler((_event: React.ClipboardEvent<HTMLDivElement>) => onPasteFn(), textFieldProps.onPaste),
  };
  const slotProps = mergeTextFieldSlots(
    textFieldProps,
    getSelectSlotDefaults(),
    ownAdornments,
    onScrollFn,
    fieldHandlers,
    Boolean(textFieldProps.select ?? select),
    readonly,
  );

  /**
   * -------------------------------------------------------------------------------------------------------------------
   * Return View
   * -------------------------------------------------------------------------------------------------------------------
   */

  // Note: cache should not be re-used by repeated calls to JSON.stringify.
  return applyPopover(
    <div
      className={classNames(
        'vanguard-input',
        className,
        getLabelTypeClasses(),
        theme === 'grey' ? 'vanguard-input-grey' : '',
        isSmall ? 'vanguard-input-small' : '',
        isLoading ? 'vanguard-input-loading' : '',
        roundedNumericCTAType ? 'vanguard-input-type-number-rounded' : '',
        formFieldType === 'ColorPicker' ? 'vanguard-input-type-colorpicker' : '',
      )}
      onClick={(e) => onClickFn(e)}
      onKeyDownCapture={
        onValueChange
          ? () => {
              inputSource.current = 'keyboard';
            }
          : undefined
      }
      onPointerDownCapture={
        onValueChange
          ? (event) => {
              inputSource.current = detailsFromEvent('input-change', event).source;
            }
          : undefined
      }
      onBlurCapture={
        onValueChange
          ? () => {
              inputSource.current = undefined;
            }
          : undefined
      }
    >
      <div className={'vanguard-input-backdrop'} ref={backDropRef}>
        <div className={'vanguard-input-highlights'} ref={highlightsRef} dangerouslySetInnerHTML={backdrop} />
      </div>

      <Render if={isLoading && formFieldType == 'Textarea'}>
        <div className={'vanguard-input-skeleton'}>
          {[...Array(Math.min(minRows, maxRows))].map((e, i) => (
            <Skeleton key={i} height={16} width={'100%'} />
          ))}
          <Skeleton height={16} width={'80%'} />
        </div>
      </Render>

      <Render
        if={
          isLoading &&
          (formFieldType == 'Input' ||
            formFieldType == 'InputBase' ||
            formFieldType == 'InputNumber' ||
            formFieldType == 'Autocomplete')
        }
      >
        <div className={'vanguard-input-skeleton'}>
          <Skeleton height={42} width={'100%'} />
        </div>
      </Render>

      <TextField
        autoFocus={autoFocus}
        variant={'outlined'}
        id={id}
        data-testid={testId}
        fullWidth={true}
        label={getLabel()}
        InputLabelProps={getLabelProps() ?? undefined}
        type={type}
        value={valueAsDefaultValue ? undefined : value}
        defaultValue={valueAsDefaultValue ? value : defaultValue}
        placeholder={getPlaceholder()}
        helperText={<BottomContainer />}
        error={hasError}
        required={required}
        disabled={disabled}
        role={'textbox'}
        {...getTextareaProps()}
        select={select || undefined}
        inputRef={inputRef}
        {...textFieldProps}
        {...fieldHandlers}
        slotProps={slotProps}
      >
        {children}
      </TextField>
    </div>,
  );
};

export const InputBase: (props: rcInputBaseProps) => ReturnType<typeof InputBaseControl> = InputBaseControl;
