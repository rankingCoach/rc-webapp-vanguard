import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { HoverableCard } from '@common/HoverableCard/HoverableCard';
import { ReviewCard } from '@common/ReviewCard/ReviewCard';
import type { StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { ActionBar } from '@vanguard/ActionBar/ActionBar';
import { expect, waitFor, within } from 'storybook/test';

export default { title: 'Vanguard/Presets/Card surfaces' };

const review = {
  author: 'A customer',
  directoryName: 'Google',
  avatarIcon: '',
  rating: 4,
  message: 'A helpful team.',
  date: '2026-01-15',
};

const CardSurfaces = () => (
  <div className="react-container" data-testid="card-surfaces">
    <DashboardCard title="Dashboard">Dashboard card content</DashboardCard>
    <HoverableCard title="Profile" onClick={() => undefined}>Profile card content</HoverableCard>
    <div data-testid="no-padding-card"><DashboardCard noPadding>Content</DashboardCard></div>
    <div data-testid="custom-padding-card"><DashboardCard padding="12px">Content</DashboardCard></div>
    <div className="SplitView-left-component" data-testid="split-pane-card">
      <HoverableCard title="Split profile" onClick={() => undefined}>Content</HoverableCard>
    </div>
    <div data-testid="review-surface"><ReviewCard item={review} canReply={false} /></div>
    <ActionBar show templateProps={{ template: 'message', type: 'info', title: 'Changes ready' }} />
    <span data-testid="paint-reference" hidden />
  </div>
);

const paintOf = (element: Element) => {
  const { backgroundColor, borderTopColor, borderTopLeftRadius, borderTopStyle, borderTopWidth, boxShadow, color } = getComputedStyle(element);
  return { backgroundColor, borderTopColor, borderTopLeftRadius, borderTopStyle, borderTopWidth, boxShadow, color };
};

const cards = (canvas: ReturnType<typeof within>) => {
  const root = canvas.getByTestId('card-surfaces');
  return {
    dashboard: root.querySelector('[data-slot="dashboard-card"]')!,
    hoverable: root.querySelector('[data-slot="hoverable-card"]')!,
    review: canvas.getByTestId('review-surface').firstElementChild!,
    actionBar: root.querySelector('[data-slot="action-bar"]')!,
  };
};

const sample = (canvas: ReturnType<typeof within>) => Object.fromEntries(
  Object.entries(cards(canvas)).map(([name, element]) => [name, paintOf(element)]),
);

const setup = (look: '' | 'default') => () => {
  const name = 'data-design-language';
  const previous = document.body.getAttribute(name);
  const hostTheme = [...document.styleSheets].find((sheet) =>
    sheet.ownerNode instanceof HTMLStyleElement &&
    sheet.ownerNode.dataset.viteDevId?.endsWith('/.storybook/theming.css'),
  );
  if (!hostTheme) throw new Error('Storybook host theme stylesheet is missing');
  const restoreTheme = look === 'default' ? withoutStorybookTheme() : undefined;
  document.body.setAttribute(name, look);
  return () => {
    restoreTheme?.();
    if (previous === null) document.body.removeAttribute(name);
    else document.body.setAttribute(name, previous);
  };
};

const story = (look: '' | 'default', scheme: 'light' | 'dark', play: NonNullable<StoryObj['play']>): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: setup(look),
  render: () => <CardSurfaces />,
  play: async (context) => {
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    await play(context);
  },
});

const checkInsets = (canvas: ReturnType<typeof within>, dashboardInset: string, hoverableInset: string) => {
  const { dashboard, hoverable } = cards(canvas);
  expect(getComputedStyle(dashboard).padding).toBe(dashboardInset);
  expect(getComputedStyle(hoverable).padding).toBe(hoverableInset);
  expect(getComputedStyle(canvas.getByTestId('no-padding-card').firstElementChild!).padding).toBe('0px');
  expect(getComputedStyle(canvas.getByTestId('custom-padding-card').firstElementChild!).padding).toBe('12px');
  expect(getComputedStyle(canvas.getByTestId('split-pane-card').firstElementChild!).padding).toBe('12px 12px 12px 16px');
};

const designLanguageCards = (scheme: 'light' | 'dark') => story('', scheme, async ({ canvasElement }) => {
  const dark = scheme === 'dark';
  const base = dark ? '1 1 1' : '0.00392157 0.0156863 0.0431373';
  const ink = dark ? 'rgb(246, 249, 252)' : 'rgb(38, 51, 73)';
  const surface = dark ? 'rgb(24, 33, 47)' : 'rgb(255, 255, 255)';
  const frame = {
    backgroundColor: surface,
    borderTopColor: ink,
    borderTopStyle: 'none',
    borderTopWidth: '0px',
    color: ink,
  };
  const cardShadow = `color(srgb ${base} / 0.05) 0px 4px 12px 0px`;

  const canvas = within(canvasElement);
  checkInsets(canvas, '16px 24px 24px', '20px');
  await expect(sample(canvas)).toEqual({
    dashboard: { ...frame, borderTopLeftRadius: '16px', boxShadow: cardShadow },
    hoverable: {
      ...frame,
      backgroundColor: dark ? 'rgb(9, 13, 23)' : surface,
      borderTopLeftRadius: '8px',
      boxShadow: 'none',
    },
    review: { ...frame, borderTopLeftRadius: '24px', boxShadow: cardShadow },
    actionBar: {
      ...frame,
      borderTopLeftRadius: '24px',
      boxShadow: `color(srgb ${base} / 0.16) 0px 12px 40px 0px, color(srgb ${base} / 0.07) 0px 2px 6px 0px`,
    },
  });
});

export const DesignLanguageLight = designLanguageCards('light');
export const DesignLanguageDark = designLanguageCards('dark');

const defaultLookCards = (scheme: 'light' | 'dark') => story('default', scheme, async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const root = canvas.getByTestId('card-surfaces');
  expect(getComputedStyle(root).getPropertyValue('--fn-bg-surface')).toBe('');
  checkInsets(canvas, '24px', '24px');

  const reference = canvas.getByTestId('paint-reference');
  reference.style.backgroundColor = scheme === 'light' ? 'oklch(1 0 0)' : 'oklch(0.205 0 0)';
  reference.style.color = scheme === 'light' ? 'oklch(0.145 0 0)' : 'oklch(0.985 0 0)';
  reference.style.border = scheme === 'light' ? '1px solid oklch(0.922 0 0)' : '1px solid oklch(1 0 0 / 10%)';
  reference.style.borderRadius = '0.875rem';
  reference.style.boxShadow = '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)';

  await expect(sample(canvas)).toEqual({
    dashboard: paintOf(reference),
    hoverable: paintOf(reference),
    review: paintOf(reference),
    actionBar: paintOf(reference),
  });

  root.style.setProperty('--fn-bg', 'rgb(18, 52, 86)');
  root.style.setProperty('--fn-bg-surface', 'rgb(35, 69, 103)');
  root.style.setProperty('--fn-fg', 'rgb(52, 86, 120)');
  root.style.setProperty('--surface-card-radius', '22px');

  const branded = sample(canvas);
  await expect(branded.dashboard).toMatchObject({
    backgroundColor: 'rgb(35, 69, 103)', color: 'rgb(52, 86, 120)', borderTopLeftRadius: '22px',
  });
  await expect(branded.hoverable).toMatchObject({ backgroundColor: 'rgb(18, 52, 86)', color: 'rgb(52, 86, 120)' });
  await expect(branded.review).toMatchObject({ backgroundColor: 'rgb(35, 69, 103)', color: 'rgb(52, 86, 120)' });
  await expect(branded.actionBar).toMatchObject({ backgroundColor: 'rgb(35, 69, 103)', color: 'rgb(52, 86, 120)' });
});

export const ShadcnLight = defaultLookCards('light');
export const ShadcnDark = defaultLookCards('dark');
