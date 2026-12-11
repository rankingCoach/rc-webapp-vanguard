import styles from './FormAiAssistantButton.module.scss';
import { useSparkleDiscButtonIcon } from '@common/DesignLanguageAccent';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { type FormAiAssistant } from '../use-form-ai-assistant';

export interface FormAiAssistantButtonProps {
  assistant: FormAiAssistant;
  /** The button's label (translated), e.g. "Generate description". */
  label: string;
  disabled?: boolean;
  testId: string;
}

/**
 * The AI assistant's generate button (sweep P33): a tinted button S with the AI icon in the heading row of its field
 * (today a 56 px shimmer button above it). It opens the assistant; while the assistant is open its tile carries the
 * close button, so the button is not shown. Its icon is ADO's sparkle disc in the accent (GST-33: the AI writes the
 * text), the button stays tinted.
 */
export const FormAiAssistantButton = (props: FormAiAssistantButtonProps) => {
  const { assistant, label, disabled = false, testId } = props;
  const sparkleDisc = useSparkleDiscButtonIcon();

  if (assistant.status !== 'closed') {
    return null;
  }

  return (
    <span data-slot="form-ai-assistant-button" className={styles.button}>
      <Button
        testId={testId}
        type={ButtonTypes.muted}
        size={ButtonSizes.medium}
        icon={IconNames.ai}
        {...sparkleDisc}
        htmlType={'button'}
        disabled={disabled}
        onClick={assistant.open}
      >
        {label}
      </Button>
    </span>
  );
};
