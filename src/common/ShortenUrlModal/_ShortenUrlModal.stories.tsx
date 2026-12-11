import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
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

/** Classic: 672 px, the sentence centred, Shorten disabled until a valid long link. */
export const Classic: Story = {
  render: () => <ShortenUrlModal close={() => undefined} onShorten={fakeShorten} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await expect(await canvas.findByPlaceholderText('Enter your link here')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /Shorten URL/ })).toBeDisabled();
  },
};

/** Design language (SWP-51 note 12): the 480 px form dialog, the sentence at the left. */
export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <ShortenUrlModal close={() => undefined} onShorten={fakeShorten} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await expect(await canvas.findByTestId('shorten-url')).toBeInTheDocument();
    await expect(canvas.getByTestId('shorten-url-input')).toBeInTheDocument();
  },
};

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
