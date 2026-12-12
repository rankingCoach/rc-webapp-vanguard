import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { ChatHistoryCard } from "./ChatHistoryCard";

const meta = {
  title: "Components/ChatHistoryCard",
  component: ChatHistoryCard,
  args: {
    title: "Weekly report",
    isScheduled: true,
    summary: "A summary of this week.",
    onDelete: fn(),
    titleEdit: {
      isEditing: false,
      draft: "",
      onStart: fn(),
      onChange: fn(),
      onSave: fn(),
      onCancel: fn(),
      onBlur: fn(),
    },
  },
} satisfies Meta<typeof ChatHistoryCard>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute("data-design-language");
  if (enabled) body.setAttribute("data-design-language", "");
  else body.removeAttribute("data-design-language");
  return () => {
    if (previous === null) body.removeAttribute("data-design-language");
    else body.setAttribute("data-design-language", previous);
  };
};

export const Classic: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Weekly report")).toBeVisible();
    await expect(canvas.getByText("Automated task")).toBeVisible();
  },
};
export const DesignLanguage: Story = {
  beforeEach: look(true),
  globals: { theme: "dark" },
  render: function Editable(args) {
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(args.title ?? "");
    const [title, setTitle] = useState(args.title);
    return (
      <ChatHistoryCard
        {...args}
        title={title}
        titleEdit={{
          ...args.titleEdit,
          isEditing,
          draft,
          onStart: () => setIsEditing(true),
          onChange: setDraft,
          onSave: () => {
            setTitle(draft);
            setIsEditing(false);
          },
        }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Edit conversation title" }),
    );
    const editor = canvas.getByRole("textbox", { name: "Conversation title" });
    await expect(editor).toHaveFocus();
    await userEvent.clear(editor);
    await userEvent.type(editor, "Updated report{Enter}");
    await expect(canvas.getByText("Updated report")).toBeVisible();
  },
};
