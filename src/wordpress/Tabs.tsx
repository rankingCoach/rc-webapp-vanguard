import type { SyntheticEvent } from 'react';

import { TabsControl, type TabsProps as CoreTabsProps } from '../core/Tabs/Tabs';

export interface TabsProps extends Omit<CoreTabsProps, 'onValueChange'> {
  onChange?: (event: SyntheticEvent, value: any) => void;
  onValueChange?: (value: any, event: SyntheticEvent) => void;
}

export const Tabs = ({ onChange, onValueChange, ...props }: TabsProps) => (
  <TabsControl
    {...props}
    onLegacyChange={(value, event) => {
      onChange?.(event, value);
      onValueChange?.(value, event);
    }}
  />
);
