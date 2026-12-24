import styles from './FormAiAssistantCommand.module.scss';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { FormAiAssistantAdjustMenu } from '../FormAiAssistantAdjustMenu/FormAiAssistantAdjustMenu';
import { type FormAiAssistant } from '../use-form-ai-assistant';

export interface FormAiAssistantCommandProps {
  assistant: FormAiAssistant;
  hasGenerateHashtagsAdjustOption?: boolean;
  /** The field `<testIdPrefix>-command`, the button `<testIdPrefix>-submit`. */
  testIdPrefix: string;
}

/**
 * The AI assistant's command row (sweep P33): the white command field with the focus ring and the main action M
 * beside it: "Generate" for a new text, "Apply" for a command that changes the text. Enter sends it (the row sits inside
 * the caller's form, so it is no form of its own). Before the first answer, a field that already holds text keeps
 * Vanguard's way to adjust that text: the "Adjust" menu beside the action.
 */
export const FormAiAssistantCommand = (props: FormAiAssistantCommandProps) => {
  const { assistant, hasGenerateHashtagsAdjustOption, testIdPrefix } = props;
  const [command, setCommand] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const isAdjusting = assistant.status === 'adjust';
  const isEmptyAdjustCommand = isAdjusting && command.trim() === '';
  const canAdjustFieldText = !isAdjusting && assistant.answer === '' && assistant.workingText.trim() !== '';
  const commandLabel = translationService.get(
    'Write commands to the Assistant',
    undefined,
    undefined,
    hostWritingStyle(),
  ).value;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the field takes the focus again when "Adjust" reuses it
  useEffect(() => {
    inputRef.current?.focus();
  }, [assistant.status]);

  const submit = () => {
    if (isEmptyAdjustCommand) {
      return;
    }
    assistant.submitCommand(command.trim());
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div data-slot="form-ai-assistant-command" className={styles.row}>
      <input
        ref={inputRef}
        type={'text'}
        className={styles.field}
        value={command}
        maxLength={255}
        data-testid={`${testIdPrefix}-command`}
        placeholder={commandLabel}
        aria-label={commandLabel}
        onChange={(event) => setCommand(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <span className={styles.submit}>
        <Button
          testId={`${testIdPrefix}-submit`}
          type={ButtonTypes.primary}
          size={ButtonSizes.large}
          htmlType={'button'}
          disabled={isEmptyAdjustCommand}
          onClick={submit}
        >
          {isAdjusting ? 'Apply' : 'Generate'}
        </Button>
      </span>
      {canAdjustFieldText && (
        <FormAiAssistantAdjustMenu
          assistant={assistant}
          hasGenerateHashtagsAdjustOption={hasGenerateHashtagsAdjustOption}
          testIdPrefix={testIdPrefix}
        />
      )}
    </div>
  );
};
