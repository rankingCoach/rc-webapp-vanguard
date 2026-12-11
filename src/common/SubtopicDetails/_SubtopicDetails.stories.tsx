import type { StoryObj } from '@storybook/react-vite';
import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { DrawerService } from '@vanguard/Drawer/DrawerService';
import { useEffect } from 'react';
import { expect, waitFor } from 'storybook/test';
import { SubtopicDetails } from './SubtopicDetails';

export default { title: 'Components/SubtopicDetails', component: SubtopicDetails };
type Story = StoryObj<typeof SubtopicDetails>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const subtopic = {
  topic: 'Friendly staff',
  examples: [
    'The trainers take time for every child.',
    'Very patient and always in a good mood, even when something does not work.',
    'We were warmly welcomed on the first day.',
  ],
  improvementSuggestions: 'Show the team on your website and in your posts: customers name the trainers most often as the reason for their review.',
};

const OpenSubtopic = () => {
  useEffect(() => {
    const id = DrawerService.open(
      <SubtopicDetails
        subtopic={subtopic}
        topicName="Service"
        gauge={<span>4.6 stars</span>}
        classicDetails={<ul>{subtopic.examples.map((quote) => <li key={quote}>{quote}</li>)}</ul>}
      />,
      { showCloseButton: true },
    );
    return () => DrawerService.close(id);
  }, []);
  return <DrawerRoot />;
};

const drawerShowsTitle = async () => {
  await waitFor(() => expect(document.body.textContent).toContain('Friendly staff'), { timeout: 5000 });
};

export const Classic: Story = {
  beforeEach: look(false),
  render: () => <OpenSubtopic />,
  play: drawerShowsTitle,
};

export const DesignLanguage: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  render: () => <OpenSubtopic />,
  play: async () => {
    await drawerShowsTitle();
    const drawer = document.querySelector('[data-testid="reputation-subtopic-drawer"]')!;
    await expect(drawer.closest('[role="dialog"]')?.getAttribute('aria-label')).toBe('Friendly staff');
    const gauge = document.querySelector('[data-testid="reputation-subtopic-gauge"]')!;
    await expect(gauge.getBoundingClientRect().width).toBe(96);
  },
};
