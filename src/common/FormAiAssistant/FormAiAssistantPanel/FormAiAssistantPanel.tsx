import styles from './FormAiAssistantPanel.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { SparkleDisc } from '@common/DesignLanguageAccent';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { LoaderCircle, X } from 'lucide-react';
import { type KeyboardEvent } from 'react';
import { FormAiAssistantAnswer } from '../FormAiAssistantAnswer/FormAiAssistantAnswer';
import { FormAiAssistantCommand } from '../FormAiAssistantCommand/FormAiAssistantCommand';
import { type FormAiAssistant } from '../use-form-ai-assistant';

export interface FormAiAssistantPanelProps {
  assistant: FormAiAssistant;
  /** The field's limit, for the answer's counter. */
  maxLength?: number;
  hasGenerateHashtagsAdjustOption?: boolean;
  /** The tile's test id and the prefix of its parts (`<testId>-close`, `-command`, `-submit`, `-keep` …). */
  testId: string;
}

/**
 * The open AI assistant (sweep P33): a flat tile above its field (`--fn-bg-var`, radius 12, padding 12) with the line
 * "AI Assistant" 13 / 600 after ADO's sparkle disc in the accent (GST-33), the round close button at the right, then by state the command row, the
 * writing line (the spinner and "Cancel" as a text button) or the answer with its actions. Esc cancels the writing or
 * closes the tile, without closing the dialog around it. Nothing renders while the assistant is closed.
 */
export const FormAiAssistantPanel = (props: FormAiAssistantPanelProps) => {
  const { assistant, maxLength, hasGenerateHashtagsAdjustOption, testId } = props;
  const { status } = assistant;

  if (status === 'closed') {
    return null;
  }

  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') {
      return;
    }
    event.stopPropagation();
    if (status === 'writing') {
      assistant.cancelWriting();
      return;
    }
    assistant.close();
  };

  return (
    <div data-slot="form-ai-assistant-panel" className={styles.tile} data-testid={testId} onKeyDown={closeOnEscape}>
      <div className={styles.head}>
        <span className={styles.title}>
          <SparkleDisc testId={`${testId}-sparkle`} />
          <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} color={TEXT_INK}>
            {'AI Assistant'}
          </Text>
        </span>
        <button
          type={'button'}
          className={styles.close}
          data-testid={`${testId}-close`}
          aria-label={translationService.get('Close', undefined, undefined, hostWritingStyle()).value}
          onClick={assistant.close}
        >
          <X size={16} strokeWidth={2} aria-hidden={true} />
        </button>
      </div>
      {status === 'writing' && (
        <div className={styles.writing} role={'status'} data-testid={`${testId}-writing`}>
          <LoaderCircle className={styles.spinner} size={18} strokeWidth={2.25} aria-hidden={true} />
          <span className={styles.writingText}>
            <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT}>
              {'The AI assistant is writing…'}
            </Text>
          </span>
          <button
            type={'button'}
            className={styles.cancel}
            data-testid={`${testId}-cancel`}
            onClick={assistant.cancelWriting}
          >
            <Text
              type={TextTypes.textHelp}
              fontWeight={FontWeights.bold}
              color="var(--vgk-role-accent-strong, light-dark(var(--p700, #00495d), var(--fn-fg-cta, #6db3ff)))"
            >
              {'Cancel'}
            </Text>
          </button>
        </div>
      )}
      {(status === 'needsCommand' || status === 'adjust') && (
        <FormAiAssistantCommand
          assistant={assistant}
          hasGenerateHashtagsAdjustOption={hasGenerateHashtagsAdjustOption}
          testIdPrefix={testId}
        />
      )}
      {status === 'open' && (
        <FormAiAssistantAnswer
          assistant={assistant}
          maxLength={maxLength}
          hasGenerateHashtagsAdjustOption={hasGenerateHashtagsAdjustOption}
          testIdPrefix={testId}
        />
      )}
    </div>
  );
};
