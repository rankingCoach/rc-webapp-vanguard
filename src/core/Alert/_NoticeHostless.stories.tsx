import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, readRenderedPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { InfoBox } from '../InfoBox/InfoBox';
import { Alert } from './Alert';

const meta = { title: 'Vanguard/Notices/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj;

export const AlertText: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Alert type="info">Settings updated</Alert>
      <Alert type="danger">Unable to update settings</Alert>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const info = canvas.getByText('Settings updated');
    const danger = canvas.getByText('Unable to update settings');
    expect(getComputedStyle(danger).getPropertyValue('--e900').trim()).toBe('');
    const styles = await readRenderedPresetStyles(() => {
      const title = getComputedStyle(info);
      return {
        type: [title.fontSize, title.fontWeight, title.lineHeight],
        danger: getComputedStyle(danger).color,
        glyph: getComputedStyle(danger.closest('[data-slot="alert"]')!, '::before').backgroundColor,
        family: title.fontFamily,
      };
    });
    // The empty attribute keeps the classic alert: bold text in the inherited colour without a theme, and no glyph.
    const classic = { type: ['16px', '700', '28px'], glyph: 'rgba(0, 0, 0, 0)' };
    expect(styles.designLanguageLight).toMatchObject({ ...classic, danger: 'rgb(0, 0, 0)' });
    expect(styles.designLanguageDark).toMatchObject({ ...classic, danger: 'rgb(255, 255, 255)' });
    const light = 'oklch(0.577 0.245 27.325)';
    const dark = 'oklch(0.704 0.191 22.216)';
    expect(styles.defaultLookLight).toEqual({ type: ['14px', '500', '20px'], danger: light, glyph: light, family: 'system-ui' });
    expect(styles.defaultLookDark).toEqual({ type: ['14px', '500', '20px'], danger: dark, glyph: dark, family: 'system-ui' });
  },
};

export const InfoBoxInkAndBorder: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <InfoBox testId="info" type="info" title="Update scheduled" description="Changes will appear later." />
      <InfoBox testId="warn" type="warn" title="Review your choice" description="Some settings may be affected." />
      <InfoBox testId="danger" type="danger" title="Update failed" description="Try again later." />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const scopes = ['info', 'warn', 'danger'].map((testId) => within(canvas.getByTestId(testId)));
    const box = scopes[0].getByTestId('info-box-content');
    const title = scopes[0].getByTestId('info-box-title');
    const description = scopes[0].getByTestId('info-box-description');
    const glyphs = () => scopes.map((scope) => scope.getByTestId('info-box-icon').querySelector('svg path'));
    await waitFor(() => expect(glyphs().every(Boolean)).toBe(true));
    expect(getComputedStyle(box).getPropertyValue('--fn-divider-gl').trim()).toBe('');
    const styles = readPresetStyles(() => {
      const frame = getComputedStyle(box);
      return {
        border: [frame.borderTopWidth, frame.borderTopColor],
        titleHeight: getComputedStyle(title).lineHeight,
        descriptionInk: getComputedStyle(description).color,
        glyphs: glyphs().map((glyph) => getComputedStyle(glyph!).fill),
      };
    });
    // The empty attribute keeps the classic notice: its colours come from the host theme only, so without one there is no
    // border, the glyphs have no fill and the texts take the inherited colour.
    const classic = { border: '0px', titleHeight: '28px', glyph: 'none' };
    const read = ({ border, titleHeight, glyphs }: typeof styles.designLanguageLight) => ({
      border: border[0],
      titleHeight,
      glyph: [...new Set(glyphs)].join(),
    });
    expect(read(styles.designLanguageLight)).toEqual(classic);
    expect(read(styles.designLanguageDark)).toEqual(classic);
    expect(styles.designLanguageLight.descriptionInk).toBe('rgb(0, 0, 0)');
    expect(styles.designLanguageDark.descriptionInk).toBe('rgb(255, 255, 255)');
    expect(styles.defaultLookLight).toEqual({
      border: ['1px', 'oklch(0.922 0 0)'],
      titleHeight: '20px',
      descriptionInk: 'oklch(0.556 0 0)',
      glyphs: ['oklch(0.205 0 0)', 'rgb(154, 88, 6)', 'oklch(0.577 0.245 27.325)'],
    });
    expect(styles.defaultLookDark).toEqual({
      border: ['1px', 'oklch(1 0 0 / 0.1)'],
      titleHeight: '20px',
      descriptionInk: 'oklch(0.708 0 0)',
      glyphs: ['oklch(0.922 0 0)', 'rgb(239, 135, 0)', 'oklch(0.704 0.191 22.216)'],
    });
  },
};

export const AlertContainerTones: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Alert type="danger">Unable to publish</Alert>
      <Alert type="info">Update scheduled</Alert>
      <Alert type="success">Changes saved</Alert>
      <Alert type="warn">Check your details</Alert>
    </>
  ),
  play: ({ canvasElement }) => {
    const containers = canvasElement.querySelectorAll('[data-slot="alert"]');
    expect(containers).toHaveLength(4);
    const paints = readPresetStyles(() => Array.from(containers, (container) => getComputedStyle(container).color));
    expect(new Set(paints.defaultLookLight).size).toBe(4);
    expect(new Set(paints.defaultLookDark).size).toBe(4);
    expect(paints.defaultLookLight).not.toEqual(paints.defaultLookDark);
  },
};
