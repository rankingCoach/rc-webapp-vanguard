import { disableControls } from '@test-utils/get-storybook-decorator';

export const TEXTAREA_STORY_DISABLED_CONTROLS = [
  'className',
  'className',
  'testId',
  'onProhibitedWordFound',
  'onHighlightWordFound',
  'onFocus',
  'onBlur',
  'onKeyUp',
  'onKeyDown',
  'onInput',
  'onValueChange',
  'onClick',
  'onStepUpNumericClick',
  'onStepDownNumericClick',
  'inputRef',
  'formconfig',
  'adornment',
];

export const TEXTAREA_STORY_CONTROLS = {
  argTypes: {
    ...disableControls(TEXTAREA_STORY_DISABLED_CONTROLS),
    value: {
      control: { type: 'text' },
    },
    label: {
      control: { type: 'text' },
    },
    highlightWords: { control: 'check', options: ['email', 'phone', 'mail'] },
    prohibitedWords: { control: 'check', options: ['prohibitedWord1', 'prohibitedWord2', 'prohibitedWord3'] },
  },
};
