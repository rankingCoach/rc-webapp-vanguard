import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { expect, waitFor, within } from "storybook/test";
import { SocialMediaLink } from "./SocialMediaLink";
import { Story } from "./stories/_SocialMediaLink.default";
import { Facebook as _Facebook } from "./stories/Facebook.story";
import { Instagram as _Instagram } from "./stories/Instagram.story";
import { YouTube as _YouTube } from "./stories/YouTube.story";
import { LinkedIn as _LinkedIn } from "./stories/LinkedIn.story";
import { Pinterest as _Pinterest } from "./stories/Pinterest.story";
import { TikTok as _TikTok } from "./stories/TikTok.story";
import { Twitter as _Twitter } from "./stories/Twitter.story";
import { MultipleLinks as _MultipleLinks } from "./stories/MultipleLinks.story";
import { AutoDetectNetwork as _AutoDetectNetwork } from "./stories/AutoDetectNetwork.story";
import { GreyScale as _GreyScale } from "./stories/GreyScale.story";
import { AllGreyScale as _AllGreyScale } from "./stories/AllGreyScale.story";
import { MixedGrayscale as _MixedGrayscale } from "./stories/MixedGrayscale.story";

export const Facebook: Story = { ..._Facebook };
export const Instagram: Story = { ..._Instagram };
export const YouTube: Story = { ..._YouTube };
export const LinkedIn: Story = { ..._LinkedIn };
export const Pinterest: Story = { ..._Pinterest };
export const TikTok: Story = { ..._TikTok };
export const Twitter: Story = { ..._Twitter };
export const MultipleLinks: Story = { ..._MultipleLinks };
export const AutoDetectNetwork: Story = { ..._AutoDetectNetwork };
export const GreyScale: Story = { ..._GreyScale };
export const AllGreyScale: Story = { ..._AllGreyScale };
export const MixedGrayscale: Story = { ..._MixedGrayscale };

export const HostlessHover: Story = {
  args: _Facebook.args,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByTestId("social-media-link-facebook");
    await userEvent.hover(link);
    await waitFor(() => expect(getComputedStyle(link, "::before").opacity).toBe("1"));
    const fill = readPresetStyles(() => getComputedStyle(link, "::before").backgroundColor);
    expect.soft(fill.defaultLookLight).toBe("oklch(0.97 0 0)");
    expect(fill.defaultLookDark).toBe("oklch(0.269 0 0)");
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/SocialMediaLink",
    component: SocialMediaLink,
  }),
};
