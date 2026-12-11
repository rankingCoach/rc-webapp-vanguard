import { fireEvent, render } from '@testing-library/react';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import React, { useState } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { ToggleButtonGroup } from './index';
import { ToggleButtonGroup as Group } from './ToggleButtonGroup';

/**
 * ToggleButtonGroup compound parts (plan §41.7, alias-only): Root is the group, Item is ToggleButton. The statics are
 * today's components, so the group and every existing call site are untouched.
 */
type Shape = { exclusive: boolean; variant?: 'segmented' };
const initial = (exclusive: boolean) => (exclusive ? 'a' : ['a']);

const Composed = ({ exclusive, variant }: Shape) => {
  const [value, setValue] = useState<string | string[] | null>(initial(exclusive));
  return (
    <ToggleButtonGroup.Root
      value={value}
      exclusive={exclusive}
      variant={variant}
      onValueChange={(v) => setValue(v)}
      aria-label="g"
    >
      <ToggleButtonGroup.Item value="a">{'A'}</ToggleButtonGroup.Item>
      <ToggleButtonGroup.Item value="b">{'B'}</ToggleButtonGroup.Item>
      <ToggleButtonGroup.Item value="c" disabled>
        {'C'}
      </ToggleButtonGroup.Item>
    </ToggleButtonGroup.Root>
  );
};

const Today = ({ exclusive, variant }: Shape) => {
  const [value, setValue] = useState<string | string[] | null>(initial(exclusive));
  return (
    <ToggleButtonGroup
      value={value}
      exclusive={exclusive}
      variant={variant}
      onValueChange={(v) => setValue(v)}
      aria-label="g"
    >
      <ToggleButton value="a">{'A'}</ToggleButton>
      <ToggleButton value="b">{'B'}</ToggleButton>
      <ToggleButton value="c" disabled>
        {'C'}
      </ToggleButton>
    </ToggleButtonGroup>
  );
};

describe('ToggleButtonGroup parts', () => {
  it('are the existing components', () => {
    expect(ToggleButtonGroup).toBe(Group); // one object: internal importers of ToggleButtonGroup.tsx get it too
    expect(ToggleButtonGroup.Root).toBe(ToggleButtonGroup);
    expect(ToggleButtonGroup.Item).toBe(ToggleButton);
    expect(Object.keys(ToggleButtonGroup).sort()).toEqual(['Item', 'Root']);
  });

  it('leave the props of ToggleButtonGroup unchanged', () => {
    expectTypeOf<React.ComponentProps<typeof ToggleButtonGroup>>().toEqualTypeOf<
      React.ComponentProps<typeof ToggleButtonGroup.Root>
    >();
    expectTypeOf<React.ComponentProps<typeof ToggleButtonGroup.Item>>().toEqualTypeOf<
      React.ComponentProps<typeof ToggleButton>
    >();
  });

  const shapes = [
    { name: 'exclusive', exclusive: true, variant: undefined },
    { name: 'multiple, segmented', exclusive: false, variant: 'segmented' as const },
  ];

  it.each(shapes)('render and select the same as today’s exports ($name)', (shape) => {
    const trace = (el: React.ReactElement) => {
      const view = render(el);
      const steps = [view.container.innerHTML];
      fireEvent.click(view.getByText('B'));
      steps.push(view.container.innerHTML);
      fireEvent.click(view.getByText('A'));
      steps.push(view.container.innerHTML);
      view.unmount();
      return steps;
    };
    const composed = trace(<Composed {...shape} />);
    expect(composed).toEqual(trace(<Today {...shape} />));
    expect(composed[0]).toContain('data-slot="toggle-button-group"');
    expect(composed[0]).toContain('data-slot="toggle-button"');
    expect(composed[1]).not.toBe(composed[0]);
  });
});
