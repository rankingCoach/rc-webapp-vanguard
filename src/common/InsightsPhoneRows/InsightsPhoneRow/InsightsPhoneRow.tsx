import styles from './InsightsPhoneRow.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface InsightsPhoneFigure {
  /** Stable key of the figure, used in its test id. */
  key: string;
  /** The table column's label (a translation key). */
  label: string;
  /** The value as the API reports it (money and rates come formatted); missing values show "–". */
  value?: string | number | null;
}

export interface InsightsPhoneRowData {
  id: string;
  /** The keyword or search term. */
  name: string;
  figures: InsightsPhoneFigure[];
}

export interface InsightsPhoneRowProps {
  row: InsightsPhoneRowData;
  testId: string;
}

/** One table row on a phone: the name on its own line, the figures (label over value) under it in three columns. */
export const InsightsPhoneRow = (props: InsightsPhoneRowProps) => {
  const { row, testId } = props;

  return (
    <div className={styles.row} data-testid={testId}>
      <Text
        type={TextTypes.textHelp}
        fontWeight={FontWeights.bold}
        color={TEXT_INK}
        translate={false}
        className={styles.name}
      >
        {row.name}
      </Text>
      <dl className={styles.figures}>
        {row.figures.map((figure) => (
          <div key={figure.key} className={styles.figure} data-testid={`${testId}-${figure.key}`}>
            <dt>
              <Text type={TextTypes.textCaption} fontWeight={FontWeights.regular} color={TEXT_INK_LIGHT}>
                {figure.label}
              </Text>
            </dt>
            <dd>
              <Text
                type={TextTypes.textHelp}
                fontWeight={FontWeights.bold}
                color={TEXT_INK}
                translate={false}
                className={styles.value}
              >
                {figure.value === undefined || figure.value === null || figure.value === ''
                  ? '–'
                  : String(figure.value)}
              </Text>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
