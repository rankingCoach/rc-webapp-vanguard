import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { ShortenUrlModal } from './ShortenUrlModal';
import { UrlShortenedModal } from './UrlShortenedModal/UrlShortenedModal';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/ShortenUrlModal',
    component: ShortenUrlModal,
  }),
};

type Story = StoryObj<typeof ShortenUrlModal>;

/** Fixture: no request, a fixed short link after a short delay. */
const fakeShorten = () => new Promise<string>((resolve) => setTimeout(() => resolve('https://rcl.ink/abc'), 300));

/** 480 px, the sentence at the left, Shorten disabled until a valid long link. */
export const Form: Story = {
  render: () => <ShortenUrlModal close={() => undefined} onShorten={fakeShorten} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    const input = await canvas.findByPlaceholderText('Enter your link here');
    await expect(canvas.getByRole('button', { name: /Shorten URL/ })).toBeDisabled();
    const body = canvas.getByTestId('shorten-url');
    await expect(body.closest('.modal-content')!.getBoundingClientRect().width).toBe(
      Math.min(480, window.innerWidth - 32),
    );
    input.blur();
    await expectClassicPaint(body, 'form');
  },
};

export const FormDark: Story = { ...Form, globals: { theme: 'dark' } };

/** The result dialog: the short link to copy and the long link. */
export const UrlShortened: Story = {
  render: () => (
    <UrlShortenedModal
      close={() => undefined}
      shortUrl={'https://rcl.ink/abc'}
      longUrl={'https://www.example.com/blog/a-very-long-article-path-to-shorten'}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await expect(await canvas.findByText('https://rcl.ink/abc')).toBeInTheDocument();
  },
};

export const HostlessShortUrlPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: UrlShortened.render,
  play: async ({ canvasElement }) => {
    const url = await within(canvasElement.ownerDocument.body).findByText('https://rcl.ink/abc');
    url.style.transition = 'none';
    const readFill = () => getComputedStyle(url).backgroundColor;
    const rest = readPresetStyles(readFill);
    expect.soft(rest.defaultLookLight).toBe('oklch(0.97 0 0)');
    expect.soft(rest.defaultLookDark).toBe('oklch(0.269 0 0)');
    await userEvent.hover(url);
    const hover = readPresetStyles(readFill);
    expect.soft(hover.defaultLookLight).not.toBe(rest.defaultLookLight);
    expect(hover.defaultLookDark).not.toBe(rest.defaultLookDark);
  },
};
