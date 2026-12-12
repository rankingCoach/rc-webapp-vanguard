import styles from './DirectoriesCardCollapsible.module.scss';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { alignItemsCenter, dFlex, dFlexColumn, gap2, justifyContentCenter, p1, w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import type { DirectoryErrorAction } from './types';
import type { DirectoriesListCardProps } from './types';
import { DirectoriesCardDivergences } from './DirectoriesCardDivergences';
import { DirectoriesCardStatusText } from './DirectoriesCardStatusText';

export type DirectoriesCardCollapsibleProps = DirectoriesListCardProps & {
  hideBorder?: boolean;
  /**
   * `cards`: only the details below the field table — no padding of its own (the card has it), no status text and no
   * field list, because the card renders those itself above.
   */
  layout?: 'panel' | 'cards';
};

/** The lead above a directory error's solution, by the class of step the owner has (a translation key each). */
export const directoryErrorActionLead = (action: DirectoryErrorAction): string => {
  switch (action) {
    case 'FIX_PROFILE_DATA':
      return 'What you can do: correct your profile';
    case 'CLAIM_AT_DIRECTORY':
      return "What you can do: claim your entry on the directory's website";
    case 'WAIT':
      return 'What you can do: wait, the directory is still processing';
    case 'NOT_SUPPORTED':
      return 'Nothing to do: this directory cannot list your business';
    default:
      return 'Good to know';
  }
};

export const DirectoriesCardCollapsible = (props: DirectoriesCardCollapsibleProps) => {
  const {
    status,
    onReportProblem,
    statusDetails,
    lastCheck,
    noLinkMessage,
    problemsMessage,
    isProtected,
    publishDelay,
    divergences,
    pendingVerdict,
    hideBorder = false,
    layout = 'panel',
  } = props;
  const isInCard = layout === 'cards';

  const hasErrorSolutions = status === 'noAccess' && !!statusDetails.errorSolutions?.length;
  const showReportProblem = status === 'noAccess' && !!onReportProblem;

  // In the card the status text and the field table render above these details; with no detail left there is nothing
  // to show, and an empty block would still take a gap in the card.
  const hasDetailsInCard =
    hasErrorSolutions ||
    !!noLinkMessage ||
    !!problemsMessage ||
    !!isProtected ||
    !!lastCheck ||
    (status === 'published' && !!publishDelay) ||
    // the expected duration is the status note's sentence ("Publishing takes about …"); said once
    (status === 'publishing' &&
      (pendingVerdict === 'onTrack' || pendingVerdict === 'slow' || pendingVerdict === 'overdue')) ||
    showReportProblem;
  if (isInCard && !hasDetailsInCard) {
    return null;
  }

  return (
    <ComponentContainer className={isInCard ? undefined : styles.container}>
      {!hideBorder && <div className={styles.cardBorder} />}

      <div className={isInCard ? styles.contentInCard : classNames(dFlexColumn, p1, gap2)}>
        {!isInCard && <DirectoriesCardStatusText statusDetails={statusDetails} />}

        <Render if={hasErrorSolutions}>
          <div className={classNames(dFlexColumn, gap2)}>
            {(statusDetails.errorSolutions ?? []).map((curatedError, index) => (
              <div key={index} className={classNames(dFlexColumn)}>
                <Text color={'--fn-fg'} type={TextTypes.textHelp} textTight={true} fontWeight={FontWeights.bold}>
                  {directoryErrorActionLead(curatedError.action)}
                </Text>
                <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true} translate={false}>
                  {curatedError.solution}
                </Text>
              </div>
            ))}
          </div>
        </Render>

        <Render if={!isInCard && !!divergences && divergences.length > 0}>
          <DirectoriesCardDivergences divergences={divergences ?? []} />
        </Render>

        <Render if={!!noLinkMessage}>
          <TextIcon
            icon={IconNames.link}
            textType={TextTypes.textHelp}
            iconSize={IconSize.small}
            iconHasCircle={true}
            iconCircleSize={32}
            iconFillColor={'var(--fn-bg-var)'}
            iconColor={'var(--fn-fg-light)'}
          >
            {noLinkMessage}
          </TextIcon>
        </Render>

        <Render if={!!problemsMessage}>
          <TextIcon
            icon={IconNames.exclamation}
            textType={TextTypes.textHelp}
            iconSize={IconSize.small}
            iconHasCircle={true}
            iconCircleSize={32}
            iconFillColor={'var(--w100)'}
            iconColor={'var(--w400)'}
          >
            {problemsMessage}
          </TextIcon>
        </Render>

        <Render if={!!isProtected}>
          <TextIcon
            icon={IconNames.shield}
            textType={TextTypes.textHelp}
            iconSize={IconSize.small}
            iconHasCircle={true}
            iconCircleSize={32}
            iconFillColor={'var(--s100)'}
            iconColor={'var(--s500)'}
          >
            {'Your listing is being protected against being claimed by anyone else.'}
          </TextIcon>
        </Render>

        <Render if={!!lastCheck}>
          <TextIcon
            icon={IconNames.clock}
            textType={TextTypes.textHelp}
            iconSize={IconSize.small}
            iconHasCircle={true}
            iconCircleSize={32}
            iconFillColor={'--fn-bg-var'}
            iconColor={'--fn-fg-light'}
            replacements={{ last_check_time: lastCheck }}
          >
            Last check: %last_check_time%
          </TextIcon>
        </Render>

        <Render if={status === 'published' && !!publishDelay}>
          <div className={classNames(dFlex)}>
            <Text
              color={'--fn-fg-light'}
              type={TextTypes.textHelp}
              textTight={true}
              replacements={{
                publish_delay_days: publishDelay,
              }}
            >
              Publish delay %publish_delay_days%
            </Text>
          </div>
        </Render>

        <Render if={status === 'publishing' && pendingVerdict === 'onTrack'}>
          <div className={styles.row}>
            <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true}>
              The listing is on its way – you don&apos;t need to do anything.
            </Text>
          </div>
        </Render>

        <Render if={status === 'publishing' && pendingVerdict === 'slow'}>
          <div className={styles.row}>
            <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true}>
              Taking longer than usual for this directory, still nothing to do
            </Text>
          </div>
        </Render>

        <Render if={status === 'publishing' && pendingVerdict === 'overdue'}>
          <div className={styles.row}>
            <Text color={'--w400'} type={TextTypes.textHelp} textTight={true}>
              Longer than usual — we will check with our sync partner
            </Text>
          </div>
        </Render>
      </div>

      <Render if={showReportProblem}>
        <div className={classNames(dFlex, alignItemsCenter, justifyContentCenter, w100)}>
          <Button size={ButtonSizes.extraLarge} onClick={onReportProblem} type={ButtonTypes.default}>
            Report a problem
          </Button>
        </div>
      </Render>
    </ComponentContainer>
  );
};
