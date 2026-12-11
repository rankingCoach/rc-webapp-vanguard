import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ScheduleRunTime } from './ScheduleRunTime';

const meta = {
  title: 'Components/ScheduleRunTime',
  component: ScheduleRunTime,
  args: { labelKey: 'Will run', date: new Date('2100-04-15T16:30:00Z'), exactDateTime: '15 April 2100, 19:30' },
} satisfies Meta<typeof ScheduleRunTime>;
export default meta;
type Story = StoryObj<typeof meta>;

const time = (designLanguage: boolean, theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    if (designLanguage) body.setAttribute('data-design-language', '');
    else body.removeAttribute('data-design-language');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(args.labelKey)).toBeVisible();
    await expect(canvas.getByText(args.exactDateTime)).toBeInTheDocument();
  },
});

export const Classic = time(false, 'light');
export const DesignLanguage = time(true, 'dark');
