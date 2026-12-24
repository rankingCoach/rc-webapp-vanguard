import { afterEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from "@helpers/is-design-language";
import userEvent from "@testing-library/user-event";
import buttonStyles from "@vanguard/Button/Button.module.scss";
import { TopTask, TopTasks } from "./TopTasks";
import { dayOne, nextTask, labels } from "./_TopTasks.fixtures";

const cardOf = (task: TopTask) => screen.getByTestId(`ado-top-tasks-card-${task.id}`);

/** "Not now" hides the card, so the page renders the row again without it, the next task filling the row. */
const renderRowThatDropsDeferredTasks = (initialTasks: TopTask[], replacements: TopTask[]) => {
  let tasks = initialTasks;
  const view = render(<TopTasks labels={labels} tasks={tasks} onAction={vi.fn()} onNotNow={deferTask} />);
  function deferTask(deferredTask: TopTask) {
    tasks = [...tasks.filter((task) => task.id !== deferredTask.id), ...replacements.splice(0, 1)];
    view.rerender(<TopTasks labels={labels} tasks={tasks} onAction={vi.fn()} onNotNow={deferTask} />);
  }
  return view;
};

describe("TopTasks", () => {
  const [first, second, third] = dayOne;

  test("hands keyboard focus to the card that takes the deferred card's place", async () => {
    renderRowThatDropsDeferredTasks([first, second, third], [nextTask]);

    await userEvent.click(screen.getAllByRole("button", { name: "Not now" })[0]);

    expect(screen.queryByTestId(`ado-top-tasks-card-${first.id}`)).not.toBeInTheDocument();
    expect(cardOf(second)).toContainElement(document.activeElement as HTMLElement);
  });

  test("hands keyboard focus to the card before it when the last card is deferred", async () => {
    renderRowThatDropsDeferredTasks([first, second], []);

    const notNowButtons = screen.getAllByRole("button", { name: "Not now" });
    await userEvent.click(notNowButtons[notNowButtons.length - 1]);

    expect(cardOf(first)).toContainElement(document.activeElement as HTMLElement);
  });

  test("hands keyboard focus to the next control on the page when the only card is deferred", async () => {
    let tasks = [first];
    const deferTask = () => {
      tasks = [];
      view.rerender(page());
    };
    const page = () => (
      <>
        <TopTasks labels={labels} tasks={tasks} onAction={vi.fn()} onNotNow={deferTask} />
        <button type="button">{"Next on the page"}</button>
      </>
    );
    const view = render(page());

    await userEvent.click(screen.getByRole("button", { name: "Not now" }));

    expect(screen.queryByTestId("ado-top-tasks")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Next on the page" }));
  });

  describe("buttons", () => {
    const whiteCardTask = second;
    // Vanguard puts the test id on the button's container; the variant class sits on the button inside it.
    const buttonIn = (testId: string) => {
      const container = screen.getByTestId(testId);
      return container.querySelector("button") ?? container;
    };
    const actionButtonOf = (task: TopTask) => buttonIn(`ado-top-tasks-action-${task.id}-${task.action?.kind}`);
    const notNowButtonOf = (task: TopTask) => buttonIn(`ado-top-tasks-not-now-${task.id}`);
    const looks: [string, string | null][] = [["classic", null], ["the design language", ""], ["the default look", "default"]];

    afterEach(() => {
      document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
    });

    test.each(looks)("%s: accent shimmer on the recommended card, primary on a white one", (_name, look) => {
      if (look !== null) document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, look);
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      const recommendedAction = actionButtonOf(first);
      expect(recommendedAction).toHaveClass(buttonStyles.buttonShimmer, buttonStyles.accent);
      expect(recommendedAction).not.toHaveClass(buttonStyles.inverted);
      expect(actionButtonOf(whiteCardTask)).toHaveClass(buttonStyles.buttonPrimary);

      const recommendedNotNow = notNowButtonOf(first);
      expect(recommendedNotNow).toHaveClass(buttonStyles.buttonMuted, buttonStyles.inverted);
      expect(recommendedNotNow).not.toHaveClass(buttonStyles.accent);
      expect(notNowButtonOf(whiteCardTask)).not.toHaveClass(buttonStyles.inverted);
    });
  });
});
