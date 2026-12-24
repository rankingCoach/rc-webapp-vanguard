import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Input } from '@vanguard/Input/Input';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import type { CSSProperties } from 'react';
import { expect, waitFor } from 'storybook/test';

import { Textarea } from './Textarea';

const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};
const look = (value: string) => () => {
  const previous = document.body.getAttribute('data-design-language');
  setLook(value);
  return () => setLook(previous);
};

/** The empty attribute keeps the classic counter: on its own line under the field, which takes no room for it. */
export const CounterBelowField: StoryObj<typeof Textarea> = {
  beforeEach: look(''),
  render: () => <Textarea id="dl-note-below" label="Notes" defaultValue="Some notes" counter maxLength={100} />,
  play: async ({ canvasElement }) => {
    const field = canvasElement.querySelector('#dl-note-below')!.closest('.MuiFormControl-root')!;
    const inputBox = field.querySelector('.MuiInputBase-multiline')!;
    const counter = field.querySelector('.vanguard-input-counter')!;
    const read = () => ({
      height: inputBox.getBoundingClientRect().height,
      gap: counter.getBoundingClientRect().top - inputBox.getBoundingClientRect().bottom,
      position: getComputedStyle(counter).position,
      lineHeight: getComputedStyle(counter).lineHeight,
    });
    for (const value of ['', null]) {
      setLook(value);
      await waitFor(() => expect(read()).toEqual({ height: 96, gap: 8, position: 'static', lineHeight: '14px' }));
    }
  },
};

/** The default look only. */
export const CounterInsideField: StoryObj<typeof Textarea> = {
  beforeEach: look('default'),
  render: () => (
    <div style={{ '--fn-fg-light': '#465768', '--buttons-border-radius': 'initial' } as CSSProperties}>
      <Textarea id="dl-note" label="Notes" value="Some notes" counter maxLength={100} />
      <Textarea
        id="dl-note-error"
        label="Invalid notes"
        counter
        maxLength={100}
        formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const field = canvasElement.querySelector('#dl-note')!.closest('.MuiFormControl-root')!;
    const inputBox = field.querySelector('.MuiInputBase-multiline')!;
    const helper = field.querySelector('.MuiFormHelperText-root')!;
    const counter = helper.querySelector('.vanguard-input-counter')!;
    await expect(field).toHaveStyle({ position: 'relative' });
    await waitFor(() => expect(inputBox).toHaveStyle({ borderRadius: '8px', paddingBottom: '28px' }));
    await expect(helper).toHaveStyle({ position: 'relative' });
    await expect(helper.getBoundingClientRect().height).toBe(0);
    await expect(counter).toHaveStyle({
      position: 'absolute',
      right: '16px',
      pointerEvents: 'none',
      fontSize: '12px',
      lineHeight: '14px',
      color: '#465768',
    });
    await expect(inputBox.getBoundingClientRect().bottom - counter.getBoundingClientRect().bottom).toBeCloseTo(8);

    const errorField = canvasElement.querySelector('#dl-note-error')!.closest('.MuiFormControl-root')!;
    await expect(errorField.querySelector('.MuiFormHelperText-root')).toHaveStyle({ position: 'static' });
  },
};

/** The default look only: classic fields, with or without the empty attribute, have fixed 4px corners. */
export const ResellerFieldRadius: StoryObj<typeof Textarea> = {
  beforeEach: look('default'),
  render: () => (
    <div style={{ '--vgk-field-multiline-radius': '6px', '--buttons-border-radius': 'initial' } as CSSProperties}>
      <div style={{ '--buttons-border-radius': '60px' } as CSSProperties}>
        <Input id="dl-radius-input" label="Name" />
        <Textarea id="dl-radius-textarea" label="Notes" />
      </div>
      <Textarea id="dl-radius-textarea-project" label="Project notes" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const radius = (id: string) =>
      getComputedStyle(canvasElement.querySelector(`#${id}`)!.closest('.MuiOutlinedInput-root')!).borderRadius;
    await expect(radius('dl-radius-input')).toBe('60px');
    await expect(radius('dl-radius-textarea')).toBe('60px');
    await expect(radius('dl-radius-textarea-project')).toBe('6px');
  },
};

export const CounterWithHelperText: StoryObj<typeof Textarea> = {
  beforeEach: look('default'),
  render: () => (
    <div style={{ width: 220 }}>
      <Textarea
        id="dl-note-with-help"
        label="Notes"
        defaultValue="Editable text"
        rows={1}
        counter
        maxLength={100}
        infoText="Use this note to describe the issue in enough detail for a teammate to pick it up. Include what you expected to happen."
        helperLinkText="See note guidelines"
        onHelperLinkClick={() => undefined}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const textarea = canvasElement.querySelector('#dl-note-with-help')!;
    const field = textarea.closest('.MuiFormControl-root')!;
    const inputBox = textarea.closest('.MuiInputBase-multiline')!;
    const info = field.querySelector('.vanguard-input-info-text')!;
    const link = field.querySelector('.vanguard-input-helper-link-button')!;
    const counter = field.querySelector('.vanguard-input-counter')!;
    const textBounds = textarea.getBoundingClientRect();
    const boxBounds = inputBox.getBoundingClientRect();
    const infoBounds = info.getBoundingClientRect();
    const linkBounds = link.getBoundingClientRect();
    const counterBounds = counter.getBoundingClientRect();

    await expect(textarea).toHaveValue('Editable text');
    await expect(
      infoBounds.top,
      `Info text [${infoBounds.top}, ${infoBounds.bottom}], editable text [${textBounds.top}, ${textBounds.bottom}]`,
    ).toBeGreaterThanOrEqual(boxBounds.bottom);
    await expect(linkBounds.top).toBeGreaterThanOrEqual(infoBounds.bottom);
    await expect(counterBounds.top).toBeGreaterThanOrEqual(textBounds.bottom);
    await expect(boxBounds.bottom - counterBounds.bottom).toBeCloseTo(8);
  },
};

export const RestoreLegacyMinimumRows: StoryObj<typeof Textarea> = {
  beforeEach: look('default'),
  render: () => (
    <div style={{ width: 280 }}>
      <Textarea id="default-rows" label="Default rows" counter={false} />
      <Textarea id="one-row" label="One row" rows={1} counter={false} />
      <Textarea id="two-rows" label="Two rows" rows={2} counter={false} />
      <Textarea id="three-rows" label="Three rows" rows={3} counter={false} />
      <VanguardThemeProvider config={{ components: { Textarea: { minRows: 3 } } }}>
        <Textarea id="restored-rows" label="Restored rows" counter={false} />
        <Textarea id="instance-min-rows" label="Instance minimum" minRows={2} counter={false} />
        <Textarea id="instance-exact-rows" label="Instance rows" rows={2} counter={false} />
      </VanguardThemeProvider>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const height = (id: string) =>
      canvasElement.querySelector<HTMLTextAreaElement>(`textarea#${id}`)!.getBoundingClientRect().height;

    await waitFor(() => {
      expect(document.body).toHaveAttribute('data-design-language', 'default');
      expect(height('three-rows')).toBeGreaterThan(height('one-row'));
      expect(height('default-rows')).toBeCloseTo(height('one-row'));
      expect(height('restored-rows'), 'Default look with the legacy three-row minimum').toBeCloseTo(height('three-rows'));
      expect(height('instance-min-rows')).toBeCloseTo(height('two-rows'));
      expect(height('instance-exact-rows')).toBeCloseTo(height('two-rows'));
    });
  },
};

export default {
  ...SbDecorator({ title: 'Vanguard/Textarea/Design language', component: Textarea }),
};
