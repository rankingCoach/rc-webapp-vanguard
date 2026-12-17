import { baseStore } from '@stores/redux-base.store.ts';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { LineChartBase } from '@vanguard/Charts/LineChart/LineChart';
import { Story } from './stories/_LineChartLegend.default';
import { ConsumerChartOptions as _ConsumerChartOptions } from './stories/ConsumerChartOptions.story';
import { CustomLegendItems as _CustomLegendItems } from './stories/CustomLegendItems.story';
import { DefaultLegend as _DefaultLegend } from './stories/DefaultLegend.story';

export const DefaultLegend: Story = { ..._DefaultLegend };
export const CustomLegendItems: Story = { ..._CustomLegendItems };
export const ConsumerChartOptions: Story = { ..._ConsumerChartOptions };

export default {
  ...SbDecorator({
    title: 'Vanguard/Charts/LineChart/Legend',
    component: LineChartBase,
    opts: {
      withRedux: true,
      customStore: baseStore,
    },
  }),
};
