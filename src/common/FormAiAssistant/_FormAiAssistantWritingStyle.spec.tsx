import { fireEvent, render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { FormAiAssistantCommand } from './FormAiAssistantCommand/FormAiAssistantCommand';
import { FormAiAssistantPanel } from './FormAiAssistantPanel/FormAiAssistantPanel';
import { useFormAiAssistant } from './use-form-ai-assistant';

const hostWindow = window as unknown as {
  TranslationsData?: Record<string, string>;
  translationsWritingStyle?: 'personal' | 'impersonal';
};

const neverAnswer = () => new Promise<string>(() => {});

const COMMAND_LABEL = 'Write commands to the Assistant';

const CommandHarness = () => {
  const assistant = useFormAiAssistant({
    value: '',
    setValue: () => {},
    generateCallback: neverAnswer,
    adjustCallback: neverAnswer,
    needsCommandOnGenerate: true,
  });
  return <FormAiAssistantCommand assistant={assistant} testIdPrefix={'assistant'} />;
};

const PanelHarness = (props: { needsCommandOnGenerate: boolean }) => {
  const { needsCommandOnGenerate } = props;
  const assistant = useFormAiAssistant({
    value: '',
    setValue: () => {},
    generateCallback: () => Promise.resolve('Generated text'),
    adjustCallback: neverAnswer,
    needsCommandOnGenerate,
  });
  return (
    <>
      <button type={'button'} data-testid={'open'} onClick={assistant.open} />
      <FormAiAssistantPanel assistant={assistant} testId={'panel'} />
    </>
  );
};

const setHost = (writingStyle: 'personal' | 'impersonal', labels: string[]) => {
  hostWindow.TranslationsData = Object.fromEntries(
    labels.flatMap((label) => [
      [label, `${label} (personal)`],
      [`${label}_impersonal`, `${label} (impersonal)`],
    ]),
  );
  hostWindow.translationsWritingStyle = writingStyle;
};

describe('FormAiAssistant texts follow the host writing style', () => {
  afterEach(() => {
    delete hostWindow.TranslationsData;
    delete hostWindow.translationsWritingStyle;
  });

  it.each(['impersonal', 'personal'] as const)('uses the %s wording of the command row label', (writingStyle) => {
    setHost(writingStyle, [COMMAND_LABEL]);

    render(<CommandHarness />);

    expect(screen.getByLabelText(`${COMMAND_LABEL} (${writingStyle})`)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(`${COMMAND_LABEL} (${writingStyle})`)).toBeInTheDocument();
  });

  it('keeps the personal wording of the command row label when the host sets no style', () => {
    setHost('personal', [COMMAND_LABEL]);
    delete hostWindow.translationsWritingStyle;

    render(<CommandHarness />);

    expect(screen.getByLabelText(`${COMMAND_LABEL} (personal)`)).toBeInTheDocument();
  });

  it.each(['impersonal', 'personal'] as const)('uses the %s wording of the panel close label', (writingStyle) => {
    setHost(writingStyle, ['Close']);

    render(<PanelHarness needsCommandOnGenerate />);
    fireEvent.click(screen.getByTestId('open'));

    expect(screen.getByTestId('panel-close')).toHaveAttribute('aria-label', `Close (${writingStyle})`);
  });

  it.each(['impersonal', 'personal'] as const)('uses the %s wording of the answer labels', async (writingStyle) => {
    setHost(writingStyle, ['Text from the AI assistant', 'Delete']);

    render(<PanelHarness needsCommandOnGenerate={false} />);
    fireEvent.click(screen.getByTestId('open'));

    expect(await screen.findByTestId('panel-answer')).toHaveAttribute(
      'aria-label',
      `Text from the AI assistant (${writingStyle})`,
    );
    expect(screen.getByLabelText(`Delete (${writingStyle})`)).toBeInTheDocument();
  });
});
