import { dataFlag } from '@helpers/data-attributes';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { calculateMarginForReactContainer } from '@vanguard/ActionBar/ActionBar.helpers';
import { ActionBarTemplateType } from '@vanguard/ActionBar/ActionBarRoot/ActionBarRoot';
import { ActionBarFooter } from '@vanguard/ActionBar/ActionBarTemplates/ActionBarFooter/ActionBarFooter';
import { ActionBarMessage } from '@vanguard/ActionBar/ActionBarTemplates/ActionBarMessage/ActionBarMessage';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import styles from './ActionBar.module.scss';

const ChildrenRender = (templateProps: ActionBarProps['templateProps']) => {
    if (!templateProps) {
      return null;
    }

    const { template } = templateProps;

    if (template === 'message') {
      return <ActionBarMessage {...templateProps} />;
    }

    if (template === 'footer') {
      return <ActionBarFooter {...templateProps} />;
    }

    console.error('Error | ActionBar | Invalid template ', template, templateProps);
    return null;
  };


export type ActionBarProps = {
  show: boolean;
  templateProps?: ActionBarTemplateType;
};

export const ActionBar = (props: ActionBarProps) => {
  const { show, templateProps } = props;
  const isDefaultLook = useIsDefaultVanguardLook();
  const actionBarRef = useRef<HTMLDivElement | null>(null);

  /**
   * Styles | Size & Position
   * ---
   * The "Unpublished Bar" positioning has to be aligned to the Business Profile Page
   * Due to Responsive Design, this can be achieved only with JS
   */
  const [pageDOMRect, setPageDOMRect] = useState<DOMRect>();

  function updateSize() {
    const reactContainer = document.getElementsByClassName('react-container')[0] as HTMLDivElement | undefined;
    if (reactContainer !== undefined) {
      setPageDOMRect(reactContainer.getBoundingClientRect());

      const actionBar = actionBarRef.current;
      const actionBarHeight = actionBar?.clientHeight ?? 0;
      // The bar floats above the bottom edge, so the end of the page has to clear that gap too
      const gap = actionBar && !isDefaultLook ? parseFloat(getComputedStyle(actionBar).bottom) || 0 : 0;
      reactContainer.style.marginBottom = calculateMarginForReactContainer(actionBarHeight && actionBarHeight + gap);
    } else {
      console.error('ERROR | ActionBar | React container not found on the page');
    }
  }

  useLayoutEffect(() => {
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [isDefaultLook]);

  useEffect(() => {
    if (show && actionBarRef && actionBarRef.current) {
      updateSize();
    }
  }, [actionBarRef, isDefaultLook, show]);

  // The content column the bar is centred on, unless the layout publishes its own (see ActionBar.module.scss)
  const pageColumn = pageDOMRect
    ? ({
        '--vanguard-action-bar-page-left': `${pageDOMRect.left}px`,
        '--vanguard-action-bar-page-width': `${pageDOMRect.width}px`,
      } as React.CSSProperties)
    : undefined;

  /**
   * Get Children
   */
  const Children = ChildrenRender.bind(null, templateProps);

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      data-slot={'action-bar'}
      data-open={dataFlag(show)}
      innerRef={actionBarRef}
      testId={'ActionBar_Container'}
      className={styles.container}
      style={pageColumn}
    >
      {<Children />}
    </ComponentContainer>
  );
};
