import { pickDataAttributes } from '@helpers/data-attributes';
import React, { MouseEventHandler, MutableRefObject } from 'react';

/**
 * No `data-*` index signature on purpose (consumer prop-type contract, .472): it made a consumer's own props interface
 * unassignable. JSX accepts any hyphenated `data-*` attribute without one; they are still forwarded.
 */
export interface ComponentContainerProps {
  'data-slot'?: string;
  children: React.ReactNode;
  className?: string;
  innerRef?: MutableRefObject<HTMLDivElement | null> | ((node?: Element | null | undefined) => void);
  onClick?: MouseEventHandler<Element>;
  style?: React.CSSProperties;
  testId?: string;
  id?: string;
  // TODO Add more roles here as needed!
  role?: 'article';
}

export const ComponentContainer = (props: ComponentContainerProps) => {
  const { children, className, onClick, innerRef, style, testId, id } = props;
  return (
    <div
      role={props.role}
      id={id}
      data-testid={testId}
      ref={innerRef}
      style={style}
      onClick={onClick}
      className={className}
      {...pickDataAttributes(props)}
    >
      {children}
    </div>
  );
};
