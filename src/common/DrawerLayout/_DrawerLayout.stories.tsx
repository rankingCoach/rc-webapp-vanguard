import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { DrawerService } from '@vanguard/Drawer';
import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { Text } from '@vanguard/Text/Text';
import { useEffect, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DrawerLayout, type DrawerLayoutWidth } from './DrawerLayout';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/DrawerLayout/DrawerLayout',
    component: DrawerLayout,
    opts: { fullScreen: true },
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof DrawerLayout>;

const SOURCES = ['Google Business Profile', 'Facebook', 'Yelp'];

interface DrawerContentProps {
  withFooter: boolean;
  width: DrawerLayoutWidth;
  onClose?: () => void;
}

/** A drawer content as a caller writes it: `DrawerService.open` hands it `onClose`. */
const DrawerContent = (props: DrawerContentProps) => {
  const { withFooter, width, onClose } = props;
  const [selectedSources, setSelectedSources] = useState(() =>
    Object.fromEntries(SOURCES.map((source) => [source, source !== 'Yelp'])),
  );
  return (
    <DrawerLayout
      testId={'story-drawer'}
      title={'Select your preferred sites'}
      description={'Select the sites where you want to generate more reviews.'}
      onClose={onClose}
      width={width}
      footer={
        withFooter ? (
          <>
            <Button type={ButtonTypes.muted} size={ButtonSizes.large} onClick={onClose}>
              Cancel
            </Button>
            <Button type={ButtonTypes.primary} size={ButtonSizes.large} onClick={onClose}>
              Save
            </Button>
          </>
        ) : undefined
      }
    >
      {SOURCES.map((source) => (
        <CheckBox
          key={source}
          label={source}
          checked={selectedSources[source]}
          onCheckedChange={(checked) => setSelectedSources((previous) => ({ ...previous, [source]: checked }))}
          translate={false}
        />
      ))}
      <Text>Choose at least one source.</Text>
    </DrawerLayout>
  );
};

/** Opens the drawer on mount; Vanguard's Storybook mounts no DrawerRoot globally, so the story does. */
const OpenOnMount = (props: Omit<DrawerContentProps, 'onClose'>) => {
  const { withFooter, width } = props;
  useEffect(() => {
    const id = DrawerService.open(<DrawerContent withFooter={withFooter} width={width} />, { anchor: 'right' });
    return () => DrawerService.close(id);
  }, [withFooter, width]);
  return (
    <div style={{ minHeight: '100vh' }}>
      <DrawerRoot />
    </div>
  );
};

const shellIsReady = async () => {
  const drawer = await waitFor(
    () => {
      const element = document.querySelector<HTMLElement>('[data-testid="story-drawer"]');
      expect(element).not.toBeNull();
      return element as HTMLElement;
    },
    { timeout: 5000 },
  );
  // the paper is named after the head's title
  const paper = drawer.closest('[role="dialog"]') as HTMLElement;
  const heading = within(drawer).getByRole('heading', { level: 2 });
  await expect(paper.getAttribute('aria-labelledby')).toBe(heading.id);
  await expect(within(drawer).getByTestId('drawer-close_button')).toBeVisible();
  // it slides in
  await waitFor(() => expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(getComputedStyle(paper).transform));
  return { drawer, paper };
};

/** The X is Vanguard's muted button: 32 px, round, its fill the same as the footer's muted button. */
const expectMutedClose = async (drawer: HTMLElement) => {
  const close = within(drawer).getByTestId('drawer-close_button');
  const cancel = within(drawer).getByRole('button', { name: 'Cancel' });
  const fill = (button: HTMLElement) => getComputedStyle(button, '::after').backgroundColor;
  const { width, height } = close.getBoundingClientRect();
  await waitFor(() => expect([width, height]).toEqual([32, 32]));
  await expect(fill(close)).toBe(fill(cancel));
};

/** Head with the round X, rows in the body, the pinned footer with the actions at the right (P25). */
export const WithFooter: Story = {
  render: () => <OpenOnMount withFooter={true} width={'medium'} />,
  play: async () => {
    const { drawer, paper } = await shellIsReady();
    await expect(getComputedStyle(paper).borderTopLeftRadius).toBe('24px');
    await expect(drawer.getBoundingClientRect().width).toBe(576);
    await expect(drawer.parentElement).toHaveStyle({ padding: '0px', boxSizing: 'border-box' });

    const yelp = within(drawer).getByText('Yelp');
    const yelpCheckbox = yelp.closest('[data-slot="checkbox"]')?.querySelector('input');
    await expect(yelpCheckbox).not.toBeChecked();
    await userEvent.click(yelp);
    await expect(yelpCheckbox).toBeChecked();
    await userEvent.click(yelp);
    await expect(yelpCheckbox).not.toBeChecked();

    await expect(Math.round(drawer.getBoundingClientRect().height)).toBe(window.innerHeight);
    await expectMutedClose(drawer);
    for (const button of within(drawer).getAllByRole('button')) button.style.transition = 'none';
    await expectClassicPaint(paper, 'the drawer');
  },
};

/** Read-only (no footer), the small width of the subtopic drawer. */
export const WithoutFooter: Story = {
  render: () => <OpenOnMount withFooter={false} width={'small'} />,
  play: async () => {
    const { drawer } = await shellIsReady();
    await expect(drawer.getBoundingClientRect().width).toBe(448);
  },
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  render: () => <OpenOnMount withFooter={true} width={'medium'} />,
  play: async () => {
    const { drawer, paper } = await shellIsReady();
    for (const button of within(drawer).getAllByRole('button')) button.style.transition = 'none';
    await expectClassicPaint(paper, 'the drawer in dark mode');
  },
};

/** The default look keeps its own tinted buttons and the X in its fill. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  render: () => <OpenOnMount withFooter={true} width={'medium'} />,
  play: async () => {
    const { drawer } = await shellIsReady();
    const close = getComputedStyle(within(drawer).getByTestId('drawer-close_button'));
    await waitFor(() => expect([close.width, close.height, close.borderRadius]).toEqual(['32px', '32px', '50%']));
    await expect(close.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  },
};
