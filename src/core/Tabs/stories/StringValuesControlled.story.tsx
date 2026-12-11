import React from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TabProps } from '../Tab/Tab';
import type { TabsChangeHandler } from '../Tabs';
import { Story, TabsHarness } from './_Tabs.default';

type Key = 'a' | 'b' | 'c';

// Type-compat proof (C01/C02): generic TabProps<T> and a narrowly-typed onValueChange value
const typedTabs: TabProps<Key>[] = [
  { label: 'A', value: 'a', component: <p>Content A</p> },
  { label: 'B', value: 'b', component: <p>Content B</p> },
  { label: 'C', value: 'c', component: <p>Content C</p> },
];

export const StringValuesControlled: Story = {
  args: {
    onValueChange: fn(),
  },
  render: (args) => {
    const onValueChange = (v: Key, details: Parameters<TabsChangeHandler>[1]) => args.onValueChange?.(v, details);
    return <TabsHarness tabs={typedTabs} initialValue="b" onValueChange={onValueChange} />;
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    await expect(canvas.getByText('Content B')).toBeVisible();
    await expect(canvas.queryByText('Content C')).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole('tab', { name: 'C' }));

    await expect(args.onValueChange).toHaveBeenCalledWith('c', expect.objectContaining({ event: expect.anything() }));
    await expect(canvas.getByRole('tab', { name: 'C' })).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'false');
    await expect(canvas.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    await expect(canvas.getByText('Content C')).toBeVisible();
  },
};
