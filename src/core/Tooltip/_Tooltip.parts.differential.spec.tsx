import { act, fireEvent, render } from '@testing-library/react';
import React, { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tooltip as TooltipPrimitive } from '../../primitives/react/Tooltip/Tooltip';
import { Tooltip } from './Tooltip';

/**
 * Tooltip compound parts (arch stream gap 1, plan §41.7; watchdog: "parts over the existing primitive, Popover
 * untouched"): `Tooltip.Root` + `Trigger` + `Popup` + `Arrow` render the primitive with the props they collect, so the
 * DOM is the primitive's, byte for byte. Same cases as `_tooltip-parity` (the shapes Popover drives), each written once
 * as primitive props and once as parts, through open → hover → focus → touch → Escape. Only React's useId token is
 * normalized (two mounts cannot share it).
 */
type AnyProps = Record<string, unknown>;
type Case = { name: string; props: AnyProps };

const Title = () => (
  <>
    <b>{'Title'}</b>
    <i>{'message'}</i>
  </>
);

const CASES: Case[] = [
  { name: 'closed, node title', props: { open: false, title: <Title />, arrow: true, placement: 'top' } },
  { name: 'open, node title, arrow, top', props: { open: true, title: <Title />, arrow: true, placement: 'top' } },
  { name: 'open, no arrow, bottom', props: { open: true, title: <Title />, arrow: false, placement: 'bottom' } },
  { name: 'open, right-start', props: { open: true, title: <Title />, arrow: true, placement: 'right-start' } },
  { name: 'open, string title', props: { open: true, title: 'Plain', arrow: true, placement: 'top' } },
  { name: 'closed, string title', props: { open: false, title: 'Plain', placement: 'top' } },
  {
    name: 'open, describeChild',
    props: { open: true, title: <Title />, describeChild: true, arrow: true, placement: 'left' },
  },
  {
    name: 'open, non-interactive',
    props: { open: true, title: <Title />, disableInteractive: true, arrow: true, placement: 'top' },
  },
  {
    name: 'open, classes',
    props: {
      open: true,
      title: <Title />,
      arrow: true,
      placement: 'top',
      classes: { popper: 'p-x', tooltip: 't-x', arrow: 'a-x' },
    },
  },
  {
    name: 'open, Popover slotProps (max width, z-index, class, placement, fixed) + tooltip/arrow slot props',
    props: {
      open: true,
      title: <Title />,
      arrow: true,
      placement: 'top',
      disableInteractive: true,
      slotProps: {
        tooltip: { style: { maxWidth: 240 }, className: 'surface-x' },
        arrow: { className: 'arrow-x' },
        popper: {
          style: { maxWidth: 240, zIndex: 1500 },
          className: 'vanguard-popover MuiTooltip-popper-dark',
          placement: 'top',
          popperOptions: { strategy: 'fixed', modifiers: [{ name: 'computeStyles', options: { adaptive: false } }] },
        },
      },
    },
  },
  { name: 'open, empty title stays closed', props: { open: true, title: '', placement: 'top' } },
];

const trigger = () => (
  <button type="button" className="consumer">
    {'trigger'}
  </button>
);

const asPrimitive = ({ props }: Case) => (
  <TooltipPrimitive {...(props as { title: React.ReactNode })}>{trigger()}</TooltipPrimitive>
);

const asParts = ({ props }: Case) => {
  const { title, arrow, slotProps = {}, ...root } = props as AnyProps & { slotProps?: AnyProps };
  const { tooltip, arrow: arrowSlot, ...rootSlots } = slotProps as { tooltip?: AnyProps; arrow?: AnyProps };
  return (
    <Tooltip.Root {...root} slotProps={rootSlots}>
      <Tooltip.Trigger>{trigger()}</Tooltip.Trigger>
      <Tooltip.Popup {...tooltip}>
        {title as React.ReactNode}
        {arrow ? <Tooltip.Arrow {...arrowSlot} /> : null}
      </Tooltip.Popup>
    </Tooltip.Root>
  );
};

const normalize = (html: string) => html.replace(/_r_[0-9a-z]+_/g, 'ID');
const flush = () =>
  act(async () => {
    await Promise.resolve();
    vi.advanceTimersByTime(0);
  });

const run = async (element: React.ReactElement) => {
  const trace: { step: string; body: string; userSelect?: string }[] = [];
  const snap = (step: string) =>
    trace.push({
      step,
      body: normalize(document.body.innerHTML),
      userSelect: (document.body.style as unknown as { WebkitUserSelect?: string }).WebkitUserSelect,
    });
  const view = render(element);
  await flush();
  snap('mount');
  const button = view.getByText('trigger');
  fireEvent.mouseOver(button);
  await flush();
  snap('mouseOver');
  fireEvent.mouseLeave(button);
  await flush();
  snap('mouseLeave');
  fireEvent.focus(button);
  await flush();
  snap('focus');
  fireEvent.touchStart(button);
  await flush();
  snap('touchStart');
  act(() => vi.advanceTimersByTime(700));
  fireEvent.touchEnd(button);
  await flush();
  snap('touchEnd');
  fireEvent.keyDown(document, { key: 'Escape' });
  act(() => vi.advanceTimersByTime(1600));
  await flush();
  snap('Escape');
  view.unmount();
  view.container.remove();
  return trace;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Tooltip parts render the primitive byte-identically', () => {
  it.each(CASES.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    const primitive = await run(asPrimitive(c));
    const parts = await run(asParts(c));
    expect(parts).toEqual(primitive);
  });
});

describe('Tooltip parts', () => {
  it('Trigger: a text child gets a default <button type="button">; render keeps ref, className and handler', async () => {
    const ref = createRef<HTMLAnchorElement>();
    const clicks: string[] = [];
    const view = render(
      <>
        <Tooltip.Root open>
          <Tooltip.Trigger>{'Plain trigger'}</Tooltip.Trigger>
          <Tooltip.Popup>{'One'}</Tooltip.Popup>
        </Tooltip.Root>
        <Tooltip.Root open>
          <Tooltip.Trigger
            render={<a href="#t" ref={ref} className="consumer" onClick={() => clicks.push('consumer')} />}
          >
            {'Link trigger'}
          </Tooltip.Trigger>
          <Tooltip.Popup>{'Two'}</Tooltip.Popup>
        </Tooltip.Root>
      </>,
    );
    await flush();
    const plain = view.getByText('Plain trigger');
    expect(plain.tagName).toBe('BUTTON');
    expect(plain.getAttribute('type')).toBe('button');
    expect(plain.getAttribute('aria-label')).toBe('One');
    const link = view.getByText('Link trigger');
    expect(link.tagName).toBe('A');
    expect(ref.current).toBe(link);
    expect(link.className).toBe('consumer');
    fireEvent.click(link);
    expect(clicks).toEqual(['consumer']);
    expect(link.getAttribute('aria-label')).toBe('Two');
  });

  it('Trigger render function gets the state', async () => {
    const view = render(
      <Tooltip.Root open>
        <Tooltip.Trigger
          render={(props, state) => <span {...(props as object)} data-state={state.open ? 'open' : 'closed'} />}
        >
          {'Fn trigger'}
        </Tooltip.Trigger>
        <Tooltip.Popup>{'Tip'}</Tooltip.Popup>
      </Tooltip.Root>,
    );
    await flush();
    expect(view.getByText('Fn trigger').getAttribute('data-state')).toBe('open');
  });

  it('a part outside Tooltip.Root, or a Root without Trigger and Popup, throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Tooltip.Popup>{'x'}</Tooltip.Popup>)).toThrow(/Tooltip\.Root/);
    expect(() => render(<Tooltip.Root>{null}</Tooltip.Root>)).toThrow(/Tooltip\.Trigger/);
    vi.mocked(console.error).mockRestore();
  });

  it('the statics are plain functions on a plain object (no Proxy)', () => {
    expect(Object.keys(Tooltip).sort()).toEqual(['Arrow', 'Popup', 'Root', 'Trigger']);
    for (const part of Object.values(Tooltip)) expect(typeof part).toBe('function');
  });
});
