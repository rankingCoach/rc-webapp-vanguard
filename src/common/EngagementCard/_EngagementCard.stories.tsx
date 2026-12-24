import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { EngagementCard } from './EngagementCard';

const defaultItem = {
  kind: 'post',
  typeLabel: 'Post',
  status: 'published',
  statusLabel: 'Published',
  content: 'This is a sample post for the engagement card.',
  createdLabel: 'Created on January 1, 2023',
} as const;

const meta = {
  title: 'Vanguard/Common/EngagementCard',
  component: EngagementCard,
  args: { item: defaultItem },
} satisfies Meta<typeof EngagementCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Loading: Story = { args: { loading: true } };
export const Simple: Story = { args: { simple: true } };
export const ForceMobile: Story = { args: { forceMobile: true } };
export const ShortDescription: Story = { args: { shortDescription: true } };
export const MaxContentLength: Story = { args: { maxContentLength: 24 } };
export const Selectable: Story = { args: { isSelectable: true } };
export const Selected: Story = { args: { isSelectable: true, selected: true } };
export const WithMedia: Story = {
  args: {
    item: {
      ...defaultItem,
      content: 'Post with media',
      image: {
        src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#5b8def"/></svg>')}`,
        kind: 'photo',
        alt: 'Post image',
      },
    },
  },
};

const eventArgs = {
  item: {
    ...defaultItem,
    ...WithMedia.args?.item,
    kind: 'event',
    typeLabel: 'Event',
    content: 'Join us for the opening of our second bakery.',
    event: {
      title: 'Opening day at the new bakery',
      dateLine: 'From May 3 to May 4',
      designLanguageDateLine: 'May 3, 10:00 to May 4, 18:00',
    },
  },
  actions: [
    { label: 'Edit', cta: fn() },
    { label: 'Create', cta: fn() },
    { label: 'Delete', cta: fn(), type: 'secondary' },
  ],
} satisfies Story['args'];

const eventCard = (dark: boolean): Story => ({
  ...(dark && { globals: { theme: 'dark' } }),
  args: eventArgs,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('engagement-card-event-date')).toHaveTextContent('May 3, 10:00 to May 4, 18:00');
    const create = canvas.getByText('Create').closest<HTMLElement>('[data-slot="action-card-action"]')!;
    await waitFor(() =>
      expect(getComputedStyle(create).color).toBe(dark ? 'rgb(109, 179, 255)' : 'rgb(0, 98, 255)'),
    );
    const menu = canvasElement.querySelector('[data-slot="action-card-header-menu"] [data-slot="button"]')!;
    await expect(menu).toHaveStyle({ width: '32px', height: '32px' });
    await expectClassicPaint(canvasElement, 'event card');
  },
});
export const Event: Story = eventCard(false);
export const EventDark: Story = eventCard(true);
export const EventForceMobile: Story = { args: { ...eventArgs, forceMobile: true } };

/** On a phone, long labels go to a second line instead of running out of the card. */
export const LongActionLabels: Story = {
  args: {
    ...eventArgs,
    actions: ['Beitrag bearbeiten', 'Veröffentlichung planen', 'Beitrag löschen'].map((label) => ({ label, cta: fn() })),
  },
  render: (args) => (
    <div style={{ width: 328 }}>
      <EngagementCard {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const footer = canvasElement.querySelector('[data-slot="action-card-actions"]')!;
    const { left, right } = footer.getBoundingClientRect();
    for (const action of footer.children) {
      const box = action.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(left);
      await expect(box.right).toBeLessThanOrEqual(right);
    }
  },
};

export const Create: Story = { args: { actions: [{ label: 'Create', cta: fn() }] } };
export const Edit: Story = { args: { actions: [{ label: 'Edit', cta: fn() }] } };
export const Refine: Story = { args: { actions: [{ label: 'Refine', cta: fn() }] } };
export const WithCallbacks: Story = {
  args: { onSelectionChange: fn(), isSelectable: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('article'));
    await expect(args.onSelectionChange).toHaveBeenCalledOnce();
  },
};

const statusStory = (
  status: NonNullable<NonNullable<Story['args']>['item']>['status'],
  label: string,
  content: string,
): Story => ({
  args: { item: { ...defaultItem, status, statusLabel: label, content } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByText(label)).toBeVisible(), { timeout: 8000 });
  },
});

export const Published = statusStory('published', 'Published', 'This is a published post.');
const scheduledDate = 'December 25, 10:00';
const scheduled = statusStory('scheduled', 'Scheduled', 'This post is scheduled for Christmas.');
export const Scheduled: Story = {
  ...scheduled,
  args: {
    ...scheduled.args,
    item: { ...defaultItem, status: 'scheduled', statusLabel: 'Scheduled', scheduledStatusLabel: `Scheduled · ${scheduledDate}` },
    scheduleNotice: <span>This post is set to go live on: <b>{scheduledDate}</b>.</span>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('engagement-card-status')).toHaveTextContent(`Scheduled · ${scheduledDate}`);
    await expect(canvas.queryByText(/This post is set to go live on/)).not.toBeInTheDocument();
  },
};
const draft = statusStory('draft', 'Draft', 'This post has a proposed schedule.');
export const Draft: Story = {
  ...draft,
  args: {
    ...draft.args,
    scheduleNotice: <span>This post is proposed to go live on: <b>{scheduledDate}</b>.</span>,
  },
};
export const Error = statusStory('error', 'Error', 'This post has an error.');
export const NotApproved = statusStory('not_approved', 'Not Approved', 'The platform did not approve this post.');
export const Publishing = statusStory('publishing', 'Publishing', 'This post is being published.');

const taggedStatuses = ['published', 'scheduled', 'publishing', 'not_approved', 'error', 'draft'] as const;
/** The status tag is the accepted flat pill in classic too: tinted for every status, and the same as under the attribute. */
export const ClassicStatusTags: Story = {
  beforeEach: () => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);
    return () => {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    };
  },
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {taggedStatuses.map((status) => (
        <EngagementCard key={status} item={{ ...defaultItem, status, statusLabel: status }} />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tags = () =>
      canvas.getAllByTestId('engagement-card-status').map((slot) => slot.querySelector('[data-slot="status-badge"]')!);
    await waitFor(() => expect(tags()).toHaveLength(taggedStatuses.length));
    const canvas2d = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    // the painted pixel: classic may write the same colour in another form
    const pixel = (color: string) => {
      canvas2d.clearRect(0, 0, 1, 1);
      canvas2d.fillStyle = color;
      canvas2d.fillRect(0, 0, 1, 1);
      return Array.from(canvas2d.getImageData(0, 0, 1, 1).data).join(',');
    };
    const read = () =>
      tags().map((tag) => {
        const { height, padding, borderRadius, backgroundColor, color } = getComputedStyle(tag);
        const label = getComputedStyle(tag.querySelector('[data-slot="text"]')!);
        return [height, padding, borderRadius, pixel(backgroundColor), pixel(color), pixel(label.color)]
          .concat(label.fontSize, label.fontWeight, label.lineHeight);
      });
    const classic = read();
    for (const [index, [height, , radius, fill]] of classic.entries()) {
      await expect([height, radius], taggedStatuses[index]).toEqual(['22px', '999px']);
      await expect(fill, `${taggedStatuses[index]} is tinted`).not.toMatch(/,0$/);
    }
    document.body.setAttribute('data-design-language', '');
    await waitFor(() => expect(tags().every((tag) => (tag as HTMLElement).dataset.look === 'designLanguage')).toBe(true));
    await expect(read()).toEqual(classic);
  },
};

const longContentWithUrl =
  'This is a longer text to test text break text this is the first line This is a longer text to test text break text \nhttps://google.ro/this_is_a_longer_urn_to_test_breakage ';

const wordBreak = (wrap: boolean): Story => ({
  args: {
    item: { ...defaultItem, content: longContentWithUrl },
    contentWordBreak: wrap ? 'break-word' : undefined,
  },
  render: (args) => <div style={{ width: 300 }}><EngagementCard {...args} /></div>,
  play: async ({ canvasElement }) => {
    const article = within(canvasElement).getByRole('article');
    await waitFor(() => expect(article).toBeVisible(), { timeout: 8000 });
    const cardWidth = article.getBoundingClientRect().width;
    const overflows = [...article.querySelectorAll('span')].some((text) => text.scrollWidth > cardWidth);
    await expect(overflows).toBe(!wrap);
  },
});
export const WithWordBreak = wordBreak(true);
export const WithoutWordBreak = wordBreak(false);


const failedNotice = {
  id: 'facebook',
  title: 'Post failed',
  description: 'Facebook could not be reached with the current connection.',
};

const readNoticePaint = (notice: HTMLElement, description: HTMLElement) => {
  const css = getComputedStyle(notice);
  const text = getComputedStyle(description);
  const glyph = notice.querySelector('svg');
  const box = glyph?.getBoundingClientRect();
  return {
    padding: css.padding,
    radius: css.borderRadius,
    border: css.border,
    background: css.backgroundColor,
    font: text.font,
    ink: text.color,
    glyph: box && [box.width, box.height],
    glyphFill: glyph && getComputedStyle(glyph.querySelector('path') ?? glyph).fill,
  };
};

export const ClassicEmailFailureDirectChannel: Story = {
  args: {
    item: { ...defaultItem, status: 'error', statusLabel: 'Error' },
    isEmailRender: true,
    failureNotices: [failedNotice],
  },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      if (previous !== null) document.body.setAttribute('data-design-language', previous);
    };
  },
  render: (args) => (
    <>
      {/* Relevant compiled declarations from rc-webapp's Direct Channel theme. */}
      <style>{`:root { --theme-typeface: 'Inter', sans-serif; --fn-bg: white; --fn-fg: #263349;
        --fn-divider-gl: #e6eaf0; --e100: #ffece6; --e500: #f44034; }
        body { font-family: var(--theme-typeface); }`}</style>
      <EngagementCard {...args} />
      <InfoBox {...failedNotice} type="danger" position="start" testId="baseline-failure-notice" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const current = canvas.getByTestId('engagement-card-error');
    const baseline = canvas.getByTestId('baseline-failure-notice');
    const baselinePanel = within(baseline).getByTestId('info-box-content');
    const currentPanel = within(current).queryByTestId('info-box-content') ?? current;
    await waitFor(() => {
      expect(baselinePanel.querySelector('svg')).toBeInTheDocument();
      if (currentPanel !== current) expect(currentPanel.querySelector('svg')).toBeInTheDocument();
    });
    expect(readNoticePaint(currentPanel, within(current).getByText(failedNotice.description))).toEqual(
      readNoticePaint(baselinePanel, within(baseline).getByText(failedNotice.description)),
    );
    expect(within(current).queryByRole('button')).not.toBeInTheDocument();
  },
};
