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

  describe("design language", () => {
    const whiteCardTask = second;
    // Vanguard puts the test id on the button's container; the variant class sits on the button inside it.
    const actionButtonOf = (task: TopTask) => {
      const container = screen.getByTestId(`ado-top-tasks-action-${task.id}-${task.action?.kind}`);
      return container.querySelector("button") ?? container;
    };
    const notNowButtonOf = (task: TopTask) => {
      const container = screen.getByTestId(`ado-top-tasks-not-now-${task.id}`);
      return container.querySelector("button") ?? container;
    };

    afterEach(() => {
      document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
    });

    test("a white card's action is muted while the design language is off", () => {
      expect(whiteCardTask).toBeDefined();
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      expect(actionButtonOf(whiteCardTask)).toHaveClass(buttonStyles.buttonMuted);
    });

    test("a white card's action is the primary main action under the design language", () => {
      document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, "");
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      expect(actionButtonOf(whiteCardTask)).toHaveClass(buttonStyles.buttonPrimary);
    });

    test("the recommended tile's action is the accent shimmer under the design language", () => {
      const recommended = first;
      expect(recommended).toBeDefined();
      document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, "");
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      const action = actionButtonOf(recommended);
      expect(action).toHaveClass(buttonStyles.buttonShimmer);
      expect(action).toHaveClass(buttonStyles.accent);
      expect(action).not.toHaveClass(buttonStyles.inverted);
    });

    test("the recommended tile's action stays the inverted shimmer while the design language is off", () => {
      const recommended = first;
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      const action = actionButtonOf(recommended);
      expect(action).toHaveClass(buttonStyles.buttonShimmer);
      expect(action).toHaveClass(buttonStyles.inverted);
      expect(action).not.toHaveClass(buttonStyles.accent);
    });

    test('"Not now" on the recommended tile stays muted and inverted', () => {
      const recommended = first;
      document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, "");
      render(<TopTasks labels={labels} tasks={[first, second, third]} onAction={vi.fn()} onNotNow={vi.fn()} />);

      const notNow = notNowButtonOf(recommended);
      expect(notNow).toHaveClass(buttonStyles.buttonMuted);
      expect(notNow).toHaveClass(buttonStyles.inverted);
      expect(notNow).not.toHaveClass(buttonStyles.accent);
    });
  });
});
