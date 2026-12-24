import styles from './FormAiAssistantAnswer.module.scss';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { FormAiAssistantAdjustMenu } from '../FormAiAssistantAdjustMenu/FormAiAssistantAdjustMenu';
import { type FormAiAssistant } from '../use-form-ai-assistant';

export interface FormAiAssistantAnswerProps {
  assistant: FormAiAssistant;
  /** The field's limit: the counter under the answer (in the error colour above it). */
  maxLength?: number;
  hasGenerateHashtagsAdjustOption?: boolean;
  /** `<testIdPrefix>-answer`, `-keep`, `-adjust`, `-retry`, `-discard`. */
  testIdPrefix: string;
}

/**
 * The AI assistant's answer (sweep P33): the text in a white text area (it can be edited before it is taken) with the
 * counter at the bottom right, then the actions S: "Keep" (primary, check) writes it into the field, "Adjust" (menu)
 * and "Try again" white, the delete button at the right discards it (the field keeps its text).
 */
export const FormAiAssistantAnswer = (props: FormAiAssistantAnswerProps) => {
  const { assistant, maxLength, hasGenerateHashtagsAdjustOption, testIdPrefix } = props;
  const length = assistant.answer.length;
  const isOverLimit = maxLength !== undefined && length > maxLength;

  return (
    <>
      <div data-slot="form-ai-assistant-answer" className={styles.area}>
        <textarea
          className={styles.text}
          value={assistant.answer}
          rows={4}
          data-testid={`${testIdPrefix}-answer`}
          aria-label={
            translationService.get('Text from the AI assistant', undefined, undefined, hostWritingStyle()).value
          }
          onChange={(event) => assistant.setAnswer(event.target.value)}
        />
        {maxLength !== undefined && (
          <span className={styles.counter}>
            <Text
              type={TextTypes.textCaption}
              color={isOverLimit ? 'var(--vgk-role-err-fg, light-dark(#c0271c, #fe6b5e))' : TEXT_INK_LIGHT}
              translate={false}
            >{`${length} / ${maxLength}`}</Text>
          </span>
        )}
      </div>
      <div className={styles.actions}>
        <span className={styles.keep}>
          <Button
            testId={`${testIdPrefix}-keep`}
            type={ButtonTypes.primary}
            size={ButtonSizes.medium}
            icon={IconNames.check}
            htmlType={'button'}
            onClick={assistant.keep}
          >
            {'Keep'}
          </Button>
        </span>
        <FormAiAssistantAdjustMenu
          assistant={assistant}
          hasGenerateHashtagsAdjustOption={hasGenerateHashtagsAdjustOption}
          testIdPrefix={testIdPrefix}
        />
        <Button
          testId={`${testIdPrefix}-retry`}
          type={ButtonTypes.muted}
          size={ButtonSizes.medium}
          icon={IconNames.refresh}
          htmlType={'button'}
          onClick={assistant.retry}
        >
          {'Try again'}
        </Button>
        <span className={styles.discard}>
          <Button
            testId={`${testIdPrefix}-discard`}
            type={ButtonTypes.muted}
            size={ButtonSizes.medium}
            icon={IconNames.trash}
            htmlType={'button'}
            ariaLabel={translationService.get('Delete', undefined, undefined, hostWritingStyle()).value}
            onClick={assistant.close}
          />
        </span>
      </div>
    </>
  );
};
