import styles from '@vanguard/Button/Button.module.scss';
import { render, screen } from '@test-utils/test-utils';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { describe, expect, it } from 'vitest';
import { FormAiAssistantButton } from './FormAiAssistantButton/FormAiAssistantButton';
import { useFormAiAssistant } from './use-form-ai-assistant';

const neverAnswer = () => new Promise<string>(() => {});

const Harness = (props: { rounded?: boolean; testId: string }) => {
  const { rounded, testId } = props;
  const assistant = useFormAiAssistant({
    value: '',
    setValue: () => {},
    generateCallback: neverAnswer,
    adjustCallback: neverAnswer,
    needsCommandOnGenerate: true,
  });
  return <FormAiAssistantButton assistant={assistant} label="Write with AI" rounded={rounded} testId={testId} />;
};

describe('FormAiAssistantButton rounded', () => {
  it('renders the round Button shape when rounded is set', () => {
    render(<Harness rounded testId="ai" />);
    expect(screen.getByTestId('ai_button')).toHaveClass(styles.shapeRound);
  });

  it('keeps the Button shape unchanged when rounded is omitted', () => {
    render(<Harness testId="ai" />);
    expect(screen.getByTestId('ai_button')).not.toHaveClass(styles.shapeRound);
  });

  it('leaves an omitted rounded to the host knob, and an explicit value wins over it', () => {
    render(
      <VanguardThemeProvider config={{ components: { Button: { rounded: true } } }}>
        <Harness testId="omitted" />
        <Harness rounded={false} testId="off" />
        <Harness rounded testId="on" />
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('omitted_button')).toHaveClass(styles.shapeRound);
    expect(screen.getByTestId('off_button')).not.toHaveClass(styles.shapeRound);
    expect(screen.getByTestId('on_button')).toHaveClass(styles.shapeRound);
  });
});
