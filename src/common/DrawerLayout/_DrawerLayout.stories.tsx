import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { DrawerService } from '@vanguard/Drawer';
import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { Text } from '@vanguard/Text/Text';
import { useEffect, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DrawerLayout, type DrawerLayoutWidth } from './DrawerLayout';

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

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
  return { drawer, paper };
};

/** Design language: head with the round X, rows in the body, the pinned footer with the actions at the right (P25). */
export const DesignLanguageWithFooter: Story = {
  beforeEach: withDesignLanguageAttribute,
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
  },
};

/** Design language, read-only (no footer), the small width of the subtopic drawer. */
export const DesignLanguageWithoutFooter: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <OpenOnMount withFooter={false} width={'small'} />,
  play: async () => {
    const { drawer } = await shellIsReady();
    await expect(drawer.getBoundingClientRect().width).toBe(448);
  },
};

/** No look attribute: the same drawer, with the round X (classic carries the accepted drawer look since 5.0). */
export const SwitchOff: Story = {
  render: () => <OpenOnMount withFooter={true} width={'medium'} />,
  play: async () => {
    const { drawer, paper } = await shellIsReady();
    await expect(getComputedStyle(paper).borderTopLeftRadius).toBe('24px');
    await expect(drawer.parentElement).toHaveStyle({ padding: '0px', boxSizing: 'border-box' });
    await expect(Math.round(drawer.getBoundingClientRect().height)).toBe(window.innerHeight);
    const close = getComputedStyle(within(drawer).getByTestId('drawer-close_button'));
    await waitFor(() => expect([close.width, close.height, close.borderRadius]).toEqual(['32px', '32px', '50%']));
    await expect(close.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  },
};
