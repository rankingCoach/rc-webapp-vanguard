import type { BusinessDirectoriesDivergenceType } from '@common/BusinessDirectoriesCard/types';
import { OpeningTimes } from '@common/OpeningTimes/OpeningTimes';
import { classNames } from '@helpers/classNames';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Check, X } from 'lucide-react';
import styles from './DirectoryPhoneFields.module.scss';

const fieldOrder = new Map(
  ['Name', 'Address', 'Phone', 'Website', 'Opening times'].map((field, index) => [field, index]),
);

export function DirectoryPhoneFields({ divergences }: { divergences: readonly BusinessDirectoriesDivergenceType[] }) {
  const ordered = [...divergences].sort(
    (a, b) => (fieldOrder.get(a.fieldReadable) ?? 999) - (fieldOrder.get(b.fieldReadable) ?? 999),
  );
  return (
    <div className={styles.phoneFields}>
      {ordered.map(({ fieldReadable, inSync, theirValue }) => {
        const Mark = inSync ? Check : X;
        const valueWeight = inSync ? FontWeights.regular : FontWeights.bold;
        // the warning text colour of the surfaces ($text-warning)
        const valueColor = inSync ? TEXT_INK_LIGHT : 'var(--vgk-role-warn-fg, light-dark(#9a5806, #ef8700))';
        return (
          <div
            key={fieldReadable}
            className={classNames(styles.phoneField, !inSync && styles.phoneFieldDiffers)}
            data-testid={`directory-row-field-${fieldReadable.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className={styles.phoneMark} aria-hidden="true">
              <Mark size={14} strokeWidth={2.25} />
            </span>
            <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK}>
              {fieldReadable}
            </Text>
            <div className={styles.phoneValue}>
              {typeof theirValue === 'object' && theirValue !== null ? (
                <OpeningTimes
                  {...theirValue}
                  simplified
                  maxRows={3}
                  showMoreIndicator
                  textType={TextTypes.textCaption}
                  textWeight={valueWeight}
                  textColor={valueColor}
                />
              ) : (
                <Text type={TextTypes.textCaption} fontWeight={valueWeight} color={valueColor} translate={!theirValue}>
                  {typeof theirValue === 'string' && theirValue ? theirValue : 'Not found'}
                </Text>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
