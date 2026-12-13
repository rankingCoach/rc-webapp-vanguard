import { userEvent as browserInput } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import styles from './AIAssistantPanel.module.scss';
/**
 * MUI contract (characterization) stories for AIAssistantPanel, run in a real browser.
 *
 * Locks real Grow / Fade / Collapse transition end states (computed opacity / visibility / height) through
 * the panel's status flows. The panel imports Collapse and Fade through deep paths
 * (`@mui/material/Collapse/Collapse`, `@mui/material/Fade/Fade`), which v7 rejects; after the import fix
 * these stories must still pass unchanged.
 */
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React, { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AIAssistantStatus } from '../AIAssistant';
import { aiAssistantStore } from '../stories/bootstrap/aiassistant.test.slice';
import { AIAssistantPanel } from './AIAssistantPanel';

type Story = StoryObj<typeof AIAssistantPanel>;

const ID = 'contractPanel';
const STATUSES: AIAssistantStatus[] = ['closed', 'writing', 'open', 'adjust', 'needsCommand'];

const Harness = ({
  initial,
  onKeep,
  onAdjust,
}: {
  initial: AIAssistantStatus;
  onKeep?: () => void;
  onAdjust?: (...args: unknown[]) => void;
}) => {
  const [status, setStatus] = useState<AIAssistantStatus>(initial);
  const [value, setValue] = useState('Generated text');
  return (
    <div style={{ width: 500, paddingBottom: 400 }}>
      <div>
        {STATUSES.map((s) => (
          <button key={s} data-testid={`set-${s}`} onClick={() => setStatus(s)}>
            {s}
          </button>
        ))}
        <span data-testid="current-status">{status}</span>
      </div>
      <div style={{ position: 'relative', height: 40, border: '1px solid var(--n200)' }}>
        {value}
        <AIAssistantPanel
          id={ID}
          value={value}
          setValue={setValue}
          status={status}
          setStatus={setStatus}
          generateCallback={async () => ''}
          onKeepCallback={onKeep}
          onAdjustClick={onAdjust}
        />
      </div>
    </div>
  );
};

const layers = (canvasElement: HTMLElement) => {
  const panel = within(canvasElement).getByTestId(`${ID}_Panel`);
  const grow = panel.firstElementChild as HTMLElement;
  return {
    panel,
    grow,
    writing: grow.children[0].firstElementChild as HTMLElement,
    main: grow.children[1].firstElementChild as HTMLElement,
  };
};

// Under a loaded full-suite run Grow (350ms) / Fade / Collapse can take longer than waitFor's 1s default.
const SETTLE = { timeout: 5000 };

const expectHidden = async (el: HTMLElement) => {
  await waitFor(() => {
    const s = getComputedStyle(el);
    expect(s.visibility).toBe('hidden');
    expect(s.opacity).toBe('0');
  }, SETTLE);
};
const expectShown = async (el: HTMLElement) => {
  await waitFor(() => {
    const s = getComputedStyle(el);
    expect(s.visibility).toBe('visible');
    expect(s.opacity).toBe('1');
  }, SETTLE);
};
/** The two command textareas (needsCommand first, adjust second), by their placeholder. */
const commandTextareas = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByPlaceholderText('Write commands to the Assistant')
    .filter((el) => el.tagName === 'TEXTAREA' && !el.hasAttribute('aria-hidden'));

export const GrowOpenClose: Story = {
  render: () => <Harness initial="closed" onKeep={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { grow, main, writing, panel } = layers(canvasElement);

    await expect(getComputedStyle(panel).position).toBe('absolute');
    await expect(getComputedStyle(panel).zIndex).toBe('1100');
    await expectHidden(grow);

    await userEvent.click(canvas.getByTestId('set-open'));
    await expectShown(grow);
    // fully grown (not scaled down) once the enter transition settles
    await waitFor(() => expect(getComputedStyle(grow).transform).toBe('none'), SETTLE);
    await expectShown(main);
    await expectHidden(writing);
    await expect(canvas.getByRole('button', { name: /keep/i })).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: /keep/i }));
    await expect(canvas.getByTestId('current-status')).toHaveTextContent('closed');
    await expectHidden(grow);
    // Nothing unmounts on exit
    await expect(canvas.getByText('Assistant')).toBeInTheDocument();
  },
};

export const WritingFade: Story = {
  render: () => <Harness initial="writing" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { writing, main } = layers(canvasElement);
    await expectShown(writing);
    await expectHidden(main);
    await expect(canvas.getByText('Stop')).toBeVisible();

    await userEvent.click(canvas.getByTestId('set-open'));
    await expectHidden(writing);
    await expectShown(main);
  },
};

// The writing bar and the menu share one spot: the outgoing layer must be gone before the incoming one shows,
// or both bars are visible on top of each other during the swap.
export const StateSwapNoOverlap: Story = {
  render: () => <Harness initial="open" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { writing, main } = layers(canvasElement);
    await expectShown(main);

    await userEvent.click(canvas.getByTestId('set-writing'));
    await waitFor(() => expect(getComputedStyle(main).visibility).toBe('hidden'), { timeout: 120 });
    await expectShown(writing);

    await userEvent.click(canvas.getByTestId('set-open'));
    await waitFor(() => expect(getComputedStyle(writing).visibility).toBe('hidden'), { timeout: 120 });
    await expectShown(main);
  },
};

export const AdjustCollapseAndToneGrow: Story = {
  render: () => <Harness initial="open" onAdjust={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { main } = layers(canvasElement);

    // "adjust" also matches the harness status button; use the panel's own "Adjust" button
    await userEvent.click(within(main).getByRole('button', { name: 'Adjust' }));
    await expect(canvas.getByTestId('current-status')).toHaveTextContent('adjust');
    // open -> adjust: Keep row unmounts, adjust section expands, command section stays collapsed
    await waitFor(() => expect(within(main).queryByRole('button', { name: /keep/i })).toBeNull(), SETTLE);
    const [needsCommand, adjust] = commandTextareas(canvasElement);
    await waitFor(() => expect(adjust).toBeVisible(), SETTLE);
    const shorten = canvas.getByText('Shorten').closest('button') as HTMLElement;
    await waitFor(() => expect(shorten).toBeVisible(), SETTLE);
    // the expanded section is laid out: the option below the textarea has real height
    await expect(shorten.getBoundingClientRect().height).toBeGreaterThan(20);
    await expect(shorten.getBoundingClientRect().top).toBeGreaterThan(adjust.getBoundingClientRect().top);
    await expect(needsCommand).not.toBeVisible();

    const dropdown = canvas.getByText('Formal').closest('button')!.parentElement as HTMLElement;
    await expectHidden(dropdown);
    await userEvent.hover(canvas.getByText('Change tone'));
    await expectShown(dropdown);
    await userEvent.hover(canvas.getByText('Shorten'));
    await expectHidden(dropdown);
  },
};

export const EscapeCloses: Story = {
  render: () => <Harness initial="needsCommand" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { grow, main } = layers(canvasElement);
    await expectShown(main);
    const [needsCommand] = commandTextareas(canvasElement);
    await waitFor(() => expect(needsCommand).toBeVisible(), SETTLE);
    // needsCommand textarea is autofocused
    await waitFor(() => expect(needsCommand).toHaveFocus(), SETTLE);

    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByTestId('current-status')).toHaveTextContent('closed');
    await expectHidden(grow);
  },
};

export default {
  ...SbDecorator({
    title: 'Vanguard/AIAssistantPanel/MUI Contract',
    component: AIAssistantPanel,
    // Textarea (InputBase) needs a redux store, same as the existing AIAssistant stories.
    opts: { customStore: aiAssistantStore },
  }),
};

export const HostlessPanelPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <Harness initial="adjust" />,
  play: async ({ canvasElement }) => {
    const { main, panel } = layers(canvasElement);
    const find = (name: string) => canvasElement.querySelector<HTMLElement>(`.${name}`)!;
    const writing = canvasElement.querySelectorAll(`.${styles.container}`)[0];
    const dropdown = find(styles.dropdown);
    const adjustItem = within(main).getByText('Shorten');
    const writingLabel = within(writing as HTMLElement).getByText(/^writing$/i);
    const escapeLabel = within(writing as HTMLElement).getByText('ESC');
    await expectShown(main);
    await waitFor(() => expect(writing.querySelector(`.${styles.animation} path`)).toBeInTheDocument(), SETTLE);

    const adjustContent = adjustItem.closest(`.${styles.content}`)!;
    await browserInput.hover(adjustContent);
    const paints = readPresetStyles(() => {
      const boxes = [main, dropdown, writing].map((el) => {
        const { backgroundColor, boxShadow, borderTopWidth } = getComputedStyle(el);
        return { backgroundColor, boxShadow, borderTopWidth };
      });
      const hover = getComputedStyle(adjustContent).backgroundColor;
      const animationFill = getComputedStyle(writing.querySelector(`.${styles.animation} path`)!).fill;
      const text = [writingLabel, escapeLabel, adjustItem].map((element) => getComputedStyle(element).color);
      return { boxes, hover, animationFill, text };
    });
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      for (const box of paints[scheme].boxes) {
        expect(box.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
        expect(box.boxShadow).not.toBe('none');
      }
      expect(paints[scheme].boxes[0].borderTopWidth).not.toBe('0px');
      expect(paints[scheme].hover).not.toBe('rgba(0, 0, 0, 0)');
      expect(paints[scheme].animationFill).not.toBe('rgb(0, 0, 0)');
      expect(paints[scheme].text[0]).toBe(paints[scheme].animationFill);
      expect(paints[scheme].text.slice(1)).toEqual([paints[scheme].text[1], paints[scheme].text[1]]);
    }
    expect(paints.defaultLookLight.boxes[0].backgroundColor).not.toBe(paints.defaultLookDark.boxes[0].backgroundColor);
    expect(paints.defaultLookLight.text[1]).toBe('oklch(0.556 0 0)');
    expect(paints.defaultLookDark.text[1]).toBe('oklch(0.708 0 0)');

    const host = panel.parentElement!;
    const hostTokens = { '--a1500': '#123456', '--n400': '#234567', '--n500': '#345678' };
    for (const [token, value] of Object.entries(hostTokens)) host.style.setProperty(token, value);
    try {
      const hostedInk = readPresetStyles(() =>
        [writingLabel, escapeLabel, adjustItem].map((element) => getComputedStyle(element).color),
      );
      for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
        expect(hostedInk[scheme]).toEqual(['rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)']);
      }
    } finally {
      for (const token of Object.keys(hostTokens)) host.style.removeProperty(token);
    }
  },
};
