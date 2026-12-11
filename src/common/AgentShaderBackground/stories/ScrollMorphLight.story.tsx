import { Story } from './AgentShaderBackground.default';
import { ScrollMorphDemo } from './ScrollMorphDemo';

export default {};

export const ScrollMorphLight: Story = {
  render: () => <ScrollMorphDemo theme="light" />,
  parameters: {
    docs: {
      description: {
        story:
          "Scroll-driven START → END morph on the light theme. The shader is pinned to the top and grows from 40% → 90% of the column height as you scroll. Mirrors the prototype's `ConversationShaderBackground` integration.",
      },
    },
  },
};
