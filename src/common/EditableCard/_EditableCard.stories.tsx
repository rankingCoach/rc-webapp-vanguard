import React from "react";
import { EditableCard, EditableCardProps } from "./EditableCard";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { expectClassicPaint } from "@test-utils/storybook-preset-styles";
import { Text } from "@vanguard/Text/Text";
import { expect, userEvent, within } from "storybook/test";

export default {
  ...SbDecorator({
  title: "BuildingBlocks/EditableCard",
  component: EditableCard,
}),
};

export const EditableCardStory = (props: EditableCardProps) => {
  const {
    title = "Business Details",
    children = <Text>This is a text children</Text>,
    editCallback = () => {
      alert("CLICK");
    },
  } = props;

  return (
    <div style={{ width: "800px" }}>
      <EditableCard {...props} title={title} editCallback={editCallback}>
        {children}
      </EditableCard>
    </div>
  );
};

/** `editButtonVariant="muted"` without a text: the round edit button in the grey tint, on a long title too. */
export const RoundEditButton = {
  render: () => (
    <div style={{ width: "360px", maxWidth: "100%" }}>
      <EditableCard
        title="Geschäftsbeschreibung und Öffnungszeiten an Feiertagen"
        editButtonVariant="muted"
        headerLayout="spread"
        editCallback={() => undefined}
        testId="editable-card"
      >
        <Text translate={false}>{"Montag bis Freitag"}</Text>
      </EditableCard>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const card = within(canvasElement).getByTestId("editable-card");
    const button = await within(card).findByRole("button");
    // Two reads of a running transition differ.
    button.style.transition = "none";
    const { width, height, borderRadius, backgroundColor } = getComputedStyle(button);
    await expect([width, height, borderRadius]).toEqual(["32px", "32px", "50%"]);
    await expect(backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await expectClassicPaint(card, "at rest");
    await userEvent.hover(button);
    await expectClassicPaint(card, "edit button hovered");
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expectClassicPaint(card, "edit button focused");
  },
};
