import type { BusinessDirectoriesDivergenceType } from '@common/BusinessDirectoriesCard/types';
import { OpeningTimes } from '@common/OpeningTimes/OpeningTimes';
import { classNames } from '@helpers/classNames';
import { Text } from '@vanguard/Text/Text';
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
        return (
          <div
            key={fieldReadable}
            className={classNames(styles.phoneField, !inSync && styles.phoneFieldDiffers)}
            data-testid={`directory-row-field-${fieldReadable.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className={styles.phoneMark} aria-hidden="true">
              <Mark size={14} strokeWidth={2.25} />
            </span>
            <Text className={styles.phoneFieldName}>{fieldReadable}</Text>
            <div className={styles.phoneValue}>
              {typeof theirValue === 'object' && theirValue !== null ? (
                <OpeningTimes {...theirValue} simplified maxRows={3} showMoreIndicator />
              ) : (
                <Text translate={!theirValue}>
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
