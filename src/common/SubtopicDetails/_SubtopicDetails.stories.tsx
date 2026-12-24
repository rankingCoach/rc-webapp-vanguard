import type { StoryObj } from '@storybook/react-vite';
import { page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { DrawerService } from '@vanguard/Drawer/DrawerService';
import { useEffect } from 'react';
import { expect, waitFor } from 'storybook/test';
import { SubtopicDetails, type SubtopicDetailsProps } from './SubtopicDetails';

export default { title: 'Components/SubtopicDetails', component: SubtopicDetails };
type Story = StoryObj<typeof SubtopicDetails>;

const subtopic = {
  topic: 'Friendly staff',
  examples: [
    'The trainers take time for every child.',
    'Very patient and always in a good mood, even when something does not work.',
    'We were warmly welcomed on the first day.',
  ],
  improvementSuggestions:
    'Show the team on your website and in your posts: customers name the trainers most often as the reason for their review.',
};

const germanSubtopic = {
  topic: 'Freundlichkeit und Hilfsbereitschaft der Mitarbeiterinnen und Mitarbeiter',
  examples: ['Donaudampfschifffahrtsgesellschaftskapitänsmützenverkäuferin sehr geduldig und immer gut gelaunt.'],
  improvementSuggestions:
    'Stellen Sie Ihr Team auf der Website und in Ihren Beiträgen vor: Kundinnen und Kunden nennen die Betreuung am häufigsten als Grund für ihre Bewertung.',
};

const OpenSubtopic = ({ subtopic: shown, topicName }: Pick<SubtopicDetailsProps, 'subtopic' | 'topicName'>) => {
  useEffect(() => {
    const id = DrawerService.open(
      <SubtopicDetails subtopic={shown} topicName={topicName} gauge={<span>4.6 stars</span>} />,
      { showCloseButton: true },
    );
    return () => DrawerService.close(id);
  }, [shown, topicName]);
  return <DrawerRoot />;
};

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

// The close button belongs to DrawerLayout, so the look is compared part by part.
const expectDrawer = async (name: string) => {
  await waitFor(() => expect(byTestId('reputation-subtopic-drawer')).toHaveTextContent(name), { timeout: 5000 });
  await expect(byTestId('reputation-subtopic-drawer').closest('[role="dialog"]')).toHaveAttribute('aria-label', name);
  await expect(byTestId('reputation-subtopic-gauge').getBoundingClientRect().width).toBe(96);
  await expectClassicPaint(byTestId('reputation-subtopic-gauge').parentElement!, 'head');
  await expectClassicPaint(byTestId('reputation-topic-examples-examples'), 'quotes');
  await expectClassicPaint(byTestId('reputation-topic-examples-suggestions'), 'recommendation');
};

export const Drawer: Story = {
  render: () => <OpenSubtopic subtopic={subtopic} topicName="Service" />,
  play: () => expectDrawer(subtopic.topic),
};

export const DrawerDark: Story = { ...Drawer, globals: { theme: 'dark' } };

// The drawer is the whole screen; long words break instead of running out of it.
export const PhoneLongTexts: Story = {
  render: () => <OpenSubtopic subtopic={germanSubtopic} topicName="Kundenzufriedenheit und Servicequalität" />,
  play: async () => {
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(360, 844);
      await expectDrawer(germanSubtopic.topic);
      const drawer = byTestId('reputation-subtopic-drawer');
      for (const text of drawer.querySelectorAll('[data-slot="text"]')) {
        const range = document.createRange();
        range.selectNodeContents(text);
        await expect(range.getBoundingClientRect().right, text.textContent ?? '').toBeLessThanOrEqual(360 - 16 + 0.5);
      }
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};
