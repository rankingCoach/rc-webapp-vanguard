import type { StoryObj } from '@storybook/react-vite';
import { RadioButton } from '@vanguard/RadioButton/RadioButton';
import { useState } from 'react';
import { expect, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { RadioButtonGroup } from './RadioButtonGroup';

export default { title: 'Vanguard/RadioButtonGroup/Native form compatibility' };

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const nativeEntries = (form: HTMLElement) => Array.from(new FormData(form as HTMLFormElement).entries());

const groups: StoryObj = {
  render: () => (
    <form aria-label="Radio group form">
      <input name="title" defaultValue="Draft" />
      <RadioButtonGroup name="mode" defaultValue="a" options={[
        { value: 'a', labelText: 'First group A' },
        { value: 'b', labelText: 'First group B' },
      ]} />
      <RadioButtonGroup name="mode" defaultValue="a" options={[
        { value: 'a', labelText: 'Second group A' },
        { value: 'b', labelText: 'Second group B' },
      ]} />
    </form>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const form = canvas.getByRole('form', { name: 'Radio group form' });
    await expect(nativeEntries(form)).toEqual([['title', 'Draft']]);
    await expect(canvas.getByRole('radio', { name: 'First group A' })).toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Second group A' })).toBeChecked();

    await userEvent.click(canvas.getByText('First group B'));
    await expect(canvas.getByRole('radio', { name: 'First group B' })).toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Second group A' })).toBeChecked();
    await expect(nativeEntries(form)).toEqual([['title', 'Draft']]);
  },
};

const IndependentRadios = () => {
  const [first, setFirst] = useState(true);
  const [second, setSecond] = useState(false);
  return (
    <form aria-label="Standalone radio form">
      <input name="title" defaultValue="Draft" />
      <RadioButton
        inputName="shared" checked={first} value="first" theme="standard"
        labelText="First standalone" onChangeFn={() => setFirst(true)}
      />
      <RadioButton
        inputName="shared" checked={second} value="second" theme="standard"
        labelText="Second standalone" onChangeFn={() => setSecond(true)}
      />
    </form>
  );
};

const standalone: StoryObj = {
  render: () => <IndependentRadios />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const form = canvas.getByRole('form', { name: 'Standalone radio form' });
    await userEvent.click(canvas.getByText('Second standalone'));
    await expect(canvas.getByRole('radio', { name: 'First standalone' })).toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Second standalone' })).toBeChecked();
    await expect(nativeEntries(form)).toEqual([['title', 'Draft']]);
  },
};

export const ClassicGroups: StoryObj = { ...groups, beforeEach: look(false) };
export const DefaultGroups: StoryObj = { ...groups, beforeEach: look(true) };
export const ClassicStandalone: StoryObj = { ...standalone, beforeEach: look(false) };
export const DefaultStandalone: StoryObj = { ...standalone, beforeEach: look(true) };
