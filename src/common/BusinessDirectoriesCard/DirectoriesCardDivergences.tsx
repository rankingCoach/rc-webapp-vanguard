import styles from './DirectoriesCardDivergences.module.scss';
import { OpeningTimes, type OpeningHoursType } from '@common/OpeningTimes/OpeningTimes';
import { classNames } from '@helpers/classNames';
import { useMemo } from 'react';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import type { BusinessDirectoriesDivergenceType } from './types';

export type BusinessDirectoriesCardCollapseProps = {
  divergences: readonly BusinessDirectoriesDivergenceType[];
  showOnlyKeyFields?: boolean;
  variant?: 'list' | 'compact';
};

export const DirectoriesCardDivergences = (props: BusinessDirectoriesCardCollapseProps) => {
  const { divergences, showOnlyKeyFields = false, variant = 'list' } = props;
  const renderOpeningHours = (hours: string | OpeningHoursType | null | undefined, className?: string) =>
    hours && typeof hours !== 'string' ? (
      <OpeningTimes {...hours} className={className} simplified maxRows={3} showMoreIndicator />
    ) : null;

  // Filter and sort divergences
  const filteredDivergences = useMemo(() => {
    const keyFields = ['Name', 'Address', 'Phone'];

    const items = showOnlyKeyFields ? divergences.filter((d) => keyFields.includes(d.fieldReadable)) : divergences;

    const fieldOrder = ['Name', 'Address', 'Phone', 'Website', 'Opening times'];
    return [...items].sort((a, b) => {
      const indexA = fieldOrder.indexOf(a.fieldReadable);
      const indexB = fieldOrder.indexOf(b.fieldReadable);
      return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
    });
  }, [divergences, showOnlyKeyFields]);

  if (filteredDivergences.length === 0) {
    return null;
  }

  const renderStatusIcon = (inSync: boolean) => (
    <Icon
      type={IconSize.small}
      color={inSync ? '--s500' : '--e500'}
      fillColor={inSync ? 'var(--s100)' : 'var(--e100)'}
      hasCircle={true}
    >
      {inSync ? IconNames.check : IconNames.close}
    </Icon>
  );

  if (variant === 'compact') {
    return (
      <div>
        <table className={styles.compactTable} data-testid={'DirectoriesCardDivergences_Table'}>
          {/* Hidden on screen, where the icons and the field names speak for themselves; kept for screen readers. */}
          <thead className={styles.visuallyHidden}>
            <tr>
              <th scope={'col'}>
                <Text type={TextTypes.textHelp}>{'Status'}</Text>
              </th>
              <th scope={'col'} colSpan={2}>
                <Text type={TextTypes.textHelp}>{'Field'}</Text>
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredDivergences.map((item, index) => {
              const isOpeningTimes = item.fieldReadable === 'Opening times';
              return (
                <tr key={index}>
                  <td className={styles.compactStatusCell}>
                    <span className={styles.statusIcon}>{renderStatusIcon(item.inSync)}</span>
                  </td>
                  <th scope={'row'} className={styles.compactFieldCell}>
                    <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium}>
                      {item.fieldReadable}
                    </Text>
                  </th>
                  <td className={styles.compactValueCell}>
                    {isOpeningTimes &&
                      !!item.theirValue &&
                      renderOpeningHours(item.theirValue, styles.openingHoursInTable)}
                    {!isOpeningTimes && typeof item.theirValue === 'string' && !!item.theirValue && (
                      <Text type={TextTypes.textHelp} translate={false}>
                        {item.theirValue}
                      </Text>
                    )}
                    {!item.theirValue && (
                      <Text type={TextTypes.textHelp} color={'var(--fn-fg-light)'}>
                        {'Not found'}
                      </Text>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className={classNames(styles.container, showOnlyKeyFields && styles.containerWithTopPadding)}>
      <div>
        <table className={classNames(styles.table)}>
          <tbody>
            {filteredDivergences.map((item, index) => {
              return (
                <tr key={index}>
                  <td>
                    <Text type={TextTypes.textHelp} color={'var(--fn-fg-lightest)'}>
                      {item.fieldReadable}
                    </Text>
                  </td>
                  <td>
                    <div className={styles.valueContainer}>
                      {/* Opening hours - special handling */}
                      <Render if={item.fieldReadable === 'Opening times' && !!item.theirValue}>
                        {renderOpeningHours(item.theirValue)}
                        <Icon
                          type={IconSize.small}
                          color={item.inSync ? '--s500' : '--e500'}
                          fillColor={item.inSync ? 'var(--s100)' : 'var(--e100)'}
                          hasCircle={true}
                        >
                          {item.inSync ? IconNames.check : IconNames.close}
                        </Icon>
                      </Render>

                      {/* Regular text fields */}
                      <Render if={item.fieldReadable !== 'Opening times' && typeof item.theirValue === 'string' && !!item.theirValue}>
                        <Text
                          translate={false}
                          type={TextTypes.textHelp}
                          ellipsis={item.fieldReadable === 'Name' || item.fieldReadable === 'Website'}
                          textWrap={
                            item.fieldReadable === 'Name' || item.fieldReadable === 'Website' ? 'no-wrap' : 'wrap'
                          }
                          maxWidth={220}
                          wordBreak={item.inSync ? undefined : 'break-word'}
                        >
                          {typeof item.theirValue === 'string' ? item.theirValue : undefined}
                        </Text>
                        <Icon
                          type={IconSize.small}
                          color={item.inSync ? '--s500' : '--e500'}
                          fillColor={item.inSync ? 'var(--s100)' : 'var(--e100)'}
                          hasCircle={true}
                        >
                          {item.inSync ? IconNames.check : IconNames.close}
                        </Icon>
                      </Render>

                      <Render if={!item.theirValue && !item.inSync}>
                        <Text translate={true} type={TextTypes.textHelp}>
                          {'Not found'}
                        </Text>
                        <Icon type={IconSize.small} color={'--e500'} fillColor={'var(--e100)'} hasCircle={true}>
                          {IconNames.close}
                        </Icon>
                      </Render>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
