import styles from './FormAiAssistantAdjustMenu.module.scss';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { type AIAssistantAdjustOptions } from '@vanguard/AIAssistant/AIAssistant';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Menu, type MenuItemConfig } from '@vanguard/Menu/Menu';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { useRef, useState } from 'react';
import { type FormAiAssistant } from '../use-form-ai-assistant';

export interface FormAiAssistantAdjustMenuProps {
  assistant: FormAiAssistant;
  hasGenerateHashtagsAdjustOption?: boolean;
  /** The button gets `<testIdPrefix>-adjust`, each entry `<testIdPrefix>-adjust-<option>`. */
  testIdPrefix: string;
}

const TONES: { option: AIAssistantAdjustOptions; label: string }[] = [
  { option: 'formal', label: 'Formal' },
  { option: 'professional', label: 'Professional' },
  { option: 'informative', label: 'Informative' },
  { option: 'friendly', label: 'Friendly' },
  { option: 'bold', label: 'Bold' },
  { option: 'witty', label: 'Witty' },
];
const TONE_GROUP_LABEL = (
  <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK_LIGHT}>
    {'Change tone'}
  </Text>
);
const MENU_ANCHOR_ORIGIN = { vertical: 'bottom', horizontal: 'left' } as const;
const MENU_TRANSFORM_ORIGIN = { vertical: 'top', horizontal: 'left' } as const;

/**
 * "Adjust" of the AI assistant (sweep P33): a white button S that opens the menu of Vanguard `AIAssistant`'s adjust
 * options: longer, shorter, the six tones under "Change tone", hashtags where the form offers them, and an own command
 * (the command field, applied to the text).
 */
export const FormAiAssistantAdjustMenu = (props: FormAiAssistantAdjustMenuProps) => {
  const { assistant, hasGenerateHashtagsAdjustOption = false, testIdPrefix } = props;
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const choose = (option: AIAssistantAdjustOptions) => {
    setIsOpen(false);
    assistant.adjust(option);
  };

  const items: MenuItemConfig[] = [
    { key: 'expand', children: 'Expand', testId: `${testIdPrefix}-adjust-expand`, onClick: () => choose('expand') },
    {
      key: 'shorten',
      children: 'Shorten',
      testId: `${testIdPrefix}-adjust-shorten`,
      divider: true,
      onClick: () => choose('shorten'),
    },
    { key: 'tone', children: TONE_GROUP_LABEL, disabled: true, className: styles.groupLabel },
    ...TONES.map((tone, index) => ({
      key: tone.option,
      children: tone.label,
      testId: `${testIdPrefix}-adjust-${tone.option}`,
      divider: index === TONES.length - 1,
      onClick: () => choose(tone.option),
    })),
    ...(hasGenerateHashtagsAdjustOption
      ? [
          {
            key: 'hashtags',
            children: 'Generate hashtags',
            testId: `${testIdPrefix}-adjust-generateHashtags`,
            onClick: () => choose('generateHashtags'),
          },
        ]
      : []),
    {
      key: 'command',
      children: 'Write your own command',
      testId: `${testIdPrefix}-adjust-command`,
      onClick: () => {
        setIsOpen(false);
        assistant.startAdjustCommand();
      },
    },
  ];

  return (
    <span data-slot="form-ai-assistant-adjust-menu" ref={anchorRef} className={styles.anchor}>
      <Button
        testId={`${testIdPrefix}-adjust`}
        type={ButtonTypes.muted}
        size={ButtonSizes.medium}
        icon={IconNames.caretDown}
        iconPosition={'right'}
        htmlType={'button'}
        onClick={() => setIsOpen(true)}
      >
        {'Adjust'}
      </Button>
      <Menu
        anchorEl={anchorRef.current}
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) setIsOpen(false);
        }}
        anchorOrigin={MENU_ANCHOR_ORIGIN}
        transformOrigin={MENU_TRANSFORM_ORIGIN}
        items={items}
      />
    </span>
  );
};
