import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';

import { PostPreview } from './PostPreview';

const meta = {
  title: 'Vanguard/Common/PostPreview',
  component: PostPreview,
  args: { title: 'Preview', items: [] },
} satisfies Meta<typeof PostPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

const shortContent = 'Our autumn menu is here: pumpkin soup, fresh bread and a glass of local wine. See you tonight!';
const longContent = `${shortContent} ${"Reserve a table for the weekend and bring the whole family, we have a children's menu and a quiet corner for those who want to stay a little longer after dinner. ".repeat(4)}`;
const photo = (color: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${color}"/></svg>`,
  )}`;

const card = (platform: string, media: string[] = [], content = shortContent) => (
  <article key={platform} aria-label={platform} style={{ maxWidth: 340 }}>
    <p>{content}</p>
    {media.map((color) => <img key={color} src={photo(color)} alt="" />)}
  </article>
);

const story = (items: NonNullable<Story['args']>['items'], expectedText = shortContent): Story => ({
  args: { items },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Preview')).toBeVisible(), { timeout: 8000 });
    await waitFor(() => expect(canvas.getAllByText(new RegExp(expectedText.slice(0, 30))).length).toBeGreaterThan(0), {
      timeout: 8000,
    });
  },
});

export const InstagramFacebookGoogle = story([card('Facebook'), card('Google')]);
export const Instagram = story([card('Instagram', ['#5b8def'])]);
export const InstagramStory: Story = {
  args: { items: [<article key="instagram" aria-label="Instagram Story"><img src={photo('#e8a33d')} alt="" /></article>] },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByText('Preview')).toBeVisible(), { timeout: 8000 });
  },
};
export const Facebook = story([card('Facebook')]);
export const Google = story([card('Google')]);
export const LinkedIn = story([card('LinkedIn')]);
export const X = story([card('X')]);
export const WithOnePhoto = story(['Instagram', 'Facebook', 'Google'].map((platform) => card(platform, ['#5b8def'])));
export const WithSeveralPhotos = story(['Facebook', 'Instagram'].map((platform) =>
  card(platform, ['#5b8def', '#e8a33d', '#3fb68b', '#d9576b'])));
export const LongText = story(['Instagram', 'Facebook', 'Google', 'LinkedIn', 'X'].map((platform) =>
  card(platform, ['#8d6be8'], longContent)), longContent);
