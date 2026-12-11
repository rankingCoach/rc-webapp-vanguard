import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { BarChart } from "./BarChart";
import { Story } from "./stories/_BarChart.default";
import { DefaultSeries as _DefaultSeries, ThemedSeriesAndAxes as _ThemedSeriesAndAxes } from "./stories/DesignLanguage.story";
import { Default as _Default } from "./stories/Default.story";
import { WithCustomLegend as _WithCustomLegend } from "./stories/WithCustomLegend.story";

export const DefaultSeries: Story = { ..._DefaultSeries };
export const ThemedSeriesAndAxes: Story = { ..._ThemedSeriesAndAxes };
export const Default: Story = { ..._Default };
export const WithCustomLegend: Story = { ..._WithCustomLegend };

export default {
  ...SbDecorator({
    title: "vanguard/Charts/BarChart",
    component: BarChart,
  }),
};
