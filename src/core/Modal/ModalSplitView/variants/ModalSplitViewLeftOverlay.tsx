import { useWindowResize } from '@custom-hooks/use-window.resize';
import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import React from 'react';
import { a, useSpring } from 'react-spring';

import { SplitViewLeftPaneContext } from '../SplitViewPaneContext';
import type { ModalSplitViewCollapseToggle, SplitViewElement } from '../ModalSplitView';
import { SplitViewCollapseFab } from '../SplitViewCollapseFab';

interface ModalSplitViewLeftOverlayProps {
  elements: [SplitViewElement, SplitViewElement];
  autoCloseWidth: number;
  isContracted: boolean;
  collapseToggle?: ModalSplitViewCollapseToggle;
}

export const ModalSplitViewLeftOverlay = (props: ModalSplitViewLeftOverlayProps) => {
  const { elements, isContracted, autoCloseWidth, collapseToggle } = props;

  const [firstElement, secondElement] = elements;
  const width = useWindowResize();
  const defaultPanelColor = useIsDefaultVanguardLook()
    ? 'var(--n000, var(--vanguard-split-panel-fill))'
    : 'var(--n000)';

  const isMobile = autoCloseWidth > 0 && width < autoCloseWidth;
  const isOpen = autoCloseWidth < width && isContracted;
  const { width: slidingWidth, backgroundColor: slidingColor } = useSpring({
    width: isOpen ? firstElement?.contractedWidth : firstElement?.fullWidth,
    backgroundColor: firstElement?.backgroundColor,
  });

  // The divider FAB's `left` rides THIS spring (same clock as the panel's opacity fade) — never a second spring,
  // so it can't desync. On the divider when open, right screen edge when collapsed.
  const openLeft = firstElement?.contractedWidth ?? '100%';

  const secondElementSpring = useSpring({
    opacity: isContracted ? 1 : 0,
    fabLeft: isOpen ? openLeft : '100%',
  });

  return (
    <>
      <a.div
        className={classNames('SplitView-left-component')}
        style={{
          width: slidingWidth,
          backgroundColor: firstElement?.backgroundColor ? slidingColor : defaultPanelColor,
        }}
      >
        <SplitViewLeftPaneContext.Provider value>{firstElement?.component}</SplitViewLeftPaneContext.Provider>
      </a.div>

      <a.div
        className={classNames('SplitView-right-component')}
        style={{
          left: firstElement?.contractedWidth,
          width: secondElement?.fullWidth,
          opacity: secondElementSpring.opacity,
        }}
      >
        {secondElement?.component}
      </a.div>

      {collapseToggle && !isMobile && (
        <SplitViewCollapseFab collapseToggle={collapseToggle} isOpen={isOpen} animatedLeft={secondElementSpring.fabLeft} />
      )}
    </>
  );
};
