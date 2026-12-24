import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { InputBase } from './InputBase';

// The ground variables of the design language, which a field must not pick up any more.
const ground = {
  '--fn-bg': '#fdfcfb',
  '--fn-brd-gl': '#8899aa',
  '--vgk-ground-control-fill': '#ecf3fa',
  '--vgk-ground-control-fill-hov': '#dce8f4',
  '--vgk-ground-field-shadow': '0 1px 3px rgb(46, 61, 76)',
  '--buttons-border-radius': '17px',
  '--fn-bg-surface': '#fff',
  '--e500': '#aa0050',
} as CSSProperties;

const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};

const paint = (outline: Element) => {
  const { backgroundColor, borderRadius, boxShadow, outlineStyle, opacity } = getComputedStyle(outline);
  const border = getComputedStyle(outline.querySelector('fieldset')!);
  return {
    backgroundColor, borderRadius, boxShadow, outlineStyle, opacity,
    borderColor: border.borderTopColor, borderFill: border.backgroundColor,
  };
};

/** The empty attribute keeps the classic field: outline, 4px corners, no shadow or ring, in every state. */
export const FieldStates: StoryObj<typeof InputBase> = {
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    setLook('');
    return () => setLook(previous);
  },
  render: () => (
    <div style={ground}>
      <InputBase id="dl-field" label="Name" labelType="static" />
      <InputBase id="dl-disabled" label="Disabled" disabled />
      <InputBase id="dl-small" label="Small" size="small" />
      <InputBase
        id="dl-error"
        label="Error"
        formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Error message'] }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(/^Name/);
    const outlineOf = (name: RegExp) => canvas.getByLabelText(name).closest('.MuiOutlinedInput-root')!;
    const outline = outlineOf(/^Name/);
    const label = canvasElement.querySelector('#dl-field-label')!;
    const classicField = {
      backgroundColor: 'rgb(253, 252, 251)',
      borderRadius: '4px',
      boxShadow: 'none',
      outlineStyle: 'none',
      opacity: '1',
      borderFill: 'rgba(0, 0, 0, 0)',
    };

    for (const look of ['', null]) {
      setLook(look);
      await waitFor(() => expect(paint(outline)).toEqual({ ...classicField, borderColor: 'rgb(136, 153, 170)' }));
      await expect(getComputedStyle(label).backgroundColor).toBe('rgb(253, 252, 251)');
      await waitFor(() => expect(paint(outlineOf(/^Error/))).toEqual({ ...classicField, borderColor: 'rgb(170, 0, 80)' }));
      await waitFor(() => expect(paint(outlineOf(/^Disabled/))).toMatchObject({
        borderRadius: '4px', boxShadow: 'none', opacity: '0.4', borderColor: 'rgb(136, 153, 170)',
      }));
      await expect(outlineOf(/^Small/)).toHaveStyle({ borderRadius: '4px' });
    }

    const states = async (look: string | null) => {
      setLook(look);
      const settled = () => waitFor(() => {
        outline.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
        return paint(outline);
      });
      await userEvent.hover(input);
      await waitFor(() => expect(outline.matches(':hover')).toBe(true));
      const hover = await settled();
      await userEvent.click(input);
      await waitFor(() => expect(outline).toHaveClass('Mui-focused'));
      const focus = await settled();
      input.blur();
      await waitFor(() => expect(outline).not.toHaveClass('Mui-focused'));
      await userEvent.unhover(input);
      return { hover, focus };
    };
    const classic = await states(null);
    await expect(classic.hover.borderColor).not.toBe('rgb(136, 153, 170)');
    await expect(classic.focus).toMatchObject(classicField);
    await expect(await states('')).toEqual(classic);
  },
};

export default {
  ...SbDecorator({ title: 'Vanguard/InputBase/Design language', component: InputBase }),
};
