import { InfoIcon, InfoIconProps } from "./InfoIcon";
import React from "react";
import {disableControls, SbDecorator} from "@test-utils/get-storybook-decorator";
import { expectClassicPaint } from "@test-utils/storybook-preset-styles";
import {IconSize} from "@vanguard/Icon/Icon";
import { expect, userEvent, within } from "storybook/test";

export default {
  ...SbDecorator({
    title: "BuildingBlocks/InfoIcon",
    component: InfoIcon,
    extra: {
      argTypes: {
        message: {
          name: 'message',
          type: {name: 'string', required: true},
          defaultValue: 'InfoIcon example',
        },
        size: {
          defaultValue: IconSize.small
        }
      },
    },
  }),
};

export const InfoIconStory = (props: InfoIconProps) => {
  return (
    <div>
        <InfoIcon {...props} />
    </div>
  );
};

/** A 20px disc without a line around it, the same in classic and under the design language, at rest and hovered. */
InfoIconStory.play = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const icon = await within(canvasElement).findByTestId('info-icon');
  await expectClassicPaint(icon, 'at rest');
  const { width, height, borderTopWidth } = getComputedStyle(icon.firstElementChild!);
  await expect([width, height, borderTopWidth]).toEqual(['20px', '20px', '0px']);
  await userEvent.hover(icon);
  await expectClassicPaint(icon, 'hovered');
};
