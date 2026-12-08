import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { BarChart } from "./BarChart";
import { Story } from "./stories/_BarChart.default";
import { Default as _Default } from "./stories/Default.story";
import { EmptyData as _EmptyData } from "./stories/EmptyData.story";
import { IntegerAxisAllZero as _IntegerAxisAllZero } from "./stories/IntegerAxisAllZero.story";
import { IntegerAxisMaxOne as _IntegerAxisMaxOne } from "./stories/IntegerAxisMaxOne.story";
import { Stacked as _Stacked } from "./stories/Stacked.story";
import { StackedAllZero as _StackedAllZero } from "./stories/StackedAllZero.story";
import { StackedEngagementMonth as _StackedEngagementMonth } from "./stories/StackedEngagementMonth.story";
import { StackedEngagementNarrow as _StackedEngagementNarrow } from "./stories/StackedEngagementNarrow.story";
import { StackedEngagementWeek as _StackedEngagementWeek } from "./stories/StackedEngagementWeek.story";
import { StackedLastSeriesZero as _StackedLastSeriesZero } from "./stories/StackedLastSeriesZero.story";
import { StackedLegendToggle as _StackedLegendToggle } from "./stories/StackedLegendToggle.story";
import { StackedSparseReactions as _StackedSparseReactions } from "./stories/StackedSparseReactions.story";
import { WithCustomLegend as _WithCustomLegend } from "./stories/WithCustomLegend.story";

export const Default: Story = { ..._Default };
export const WithCustomLegend: Story = { ..._WithCustomLegend };
export const Stacked: Story = { ..._Stacked };
export const StackedLastSeriesZero: Story = { ..._StackedLastSeriesZero };
export const StackedEngagementWeek: Story = { ..._StackedEngagementWeek };
export const StackedEngagementMonth: Story = { ..._StackedEngagementMonth };
export const StackedEngagementNarrow: Story = { ..._StackedEngagementNarrow };
export const StackedSparseReactions: Story = { ..._StackedSparseReactions };
export const StackedLegendToggle: Story = { ..._StackedLegendToggle };
export const StackedAllZero: Story = { ..._StackedAllZero };
export const IntegerAxisMaxOne: Story = { ..._IntegerAxisMaxOne };
export const IntegerAxisAllZero: Story = { ..._IntegerAxisAllZero };
export const EmptyData: Story = { ..._EmptyData };

export default {
  ...SbDecorator({
    title: "vanguard/Charts/BarChart",
    component: BarChart,
  }),
};
