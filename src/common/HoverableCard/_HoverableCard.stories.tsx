import { HoverableCard, type HoverableCardProps } from "./HoverableCard";
import React from "react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { expectClassicPaint } from "@test-utils/storybook-preset-styles";
import { Text } from "@vanguard/Text/Text";
import { expect, userEvent, within } from "storybook/test";


export default {
  ...SbDecorator({
  title: "BuildingBlocks/HoverableCard",
  component: HoverableCard,
}),
};

export const HoverableCardStory = (props: HoverableCardProps) => {
  const {
    title = "Descriptions",
    subtitles = ["3 added"],
    children = <Text>This is a text children</Text>,
    onClick = () => {
      alert("CLICK");
    }
  } = props;
  return (
    <div >
      <HoverableCard {...props} title={title} subtitles={subtitles} onClick={onClick}>
        {children}
      </HoverableCard>
    </div>
  );
};

/** 20px on every side; the pencil is a round tinted button, an action with a label a pill in the same tint. */
export const EditActions = {
  render: () => (
    <div style={{ display: "grid", gap: 16, width: 320, maxWidth: "100%" }}>
      <HoverableCard title="Descriptions" subtitles={["3 added"]} onClick={() => undefined} testId="pencil-card">
        <Text>This is a text children</Text>
      </HoverableCard>
      <HoverableCard
        title="Fotos und Videos Ihres Unternehmens"
        onClick={() => undefined}
        buttonProps={{ children: "Add assets" }}
        testId="label-card"
      >
        <Text>This is a text children</Text>
      </HoverableCard>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    for (const name of ["pencil-card", "label-card"]) {
      const card = canvas.getByTestId(name);
      const button = await within(card).findByRole("button");
      // Two reads of a running transition differ.
      button.style.transition = "none";
      await expect(getComputedStyle(card).padding).toBe("20px");
      await expect(getComputedStyle(button).height).toBe("32px");
      await expectClassicPaint(card, `${name} at rest`);
      await userEvent.hover(button);
      await expectClassicPaint(card, `${name} hovered`);
      button.focus();
      await expectClassicPaint(card, `${name} focused`);
    }
  },
};
