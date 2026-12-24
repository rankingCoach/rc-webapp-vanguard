import buttonStyles from '@vanguard/Button/Button.module.scss';
import styles from './FormAiAssistant.stories.module.scss';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { AIAssistant } from '@vanguard/AIAssistant/AIAssistant';
import { Text } from '@vanguard/Text/Text';
import { Textarea } from '@vanguard/Textarea/Textarea';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { FormAiAssistantButton } from './FormAiAssistantButton/FormAiAssistantButton';
import { FormAiAssistantPanel } from './FormAiAssistantPanel/FormAiAssistantPanel';
import { useFormAiAssistant } from './use-form-ai-assistant';

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

/**
 * The AI assistant in a form (sweep P33): the generate button in the field's heading row, the assistant as a flat tile
 * above the field. The stories drive it through its states with the real requests replaced: the answer comes at once,
 * or never (writing).
 */
export default {
  ...SbDecorator({
    title: 'BuildingBlocks/FormAiAssistant',
    component: FormAiAssistantPanel,
    opts: { fullScreen: true },
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof FormAiAssistantPanel>;

const FIELD_TEXT =
  'Komm vorbei und steuere deinen ersten Roboter! Wir zeigen unsere Kurse für Kinder von 7 bis 14, du kannst an drei Stationen selbst bauen und programmieren. Der Eintritt ist frei.';
const ANSWER =
  'Roboter zum Anfassen! Beim Tag der offenen Tür baust und steuerst du deinen ersten Roboter. Unsere Trainer zeigen dir die Kurse für Kinder von 7 bis 14.';

const answerAtOnce = () => Promise.resolve(ANSWER);
const neverAnswer = () => new Promise<string>(() => undefined);
const adjustAtOnce = (text: string) => Promise.resolve(`${text} #RoboSchool #TagDerOffenenTür`);

/** The description of the event setup with the assistant, as the form pane renders it. */
const DescriptionField = (props: { initialText: string; writes: 'atOnce' | 'never'; rounded?: boolean }) => {
  const { initialText, writes, rounded } = props;
  const [text, setText] = useState(initialText);
  const assistant = useFormAiAssistant({
    value: text,
    setValue: setText,
    generateCallback: writes === 'atOnce' ? answerAtOnce : neverAnswer,
    adjustCallback: adjustAtOnce,
    needsCommandOnGenerate: true,
  });

  return (
    <div className={styles.pane}>
      <div className={styles.labelRow}>
        <span className={styles.label}>
          <Text>{'Description'}</Text>
        </span>
        <FormAiAssistantButton
          assistant={assistant}
          label={'Generate description'}
          rounded={rounded}
          testId={'story-ai-generate'}
        />
      </div>
      <FormAiAssistantPanel
        assistant={assistant}
        maxLength={1300}
        hasGenerateHashtagsAdjustOption={true}
        testId={'story-ai'}
      />
      <Textarea
        value={text}
        maxLength={1300}
        minRows={4}
        counter={true}
        allowBreakLines={true}
        placeholder={'Write description for your event'}
        onValueChange={(value) => setText(value)}
      />
    </div>
  );
};

/** Today's Vanguard assistant, which the forms keep with the design language off. */
const VanguardDescriptionField = () => {
  const [text, setText] = useState('');
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  return (
    <div style={{ maxWidth: 576, padding: '24px 40px', background: 'var(--fn-bg-surface)' }}>
      <AIAssistant
        id={'StoryAIAssistant'}
        anchorElem={anchor}
        generateBtnText={'Generate description'}
        generateCallback={answerAtOnce}
        adjustCallback={adjustAtOnce}
        needsCommandOnGenerate={true}
        hasGenerateHashtagsAdjustOption={true}
        value={text}
        setValue={setText}
      >
        <div ref={setAnchor}>
          <Textarea value={text} maxLength={1300} minRows={4} counter={true} allowBreakLines={true} />
        </div>
      </AIAssistant>
    </div>
  );
};

const clickGenerate = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await userEvent.click(await canvas.findByTestId('story-ai-generate', {}, { timeout: 8000 }));
  return canvas;
};

/** Design language, closed: the tinted button S with the AI icon in the heading row of the field. */
export const DesignLanguageClosed: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={FIELD_TEXT} writes={'atOnce'} />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('story-ai-generate', {}, { timeout: 8000 })).toBeVisible();
  },
};

/** Design language, the command: the flat tile above the field with the white command field and "Generate". */
export const DesignLanguageCommand: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={''} writes={'atOnce'} />,
  play: async ({ canvasElement }) => {
    const canvas = await clickGenerate(canvasElement);
    await userEvent.type(canvas.getByTestId('story-ai-command'), 'Schreibe über unseren Tag der offenen Tür');
    await expect(canvas.getByTestId('story-ai-submit')).toBeVisible();
    await expect(canvas.queryByTestId('story-ai-generate')).toBeNull();
  },
};

/** Design language, writing: the spinner in the tile and "Cancel" as a text button. */
export const DesignLanguageWriting: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={''} writes={'never'} />,
  play: async ({ canvasElement }) => {
    const canvas = await clickGenerate(canvasElement);
    await userEvent.click(canvas.getByTestId('story-ai-submit'));
    await expect(await canvas.findByTestId('story-ai-writing')).toBeVisible();
    await expect(canvas.getByTestId('story-ai-cancel')).toBeVisible();
  },
};

/** Design language, the answer: the white text area with its counter and the actions S; the field is unchanged. */
export const DesignLanguageAnswer: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={''} writes={'atOnce'} />,
  play: async ({ canvasElement }) => {
    const canvas = await clickGenerate(canvasElement);
    await userEvent.click(canvas.getByTestId('story-ai-submit'));
    await waitFor(() => expect(canvas.getByTestId('story-ai-answer')).toBeVisible(), { timeout: 8000 });
    await expect(canvas.getByTestId('story-ai-keep')).toBeVisible();
    await expect(canvas.getByTestId('story-ai-discard_button').getAttribute('aria-label')).toBe('Delete');
  },
};

/** Design language, "Keep": the answer goes into the field and the tile closes. */
export const DesignLanguageKept: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={''} writes={'atOnce'} />,
  play: async ({ canvasElement }) => {
    const canvas = await clickGenerate(canvasElement);
    await userEvent.click(canvas.getByTestId('story-ai-submit'));
    await userEvent.click(await canvas.findByTestId('story-ai-keep', {}, { timeout: 8000 }));
    await waitFor(() => expect(canvas.queryByTestId('story-ai')).toBeNull());
    await expect(canvas.getByDisplayValue(ANSWER)).toBeVisible();
  },
};

/** Design language, "Adjust": the menu with longer, shorter, the tones, hashtags and an own command. */
export const DesignLanguageAdjustMenu: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <DescriptionField initialText={''} writes={'atOnce'} />,
  play: async ({ canvasElement }) => {
    const canvas = await clickGenerate(canvasElement);
    await userEvent.click(canvas.getByTestId('story-ai-submit'));
    await userEvent.click(await canvas.findByTestId('story-ai-adjust', {}, { timeout: 8000 }));
    await waitFor(() => expect(document.querySelector('[data-testid="story-ai-adjust-witty"]')).not.toBeNull());
  },
};

/** Rounded: the generate button takes Vanguard's round (pill) shape. */
export const Rounded: Story = {
  render: () => <DescriptionField initialText={FIELD_TEXT} writes={'atOnce'} rounded={true} />,
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByTestId('story-ai-generate_button', {}, { timeout: 8000 }),
    ).toHaveClass(buttonStyles.shapeRound);
  },
};

/** Switch off: the forms keep Vanguard's assistant (the shimmer button above the field). */
export const SwitchOff: Story = {
  render: () => <VanguardDescriptionField />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText('Generate description', {}, { timeout: 8000 })).toBeVisible();
  },
};
