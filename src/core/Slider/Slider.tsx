// Ported from @mui/material@9.5.0 Slider/Slider.js, Slider/SliderValueLabel.js (MIT)
// Own-core MUI markup: internal `cx` (clsx semantics, as MUI emits), not the public classNames helper (track h).
import { cx } from '../../primitives/react/class-names';
import './Slider.scss';

import { FormConfigElement } from '@custom-hooks/useFormConfig';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { MutableRefObject, useEffect, useState } from 'react';
import { type ChangeDetails, detailsFromEvent, type ValueChangeHandler } from '../../primitives/core/change-details';
import { useFieldBinding } from '../../primitives/react/form/use-field-binding';
import { useVanguardTypography } from '../../primitives/react/typography-context';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { HIDDEN_INPUT_STYLE, type SliderCommitHandler, type SliderValue, useOwnSlider, valueToPercent } from './use-own-slider';

/** Why the value changed and the index of the thumb moved by an interaction. */
export type SliderChangeDetails =
  | (ChangeDetails<'imperative'> & { activeThumb?: undefined })
  | (ChangeDetails<'track-press' | 'drag' | 'step-key' | 'input-change'> & { activeThumb: number });

const sliderReason = (event: Event) => {
  if (event.type === 'pointerdown' || event.type === 'touchstart') return 'track-press';
  if (event.type === 'pointermove' || event.type === 'touchmove') return 'drag';
  if (event.type === 'keydown') return 'step-key';
  return 'input-change';
};

/**
 * Props @todo Implement formConfig integration
 * ---------------------------------------------------------------------------------------------------------------------
 */
export interface SliderProps {
  value: number | number[];
  min: number;
  max: number;
  step?: number;
  marks?: { value: number; label: string }[];
  onChangeCommitted?: SliderCommitHandler;
  /**
   * Reports a single value or a range. An unset form value is reported as undefined on synchronization.
   * Cancel a user request to keep the thumb and bound field at their current values.
   */
  onValueChange?: ValueChangeHandler<SliderValue | undefined, SliderChangeDetails>;
  disabled?: boolean;
  valueLabelDisplay?: 'auto' | 'on' | 'off';
  type?: 'default' | 'simple' | 'primary';
  size?: 'default' | 'small';
  targetRef?: MutableRefObject<HTMLInputElement | null>;
  formconfig?: FormConfigElement;
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  externalControlled?: boolean;
}

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const Slider = (props: SliderProps) => {
  const {
    value,
    min,
    max,
    step = 1,
    marks,
    onChangeCommitted,
    onValueChange,
    disabled,
    valueLabelDisplay = 'off',
    type = 'default',
    size = 'default',
    formconfig: formconfigProp,
    field,
    index: fieldIndex,
    externalControlled = false,
  } = props;
  // F3: explicit formconfig (legacy) or `field` resolved from the nearest Form's context.
  const formconfig = useResolvedFormConfig(formconfigProp, field, fieldIndex);
  // F3 `field` path stores the value; the legacy formconfig path keeps its known no-op (decision log).
  const boundViaField = !formconfigProp && Boolean(formconfig);
  // Item 2: one binding for reads; writes stay on the `field` path only (boundViaField gate below).
  const binding = useFieldBinding(formconfig);

  let { targetRef } = props;
  const [controlledValue, setControlledValue] = useState<SliderValue | undefined>(value);

  /**
   * FormConfig
   */
  // biome-ignore lint/correctness/useExhaustiveDependencies: item 2 behaviour-neutral refactor keeps the pre-existing dependency list (form state now read through `binding`)
  useEffect(() => {
    if (binding.inputRef) {
      binding.fieldType = 'Slider';

      if (targetRef) {
        binding.inputRef = targetRef;
      } else {
        targetRef = binding.inputRef;
      }
    }
  }, []);

  useEffect(() => {
    const formValue = binding.value ?? undefined;
    if (formValue !== undefined || !externalControlled) setControlledValue(formValue);
    onValueChange?.(formValue, detailsFromEvent('imperative') as ChangeDetails<'imperative'>);
  }, [binding.value]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the controlled value is synchronized when the value prop changes
  useEffect(() => {
    if (formconfig) binding.callSetter(value);
    if (!formconfig || !externalControlled) setControlledValue(value);
    onValueChange?.(value, detailsFromEvent('imperative') as ChangeDetails<'imperative'>);
  }, [value]);

  /**
   * Handle On Change
   */
  const handleOnChange = (event: Event, value: SliderValue, activeThumb: number) => {
    // assign, not spread: spreading would copy the `canceled` getter as a fixed value
    const details = Object.assign(detailsFromEvent(sliderReason(event), event), {
      activeThumb,
    }) as SliderChangeDetails;
    onValueChange?.(value, details);
    if (details.canceled) return false;

    if (!externalControlled) {
      setControlledValue(value);
    }

    if (boundViaField) {
      binding.writeScalar(value);
      binding.notifyChange();
    }
    return true;
  };

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer className={`vng-slider-container vng-slider-${type} vng-slider-size-${size}`}>
      <OwnSlider
        rootRef={targetRef}
        min={min}
        max={max}
        step={step}
        value={controlledValue}
        marks={marks}
        onChange={handleOnChange}
        onChangeCommitted={onChangeCommitted}
        disabled={disabled}
        valueLabelDisplay={valueLabelDisplay}
        inlineThumbLayers={type !== 'primary'}
      />
    </ComponentContainer>
  );
};

interface OwnSliderProps {
  rootRef?: MutableRefObject<HTMLInputElement | null>;
  min: number;
  max: number;
  step: number | null;
  value: SliderValue | undefined;
  marks?: { value: number; label: string }[];
  onChange: (event: Event, value: SliderValue, activeThumb: number) => boolean;
  onChangeCommitted?: SliderCommitHandler;
  disabled?: boolean;
  valueLabelDisplay: 'auto' | 'on' | 'off';
  /** MUI's inline z-index on a held or moved thumb. `false`: the stylesheet layers the thumbs (type `primary`). */
  inlineThumbLayers: boolean;
}

/**
 * MUI 9.5 Slider's DOM for the props Vanguard passes (horizontal, color primary, size medium, track normal): root
 * span > rail, track (inline left/width), marks + mark labels, one thumb per value (inline left + z-index/pointer
 * events) holding the hidden range input and, unless valueLabelDisplay is 'off', the value label. Same classes incl.
 * MUI's duplicated thumb tokens. Behaviour from use-own-slider.ts; emotion's rules in _Slider.compat.scss.
 */
const OwnSlider = (props: OwnSliderProps) => {
  const { min, max, step, marks: marksProp, disabled = false, valueLabelDisplay, onChange, onChangeCommitted } = props;
  const s = useOwnSlider({
    value: props.value,
    min,
    max,
    step,
    marks: marksProp ?? false,
    disabled,
    onChange,
    onChangeCommitted,
    rootRef: props.rootRef as never,
  });
  const marked = s.marks.length > 0 && s.marks.some((m) => m.label);
  const vgType = useVanguardTypography() === 'vanguard' ? 'vg-typography-vanguard' : undefined;
  return (
    <span
      ref={s.rootRef}
      data-vg-core=""
      data-slot={'slider'}
      data-disabled={disabled ? '' : undefined}
      data-dragging={s.dragging ? '' : undefined}
      className={cx(
        'MuiSlider-root',
        disabled && 'Mui-disabled',
        s.dragging && 'MuiSlider-dragging',
        marked && 'MuiSlider-marked',
        'MuiSlider-colorPrimary',
        'MuiSlider-sizeMedium',
        vgType,
      )}
      onPointerDown={s.onRootPointerDown}
    >
      <span data-vg-core="" data-slot={'slider-rail'} className={'MuiSlider-rail'} />
      <span
        data-vg-core=""
        data-slot={'slider-track'}
        style={{ left: `${s.trackOffset}%`, width: `${s.trackLeap}%` }}
        className={'MuiSlider-track'}
      />
      {s.marks
        .filter((mark) => mark.value >= min && mark.value <= max)
        .map((mark, index) => {
          const percent = valueToPercent(mark.value, min, max);
          const markActive = s.range
            ? mark.value >= s.values[0] && mark.value <= s.values[s.values.length - 1]
            : mark.value <= s.values[0];
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: positional key, parity with @mui/material 9.5.0 Slider marks; data-index pairs mark and label (SL3)
            <React.Fragment key={index}>
              <span
                data-index={index}
                data-vg-core=""
                data-slot={'slider-mark'}
                style={{ left: `${percent}%` }}
                className={cx('MuiSlider-mark', markActive && 'MuiSlider-markActive')}
              />
              {mark.label != null ? (
                <span
                  aria-hidden={true}
                  data-index={index}
                  data-vg-core=""
                  data-slot={'slider-mark-label'}
                  style={{ left: `${percent}%` }}
                  className={cx(
                    'MuiSlider-markLabel',
                    'MuiSlider-markLabel',
                    markActive && 'MuiSlider-markLabelActive',
                  )}
                >
                  {mark.label}
                </span>
              ) : null}
            </React.Fragment>
          );
        })}
      {s.values.map((value, index) => {
        const percent = valueToPercent(value, min, max);
        const open = s.open === index || s.active === index || valueLabelDisplay === 'on';
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: thumb identity is its sorted rank (data-index, focusThumb), parity with @mui/material 9.5.0; a value key remounts the input on every step (SL1)
            key={index}
            data-index={index}
            data-vg-core=""
            data-slot={'slider-thumb'}
            {...s.thumbHandlers}
            className={cx(
              'MuiSlider-thumb',
              disabled && 'Mui-disabled',
              'MuiSlider-thumb',
              disabled && 'Mui-disabled',
              s.active === index && 'Mui-active',
              s.focusedThumbIndex === index && 'Mui-focusVisible',
            )}
            style={{
              left: `${percent}%`,
              ...s.getThumbStyle(index),
              ...(!props.inlineThumbLayers && { zIndex: undefined }),
            }}
          >
            <input
              data-index={index}
              aria-valuenow={value}
              aria-orientation="horizontal"
              aria-valuemax={max}
              aria-valuemin={min}
              type="range"
              min={min}
              max={max}
              step={step === null && marksProp ? 'any' : (step ?? undefined)}
              disabled={disabled}
              {...s.inputHandlers}
              style={HIDDEN_INPUT_STYLE}
              value={s.values[index]}
            />
            {valueLabelDisplay === 'off' ? null : (
              <span
                data-vg-core=""
                data-slot={'slider-value-label'}
                className={cx(open && 'MuiSlider-valueLabelOpen', 'MuiSlider-valueLabel')}
                aria-hidden={true}
              >
                <span className={'MuiSlider-valueLabelCircle'}>
                  <span className={'MuiSlider-valueLabelLabel'}>{value}</span>
                </span>
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
};
