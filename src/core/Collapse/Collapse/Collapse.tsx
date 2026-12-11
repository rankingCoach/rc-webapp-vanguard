import React from 'react';

import { OwnCollapse } from './own-collapse';

type Props = {
  open: boolean;
  orientation?: 'vertical' | 'horizontal';
  children: React.ReactNode;
  className?: string;
};

export const Collapse = (props: Props) => {
  const { open, children, className, orientation } = props;

  return (
    <OwnCollapse in={open} className={className} orientation={orientation}>
      {children}
    </OwnCollapse>
  );
};
