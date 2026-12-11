import { Story } from './AgentShaderBackground.default';
import { ScrollMorphDemo } from './ScrollMorphDemo';

export default {};

export const ScrollMorphDark: Story = {
  render: () => <ScrollMorphDemo theme="dark" />,
  parameters: {
    docs: {
      description: {
        story:
          'Scroll-driven START → END morph on the dark theme. Identical wiring to `ScrollMorphLight` — only the START/END preset pair and the fade bg color differ.',
      },
    },
  },
};
