import { fireEvent, render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { FormAiAssistantButton } from './FormAiAssistantButton/FormAiAssistantButton';
import { FormAiAssistantPanel } from './FormAiAssistantPanel/FormAiAssistantPanel';
import { useFormAiAssistant } from './use-form-ai-assistant';

const neverAnswer = () => new Promise<string>(() => {});

const Harness = () => {
  const assistant = useFormAiAssistant({
    value: '',
    setValue: () => {},
    generateCallback: neverAnswer,
    adjustCallback: neverAnswer,
    needsCommandOnGenerate: true,
  });
  return (
    <>
      <FormAiAssistantButton assistant={assistant} label="Write with AI" testId="ai" />
      <FormAiAssistantPanel assistant={assistant} testId="ai-panel" />
    </>
  );
};

describe('FormAiAssistant', () => {
  it('slots the button, then the panel and its command row once opened', () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('[data-slot="form-ai-assistant-button"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="form-ai-assistant-panel"]')).toBeNull();
    fireEvent.click(screen.getByTestId('ai'));
    expect(container.querySelector('[data-slot="form-ai-assistant-panel"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="form-ai-assistant-command"]')).not.toBeNull();
  });
});
