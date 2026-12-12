import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ChatHistoryCard, type ChatHistoryTitleEdit } from "./ChatHistoryCard";

test("shows scheduled history metadata and delegates each inline rename interaction", () => {
  const titleEdit: ChatHistoryTitleEdit = {
    isEditing: false,
    draft: "Morning check-in",
    onStart: vi.fn(),
    onChange: vi.fn(),
    onSave: vi.fn(),
    onCancel: vi.fn(),
    onBlur: vi.fn(),
  };
  const props = {
    title: "Morning check-in",
    summary: "A project update",
    isManuallyEdited: true,
    isScheduled: true,
    onDelete: vi.fn(),
  };
  const { rerender } = render(
    <ChatHistoryCard {...props} titleEdit={titleEdit} />,
  );
  expect(screen.getByText("Automated task")).toBeVisible();
  expect(screen.getByText("edited")).toBeVisible();
  expect(screen.getByText("A project update")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Edit conversation title" }),
  );
  expect(titleEdit.onStart).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Delete conversation" }));
  expect(props.onDelete).toHaveBeenCalledOnce();

  rerender(
    <ChatHistoryCard
      {...props}
      titleEdit={{ ...titleEdit, isEditing: true }}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Conversation title" });
  expect(input).toHaveValue("Morning check-in");
  fireEvent.change(input, { target: { value: "Monday check-in" } });
  expect(titleEdit.onChange).toHaveBeenCalledWith("Monday check-in");
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.keyDown(input, { key: "Escape" });
  fireEvent.blur(input);
  expect(titleEdit.onSave).toHaveBeenCalledOnce();
  expect(titleEdit.onCancel).toHaveBeenCalledOnce();
  expect(titleEdit.onBlur).toHaveBeenCalledOnce();
});
