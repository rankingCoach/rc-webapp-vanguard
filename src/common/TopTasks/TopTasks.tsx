import { useEffect, useRef } from "react";
import { Button, ButtonSizes, ButtonTypes } from "@vanguard/Button/Button";
import { FontWeights, Text, TextTypes } from "@vanguard/Text/Text";
import { classNames } from "@helpers/classNames";
import { useHasDesignLanguageAttribute } from "@helpers/is-design-language";
import { AdoGlyph } from "@common/AdoGlyph/AdoGlyph";
import styles from "./TopTasks.module.scss";

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** The first focusable control after the row in document order: where focus goes once the row's last card is gone. */
const findFocusableAfter = (element: HTMLElement): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).find(
    (candidate) =>
      !element.contains(candidate) && Boolean(element.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING),
  ) ?? null;
export interface TopTask {
  id: string;
  title: string;
  detail?: string;
  source?: string;
  isRecommended?: boolean;
  unlocks?: readonly string[];
  action?: { kind: string; label: string };
}

export interface TopTasksLabels {
  recommends: string;
  notNow: string;
  unlocks: (tasks: readonly string[]) => string;
}

export interface TopTasksProps<Task extends TopTask = TopTask> {
  tasks: readonly Task[];
  labels: TopTasksLabels;
  onAction: (task: Task) => void;
  onNotNow: (task: Task) => void;
}

/**
 * The owner's three most important tasks as a row of cards over the trays. The first, the recommended step, stands
 * out on Ado's colours under "Recommends". Swipes once three don't fit.
 */
export const TopTasks = <Task extends TopTask>(props: TopTasksProps<Task>) => {
  const { tasks, labels, onAction, onNotNow } = props;
  // Under the design language a white card's action is the one main action in the theme colour (GEN rule 7, GST-20);
  // the dark recommended tile keeps its shimmer, which takes the theme's accent there (Vanguard `accent`).
  const designLanguage = useHasDesignLanguageAttribute();
  // GST-10: a card's buttons are the 40px default size of the design language.
  const buttonSize = designLanguage ? ButtonSizes.large : ButtonSizes.medium;
  const rowRef = useRef<HTMLOListElement>(null);
  // "Not now" removes the focused card; keyboard focus moves to the card that takes its place (or the one before it),
  // or, when it was the last card and the row goes, to the next control on the page.
  const pendingFocusIndexRef = useRef<number | null>(null);
  const focusAfterRowRef = useRef<HTMLElement | null>(null);

  const deferTask = (task: Task) => {
    pendingFocusIndexRef.current = tasks.indexOf(task);
    focusAfterRowRef.current = rowRef.current ? findFocusableAfter(rowRef.current) : null;
    onNotNow(task);
  };

  useEffect(() => {
    const deferredIndex = pendingFocusIndexRef.current;
    if (deferredIndex === null) return;
    pendingFocusIndexRef.current = null;
    const focusAfterRow = focusAfterRowRef.current;
    focusAfterRowRef.current = null;
    const cards = rowRef.current?.children;
    if (!cards || cards.length === 0) {
      if (focusAfterRow?.isConnected) focusAfterRow.focus();
      return;
    }
    const card = cards[Math.min(deferredIndex, cards.length - 1)];
    card.querySelector<HTMLElement>("button")?.focus();
  }, [tasks]);

  if (tasks.length === 0) return null;

  return (
    <section className={styles.wrap} data-testid="ado-top-tasks">
      <ol ref={rowRef} className={styles.row} data-testid="ado-top-tasks-list">
        {tasks.map((task) => (
          <li
            key={task.id}
            className={classNames(styles.card, task.isRecommended && styles.recommended)}
            data-recommended={task.isRecommended || undefined}
            data-testid={`ado-top-tasks-card-${task.id}`}
          >
            {(task.isRecommended || task.source) && (
              <span className={styles.eyebrow}>
                {task.isRecommended && (
                  <span className={styles.recommends}>
                    <AdoGlyph size={14} />
                    <Text
                      type={TextTypes.textCaption}
                      fontWeight={FontWeights.bold}
                      color="inherit"
                      translate={false}
                      testId={`ado-top-tasks-recommends-${task.id}`}
                    >
                      {labels.recommends}
                    </Text>
                  </span>
                )}
                {task.source && (
                  <Text type={TextTypes.textCaption} translate={false} color="inherit" className={styles.source}>
                    {task.source}
                  </Text>
                )}
              </span>
            )}
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false} className={styles.title}>
              {task.title}
            </Text>
            {task.detail && (
              <Text type={TextTypes.textHelp} translate={false} className={styles.detail}>
                {task.detail}
              </Text>
            )}
            {task.unlocks && task.unlocks.length > 0 && (
              <Text
                type={TextTypes.textCaption}
                translate={false}
                color={designLanguage ? undefined : "inherit"}
                className={styles.unlocks}
              >
                {labels.unlocks(task.unlocks)}
              </Text>
            )}
            {/* "Not now" stays while the action is hidden for a moment (T18 during a voice call). */}
            <span className={styles.foot}>
              {task.action && (
                <Button
                  type={
                    task.isRecommended
                      ? ButtonTypes.shimmer
                      : designLanguage
                        ? ButtonTypes.primary
                        : ButtonTypes.muted
                  }
                  size={buttonSize}
                  inverted={task.isRecommended && !designLanguage}
                  accent={task.isRecommended && designLanguage}
                  translate={false}
                  onClick={() => onAction(task)}
                  testId={`ado-top-tasks-action-${task.id}-${task.action.kind}`}
                >
                  {task.action.label}
                </Button>
              )}
              <Button
                type={ButtonTypes.muted}
                size={buttonSize}
                inverted={task.isRecommended}
                className={styles.notNow}
                translate={false}
                onClick={() => deferTask(task)}
                testId={`ado-top-tasks-not-now-${task.id}`}
              >
                {labels.notNow}
              </Button>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};
