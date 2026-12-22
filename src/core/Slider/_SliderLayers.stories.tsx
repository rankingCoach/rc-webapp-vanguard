import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, waitFor, within } from 'storybook/test';
import { Slider } from './Slider';

const meta = {
  title: 'Vanguard/Slider/Layers',
  component: Slider,
  args: { type: 'primary', value: [20, 70], min: 0, max: 100 },
} satisfies Meta<typeof Slider>;
export default meta;
type Story = StoryObj<typeof meta>;

const attribute = 'data-design-language';
const looks = { classic: null, 'design language': '', default: 'default' };
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};

const render: Story['render'] = (args) => (
  <div className="slider-layers-story" style={{ width: 300, padding: 40 }}>
    {/* The handle's input takes no pointer events here, so the hit test sees the handle itself. */}
    <style>
      {'.slider-layers-story * { transition: none !important; } .slider-layers-story input { pointer-events: none; }'}
    </style>
    {Object.keys(looks).map((name) => (
      <div key={name} data-testid={name} style={{ marginBlock: 40 }}>
        <Slider {...args} />
      </div>
    ))}
  </div>
);

const thumbs = (scope: HTMLElement) => [...scope.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]')];
const middle = (element: HTMLElement) => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};
/** The slider part drawn on top at a point. */
const topPart = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot^="slider"]');

/** Every handle covers the bar on both sides of its centre. */
const expectHandlesOnTop = async (scope: HTMLElement, state: string) => {
  // While a handle is held the others ignore the pointer, which would hide them from the hit test.
  const restore = thumbs(scope).map((thumb) => {
    const { pointerEvents } = thumb.style;
    thumb.style.pointerEvents = 'auto';
    return () => {
      thumb.style.pointerEvents = pointerEvents;
    };
  });
  const found = thumbs(scope).map((thumb) => {
    const { x, y } = middle(thumb);
    return [x - 4, x + 4].map((at) => topPart(at, y)?.dataset.slot);
  });
  restore.forEach((undo) => undo());
  await expect(found, state).toEqual(thumbs(scope).map(() => ['slider-thumb', 'slider-thumb']));
};

/** Holds a handle, moves it, runs the check and lets go. */
const drag = async (thumb: HTMLElement, distance: number, whileHeld: () => Promise<void>) => {
  const { x, y } = middle(thumb);
  const left = thumb.style.left;
  const pointer = { pointerId: 1, button: 0, buttons: 1, clientY: y };
  fireEvent.pointerDown(thumb, { ...pointer, clientX: x });
  fireEvent.pointerMove(document, { ...pointer, clientX: x + distance / 2 });
  fireEvent.pointerMove(document, { ...pointer, clientX: x + distance });
  await waitFor(() => expect(thumb.style.left).not.toBe(left));
  await whileHeld();
  fireEvent.pointerUp(document, { ...pointer, buttons: 0, clientX: x + distance });
  await waitFor(() => expect(thumb).not.toHaveClass('Mui-active'));
};

const inEveryLook = async (canvasElement: HTMLElement, check: (scope: HTMLElement, name: string) => Promise<void>) => {
  const previous = document.body.getAttribute(attribute);
  try {
    for (const [name, look] of Object.entries(looks)) {
      setLook(look);
      await check(within(canvasElement).getByTestId(name), name);
    }
  } finally {
    setLook(previous);
  }
};

/** A moved handle of a range stays above the bar, while it is held and after it is let go. */
export const RangeHandlesStayOnTop: Story = {
  render,
  play: async ({ canvasElement }) => {
    await inEveryLook(canvasElement, async (scope, name) => {
      await expect(thumbs(scope), name).toHaveLength(2);
      await expectHandlesOnTop(scope, `${name}, untouched`);
      for (const [index, distance] of [
        [0, 30],
        [1, -30],
      ]) {
        const state = `${name}, handle ${index + 1}`;
        await drag(thumbs(scope)[index], distance, () => expectHandlesOnTop(scope, `${state} held`));
        await expectHandlesOnTop(scope, `${state} let go`);
      }
    });
  },
};

/** The single handle stays above the bar too, and the marks stay under the rail and the bar. */
export const SingleHandleStaysOnTop: Story = {
  args: {
    value: 60,
    marks: [
      { value: 30, label: '30' },
      { value: 90, label: '90' },
    ],
  },
  render,
  play: async ({ canvasElement }) => {
    await inEveryLook(canvasElement, async (scope, name) => {
      await expectHandlesOnTop(scope, `${name}, untouched`);
      await drag(thumbs(scope)[0], 20, () => expectHandlesOnTop(scope, `${name} held`));
      await expectHandlesOnTop(scope, `${name} let go`);
      const covers = [...scope.querySelectorAll<HTMLElement>('[data-slot="slider-mark"]')].map((mark) => {
        const { x, y } = middle(mark);
        return topPart(x, y)?.dataset.slot;
      });
      await expect(covers, `${name} marks`).toEqual(['slider-track', 'slider-rail']);
    });
  },
};

/** When the handles meet, the held one is above the other. */
export const HeldHandleIsAboveTheOther: Story = {
  args: { value: [40, 60] },
  render,
  play: async ({ canvasElement }) => {
    await inEveryLook(canvasElement, async (scope, name) => {
      const [first, second] = thumbs(scope);
      const gap = middle(second).x - middle(first).x;
      await drag(first, gap - 4, async () => {
        second.style.pointerEvents = 'auto';
        const { x, y } = middle(first);
        const top = topPart(x + 2, y);
        second.style.pointerEvents = 'none';
        await expect(top, name).toBe(first);
      });
    });
  },
};
