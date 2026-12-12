import { EditableCard } from '@common/EditableCard/EditableCard';
import { OpeningTimes, type OpeningHoursType } from '@common/OpeningTimes/OpeningTimes';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './OpeningTimesCard.module.scss';

export interface OpeningTimesCardProps {
  hours: OpeningHoursType;
  title: string;
  editLabel: string;
  emphasizeTitle?: boolean;
  generatedLabel?: string;
  directoryLimitNotice?: string;
  onEdit: () => void;
}

export const OpeningTimesCard = ({
  hours,
  title,
  editLabel,
  emphasizeTitle = false,
  generatedLabel,
  directoryLimitNotice,
  onEdit,
}: OpeningTimesCardProps) => {
  const { openingHoursNotes, ...times } = hours;

  return (
    <div data-slot="opening-times-card" data-testid="opening-times">
      <EditableCard
        title={title}
        translate={false}
        editCallback={onEdit}
        popoverMessage={editLabel}
        titleWeight={emphasizeTitle ? FontWeights.bold : FontWeights.medium}
        titleAiInfo={generatedLabel ? { show: true, text: generatedLabel } : undefined}
      >
        <div className={styles.content}>
          <div className={styles.schedule}>
            <OpeningTimes {...times} className={styles.hours} />
            {openingHoursNotes && (
              <div className={styles.description}>
                <Text translate={false} type={TextTypes.textHelp} textWrap="wrap-break-word">
                  {escapeHtmlText(openingHoursNotes)}
                </Text>
              </div>
            )}
          </div>
          {directoryLimitNotice && (
            <div className={styles.description}>
              <InfoBox
                type="info"
                description={
                  <Text
                    testId="info-box-description"
                    translate={false}
                    color="var(--vanguard-info-box-description-color, var(--n700))"
                    type={TextTypes.textHelp}
                  >
                    {directoryLimitNotice}
                  </Text>
                }
              />
            </div>
          )}
        </div>
      </EditableCard>
    </div>
  );
};
