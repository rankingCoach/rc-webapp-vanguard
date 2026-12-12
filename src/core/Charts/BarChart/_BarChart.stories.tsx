import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { BarChart } from "./BarChart";
import { Story } from "./stories/_BarChart.default";
import {
  DefaultSeries as _DefaultSeries,
  FallbackSeriesDark as _FallbackSeriesDark,
  FallbackSeriesLight as _FallbackSeriesLight,
  HostlessDefaultSeriesDark as _HostlessDefaultSeriesDark,
  HostlessDefaultSeriesLight as _HostlessDefaultSeriesLight,
  HostlessSeriesWithResellerSlot as _HostlessSeriesWithResellerSlot,
  RepaintsOnSchemeChange as _RepaintsOnSchemeChange,
  ShadcnSeriesDark as _ShadcnSeriesDark,
  ShadcnSeriesLight as _ShadcnSeriesLight,
  ShadcnThemedSeries as _ShadcnThemedSeries,
  ThemedSeriesAndAxes as _ThemedSeriesAndAxes,
  ThemedSeriesDark as _ThemedSeriesDark,
} from "./stories/DesignLanguage.story";
import { Default as _Default } from "./stories/Default.story";
import { WithCustomLegend as _WithCustomLegend } from "./stories/WithCustomLegend.story";

export const DefaultSeries: Story = { ..._DefaultSeries };
export const ThemedSeriesAndAxes: Story = { ..._ThemedSeriesAndAxes };
export const Default: Story = { ..._Default };
export const WithCustomLegend: Story = { ..._WithCustomLegend };
export const FallbackSeriesLight: Story = { ..._FallbackSeriesLight };
export const FallbackSeriesDark: Story = { ..._FallbackSeriesDark };
export const ThemedSeriesDark: Story = { ..._ThemedSeriesDark };
export const ShadcnSeriesLight: Story = { ..._ShadcnSeriesLight };
export const ShadcnSeriesDark: Story = { ..._ShadcnSeriesDark };
export const ShadcnThemedSeries: Story = { ..._ShadcnThemedSeries };
export const HostlessDefaultSeriesLight: Story = { ..._HostlessDefaultSeriesLight };
export const HostlessDefaultSeriesDark: Story = { ..._HostlessDefaultSeriesDark };
export const HostlessSeriesWithResellerSlot: Story = { ..._HostlessSeriesWithResellerSlot };
export const RepaintsOnSchemeChange: Story = { ..._RepaintsOnSchemeChange };

export default {
  ...SbDecorator({
    title: "vanguard/Charts/BarChart",
    component: BarChart,
  }),
};
