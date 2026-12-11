import React, { ReactNode } from 'react';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Popover } from '@vanguard/Popover/Popover';
import { classNames } from '@helpers/classNames';
import styles from './MediaOptionTiles.module.scss';

export interface MediaOptionTilesOption<ValueType extends string = string> {
  value: ValueType;
  labelText: string;
  /** The small drawing above the label — a lockup diagram, an aspect-ratio frame. Inherits `currentColor`. */
  glyph: ReactNode;
  /** Hover explanation, so the caption under the glyph can stay one word. */
  infoText?: string;
}

export interface MediaOptionTilesProps<ValueType extends string = string> {
  /** Radio group name — must be unique within the form. */
  name: string;
  groupLabel: string;
  value: ValueType;
  options: MediaOptionTilesOption<ValueType>[];
  /**
   * `tall` doubles the glyph box (64px instead of 32px) — for glyphs that are PICTURES the customer must
   * recognise (the business-logo editor renders the logo itself into the tiles), not line diagrams.
   */
  glyphHeight?: 'regular' | 'tall';
  disabled?: boolean;
  /**
   * `NoInfer` so `value` and `options` alone decide `ValueType`. A caller hands its `useState` setter
   * straight in, and a `Dispatch<SetStateAction<T>>` parameter is `T | ((previous: T) => T)` — as an
   * inference site that function member fails the `extends string` constraint, and `ValueType` silently
   * collapsed to the `string` default, taking the typo check with it.
   */
  onChange: (value: NoInfer<ValueType>) => void;
  testId?: string;
}

/**
 * One exclusive choice as a row of equal tiles, each a small drawing over a one-word caption. Used where the
 * options are LAYOUTS (where the name sits, which shape the logo has): the drawing answers the question at a
 * glance, which a sentence like "Symbol left, name right" never does, and the whole group costs one row.
 *
 * Real radio inputs underneath (visually hidden, not `display: none`) so arrow keys, Tab and screen readers keep
 * working — the tile is the input's own `<label>`.
 *
 * Generic over the value the way Vanguard's own `RadioButtonGroup<ValueType>` is, so a caller holding a union
 * (`"1:1" | "4:3" | "16:9"`) keeps it end to end instead of widening to `string` and losing the typo check.
 */
export const MediaOptionTiles = <ValueType extends string>(props: MediaOptionTilesProps<ValueType>) => {
  const { name, groupLabel, value, options, glyphHeight, disabled, onChange, testId } = props;

  return (
    <fieldset className={styles.group} data-testid={testId}>
      <legend className={styles.groupLabel}>
        <Text type={TextTypes.text} fontWeight={FontWeights.medium}>
          {groupLabel}
        </Text>
      </legend>

      {/* `wrapChildren={false}` keeps the DOM identical whether or not an option carries an infoText —
          Popover renders its span wrapper only when it has a message, so a wrapper would otherwise become
          the grid item on some tiles only. */}
      <div className={styles.tiles}>
        {options.map((option) => (
          <Popover key={option.value} message={option.infoText} position={'top'} wrapChildren={false}>
            <label className={classNames(styles.tile, option.value === value ? styles.tileSelected : '')}>
              <input
                className={styles.input}
                type={'radio'}
                name={name}
                value={option.value}
                checked={option.value === value}
                disabled={disabled}
                onChange={() => onChange(option.value)}
              />
              <span className={classNames(styles.glyph, glyphHeight === 'tall' ? styles.glyphTall : '')}>
                {option.glyph}
              </span>
              <Text type={TextTypes.textCaption} fontWeight={FontWeights.medium}>
                {option.labelText}
              </Text>
            </label>
          </Popover>
        ))}
      </div>
    </fieldset>
  );
};
