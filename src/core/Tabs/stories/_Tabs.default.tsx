import { StoryObj } from '@storybook/react';
import React, { useState } from 'react';

import { Tabs, TabsProps } from '../Tabs';

export type Story = StoryObj<typeof Tabs>;

/** The scrolling viewport that wraps the tablist (implementation-agnostic: direct parent of role="tablist"). */
export const scrollerOf = (tablist: HTMLElement): HTMLElement | null => tablist.parentElement;

/** Reads a CSS custom property resolved on the document root. */
export const resolvedVar = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export type TabsHarnessProps = Omit<TabsProps, 'value' | 'onValueChange'> & {
  /** Initial value for the controlled state. Ignored when `uncontrolled` is set. */
  initialValue?: any;
  /** When true, no `value` prop is passed to Tabs. */
  uncontrolled?: boolean;
  /** Spy forwarded to Tabs `onValueChange` */
  onValueChange?: TabsProps['onValueChange'];
  /** Optional width (px or CSS string) for a wrapping element */
  width?: number | string;
};

export const TabsHarness = ({
  initialValue,
  uncontrolled = false,
  onValueChange,
  width,
  ...tabsProps
}: TabsHarnessProps) => {
  const [value, setValue] = useState<any>(initialValue);

  const handleChange: TabsProps['onValueChange'] = (next, details) => {
    setValue(next);
    onValueChange?.(next, details);
  };

  const tabs = uncontrolled ? (
    <Tabs {...tabsProps} onValueChange={onValueChange} />
  ) : (
    <Tabs {...tabsProps} value={value} onValueChange={handleChange} />
  );

  return width === undefined ? tabs : <div style={{ width }}>{tabs}</div>;
};
