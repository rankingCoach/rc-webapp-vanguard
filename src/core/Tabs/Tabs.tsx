import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { useTabsIndicator } from '@vanguard/Tabs/hooks/use-tabs-indicator';
import { useTabsKeyboard } from '@vanguard/Tabs/hooks/use-tabs-keyboard';
import { useTabsScroll } from '@vanguard/Tabs/hooks/use-tabs-scroll';
import { omitProps, Tab, TabProps } from '@vanguard/Tabs/Tab/Tab';
import { TabPanel } from '@vanguard/Tabs/TabPanel/TabPanel';
import React, { useEffect, useId, useRef, useState } from 'react';
import { type ChangeDetails, detailsFromEvent, type ValueChangeHandler } from '../../primitives/core/change-details';

import { devWarn } from '../_internal/dev-build';
import styles from './Tabs.module.scss';

/** Visual configuration shared by all tabs of a `Tabs` bar. */
export type TabConfig = {
  /** Visual theme of the bar. Defaults to `'highlight'`. */
  theme?: 'highlight' | 'underline' | 'floating';
  /** Removes the 90px minimum width of each tab. */
  tabNoMinWidth?: boolean;
  /** `'small'` sets 36px. The `'tall'` minimum for highlight and underline follows the active look. */
  tabHeight?: 'tall' | 'small';
  /** `'small'` applies an 8px padding to each tab. */
  padding?: 'default' | 'small';
  /** Size of the `tabIcons` avatars: `'small'` renders xs avatars. */
  iconSize?: 'default' | 'small';
  /** `false` prevents tabs from growing to fill the bar (themes that grow by default). */
  tabGrow?: boolean;
  /** Vertically centers the bar content. */
  alignCenter?: boolean;
  /** Text transform applied to the tab labels. Defaults to `'none'`. */
  tabTextTransform?: 'none' | 'capitalize' | 'uppercase' | 'lowercase';
};

type TabsChangeDetails = ChangeDetails<'item-press' | 'trigger-focus'>;

/** Reports the selected tab's value, or its index when it has no value. */
export type TabsChangeHandler = ValueChangeHandler<any, TabsChangeDetails>;

/** Keys of {@link TabConfig}; each can also be passed as a flat prop on `Tabs`. */
const TAB_CONFIG_KEYS: (keyof TabConfig)[] = [
  'theme',
  'tabNoMinWidth',
  'tabHeight',
  'padding',
  'iconSize',
  'tabGrow',
  'alignCenter',
  'tabTextTransform',
];

/** Props consumed by `Tabs` itself (not forwarded to the bar root element). */
const TABS_OWN_KEYS = [
  ...TAB_CONFIG_KEYS,
  'tabs',
  'value',
  'onChange',
  'onLegacyChange',
  'className',
  'testId',
  'keepInactiveTabsInDom',
  'tabConfig',
  'selectionFollowsFocus',
  'onValueChange',
  'ariaLabel',
  'wrapperClassName',
  'tabListClassName',
  'aria-label',
  'aria-labelledby',
] as const;

/**
 * Props of `Tabs`. Every {@link TabConfig} key (`theme`, `tabHeight`, `padding`, ...) can be passed as a flat prop;
 * the same key in `tabConfig` takes precedence. Remaining HTML attributes (`id`, `style`, `data-*`, ...) are
 * forwarded to the tab-bar root element (the element receiving `className`).
 */
export interface TabsProps extends TabConfig, Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'children'> {
  /** Ref to the tab-bar root element (the element receiving `className`). */
  ref?: React.Ref<HTMLDivElement>;
  /** Tab definitions. The default look shows disabled tabs. Classic and the team design language hide them. */
  tabs: TabProps[];
  /**
   * Value of the selected tab, matched against each tab's `value` (or its index when the tab has no value).
   * When `undefined` the component keeps its own selection state, starting at `0`.
   */
  value?: any;
  /** Class name applied to the tab-bar root element (not the outer wrapper). */
  className?: string;
  /** Base test id: each tab label gets `data-testid="${testId}-${index}"` (index in the `tabs` array). */
  testId?: string;
  /** Keep inactive panels mounted (hidden with `display: none`) so their state is preserved. */
  keepInactiveTabsInDom?: boolean;
  /**
   * Visual configuration (theme, sizes, paddings...) shared by all tabs. Same keys as the flat props; a key set
   * here wins over the flat prop.
   */
  tabConfig?: TabConfig;
  /** When true, moving focus with the keyboard also selects the focused tab (automatic activation). */
  selectionFollowsFocus?: boolean;
  /**
   * Reports tab clicks, including clicks on the selected tab, and automatic selection on focus.
   * Cancel to keep the current uncontrolled selection.
   */
  onValueChange?: TabsChangeHandler;
  /** Accessible name of the tablist. Same as passing `aria-label`. */
  ariaLabel?: string;
  /** Class name applied to the outer element wrapping the bar and the panels. */
  wrapperClassName?: string;
  /** Class name applied to the `role="tablist"` element. */
  tabListClassName?: string;
}

/** Tab-definition props forwarded to the tab button besides `aria-*`, `data-*` and `on*` event handlers. */
const FORWARDED_TAB_KEYS = new Set(['className', 'style', 'title', 'ref', 'lang', 'dir']);
/** Handled by `Tabs` itself even though they look like forwardable handlers. */
const NON_FORWARDED_TAB_HANDLERS = new Set(['onClick', 'onFocus']);

/**
 * Picks the attributes of a tab definition that are forwarded to its `<button>`. Tab objects are often built from
 * domain data (`{ ...item, label }`), so unknown fields are dropped instead of leaking onto the DOM.
 */
const pickForwardedTabProps = (tab: TabProps): Partial<TabProps> => {
  const forwarded: Record<string, unknown> = {};
  Object.keys(tab).forEach((key) => {
    const isHandler = /^on[A-Z]/.test(key) && !NON_FORWARDED_TAB_HANDLERS.has(key);
    if (FORWARDED_TAB_KEYS.has(key) || key.startsWith('aria-') || key.startsWith('data-') || isHandler) {
      forwarded[key] = (tab as Record<string, unknown>)[key];
    }
  });
  return forwarded as Partial<TabProps>;
};

const resolveValue = (tab: TabProps, index: number) => tab.value ?? index;

type TabsControlProps = TabsProps & {
  onLegacyChange?: (nextValue: any, event: React.SyntheticEvent) => void;
};

export const TabsControl = (props: TabsControlProps) => {
  const {
    tabs,
    value,
    className,
    keepInactiveTabsInDom,
    testId,
    tabConfig,
    selectionFollowsFocus = false,
    onValueChange,
    onLegacyChange,
    ariaLabel,
    wrapperClassName,
    tabListClassName,
  } = props;
  const hasLegacyHandler = 'onChange' in props;
  useEffect(() => {
    if (hasLegacyHandler) devWarn('Vanguard Tabs.onChange was removed. Use onValueChange(value, details).');
  }, [hasLegacyHandler]);
  const rootProps: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> } = omitProps(
    props,
    TABS_OWN_KEYS,
  );

  // Flat config props, overridden key by key by `tabConfig`.
  const config: TabConfig = {};
  TAB_CONFIG_KEYS.forEach((key) => {
    const resolved = tabConfig?.[key] ?? props[key];
    if (resolved !== undefined) {
      (config as Record<string, unknown>)[key] = resolved;
    }
  });

  const baseId = useId();
  const [internalValue, setInternalValue] = useState<any>(value ?? 0);
  const currentValue = value ?? internalValue;

  const tabList = tabs ?? [];
  const showDisabledTabs = useIsDefaultVanguardLook();
  const visibleTabs = tabList
    .map((tab, index) => ({ tab, index }))
    .filter(({ tab }) => showDisabledTabs || !tab.disabled);
  const firstEnabledIndex = visibleTabs.find(({ tab }) => !tab.disabled)?.index;
  const hasSelectedEnabledTab = visibleTabs.some(
    ({ tab, index }) => !tab.disabled && resolveValue(tab, index) === currentValue,
  );

  const getTabId = (tab: TabProps, index: number) => tab.id ?? `${baseId}-tab-${index}`;
  const getPanelId = (index: number) => `${baseId}-panel-${index}`;

  const layoutKey = visibleTabs.map(({ tab, index }) => `${index}:${String(resolveValue(tab, index))}`).join('|');
  const isFloating = config.theme === 'floating';

  const {
    scrollerRef,
    listRef,
    canScrollStart,
    canScrollEnd,
    isOverflowing,
    isRtl,
    onScroll,
    scrollToStart,
    scrollToEnd,
  } = useTabsScroll({
    currentValue,
    layoutKey,
    measureKey: config.theme,
  });

  // Floating theme: one chip glides to the selected tab instead of each tab painting its own selected fill.
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const indicator = useTabsIndicator({ listRef, indicatorRef, enabled: isFloating, currentValue, layoutKey });

  const keyboardNavigation = useRef(false);
  const selectValue = (nextValue: any, event: React.SyntheticEvent, reason: TabsChangeDetails['reason']) => {
    if (onLegacyChange) {
      setInternalValue(nextValue);
      onLegacyChange(nextValue, event);
      return;
    }
    const details = detailsFromEvent(reason, event) as TabsChangeDetails;
    if (reason === 'trigger-focus' && keyboardNavigation.current) details.source = 'keyboard';
    onValueChange?.(nextValue, details);
    if (!details.canceled || value != null) setInternalValue(nextValue);
  };

  const handleKeyDown = useTabsKeyboard({ listRef });

  // selectionFollowsFocus (MUI parity): select a tab when it receives keyboard focus (arrow keys, Home/End or
  // tabbing into the bar). Focus caused by a pointer press is skipped so a click does not fire onValueChange twice.
  const pointerFocusRef = useRef(false);
  const markPointerFocus = (): void => {
    pointerFocusRef.current = true;
  };

  // Overflow buttons, placed on the inline-start / inline-end edges of the bar (left / right in LTR). The one that
  // can't scroll fades out but stays mounted, disabled, so the other one doesn't move.
  // Left / right follow the computed direction the scroll hook uses (a `dir` attribute or the CSS `direction`).
  const scrollEdgeClasses = (edge: 'start' | 'end') => {
    const isStart = edge === 'start';
    const canScroll = isStart ? canScrollStart : canScrollEnd;
    return classNames(
      isStart ? styles.scrollButtonStart : styles.scrollButtonEnd,
      canScroll ? '' : styles.scrollButtonHidden,
    );
  };
  // The edge physically on the left: the start in LTR, the end in RTL
  const isLeftEdge = (edge: 'start' | 'end') => (edge === 'start') !== isRtl;

  // Each button's shadow falls over the tabs it covers, i.e. away from its edge
  const renderScrollShadow = (edge: 'start' | 'end') => (
    <span
      className={classNames(
        styles.scrollShadow,
        scrollEdgeClasses(edge),
        isLeftEdge(edge) ? '' : styles.scrollShadowTowardsLeft,
      )}
    />
  );

  const renderScrollButton = (edge: 'start' | 'end') => {
    const isStart = edge === 'start';
    const canScroll = isStart ? canScrollStart : canScrollEnd;
    return (
      <span className={classNames(styles.scrollButton, scrollEdgeClasses(edge))}>
        <Button
          type={ButtonTypes.muted}
          // A native button submits an enclosing form by default
          htmlType="button"
          blurred
          shape="round"
          size={ButtonSizes.large}
          // The caret points to the edge. The caret SVG assets are mirror-named: caretRight points left (same swap
          // as NavigationModal)
          icon={isLeftEdge(edge) ? IconNames.caretRight : IconNames.caretLeft}
          ariaLabel={translationService.get(isStart ? 'Scroll to start' : 'Scroll to end').value}
          disabled={!canScroll}
          onClick={isStart ? scrollToStart : scrollToEnd}
          testId={testId ? `${testId}-scroll-${isStart ? 'left' : 'right'}` : undefined}
        />
      </span>
    );
  };

  const isPanelInDom = (tab: TabProps, index: number) =>
    tab.component !== undefined && (keepInactiveTabsInDom || resolveValue(tab, index) === currentValue);

  return (
    <ComponentContainer data-slot={'tabs'} data-variant={config.theme ?? 'highlight'} className={wrapperClassName}>
      <div
        {...rootProps}
        className={classNames(
          styles.tabsContainer,
          isFloating ? styles.floating : '',
          config.alignCenter ? styles.alignCenter : '',
          className ?? '',
        )}
      >
        <div data-slot={'tabs-scroller'} ref={scrollerRef} className={styles.scroller} onScroll={onScroll}>
          <div
            data-slot={'tabs-list'}
            ref={listRef}
            role="tablist"
            aria-orientation="horizontal"
            aria-label={ariaLabel ?? props['aria-label']}
            aria-labelledby={props['aria-labelledby']}
            className={classNames(styles.tabList, tabListClassName ?? '')}
            onKeyDown={(event) => {
              pointerFocusRef.current = false;
              keyboardNavigation.current = true;
              try {
                handleKeyDown(event);
              } finally {
                keyboardNavigation.current = false;
              }
            }}
            onPointerDown={markPointerFocus}
            onMouseDown={markPointerFocus}
            onPointerUp={() => {
              // Focus (if any) happens on press; clear afterwards so a press that focused nothing (e.g. the gap
              // between tabs) does not suppress the next keyboard focus.
              window.setTimeout(() => {
                pointerFocusRef.current = false;
              });
            }}
          >
            {indicator && (
              <span
                ref={indicatorRef}
                aria-hidden="true"
                className={styles.indicator}
                style={{
                  width: indicator.width,
                  height: indicator.height,
                  translate: `${indicator.left}px ${indicator.top}px`,
                }}
              />
            )}
            {visibleTabs.map(({ tab, index }) => {
              const tabValue = resolveValue(tab, index);
              const selected = tabValue === currentValue;
              const focusable = !tab.disabled && (selected || (!hasSelectedEnabledTab && index === firstEnabledIndex));
              const forwardedProps = pickForwardedTabProps(tab);

              return (
                <Tab
                  {...forwardedProps}
                  key={index}
                  id={getTabId(tab, index)}
                  aria-controls={isPanelInDom(tab, index) ? getPanelId(index) : tab['aria-controls']}
                  tabIndex={focusable ? 0 : -1}
                  disabled={tab.disabled}
                  testId={testId ? `${testId}-${index}` : tab.testId}
                  label={tab.label}
                  translateLabel={tab.translateLabel}
                  tabIcons={tab.tabIcons}
                  hasError={tab.hasError}
                  tabConfig={config}
                  selected={selected}
                  hasIndicator={indicator !== null}
                  onClick={(event: React.MouseEvent<HTMLDivElement>) => {
                    pointerFocusRef.current = false;
                    selectValue(tabValue, event, 'item-press');
                    tab.onClick?.(event);
                  }}
                  onFocus={(event: React.FocusEvent<HTMLDivElement>) => {
                    const fromPointer = pointerFocusRef.current;
                    pointerFocusRef.current = false;
                    if (selectionFollowsFocus && !selected && !fromPointer) {
                      selectValue(tabValue, event, 'trigger-focus');
                    }
                    tab.onFocus?.(event);
                  }}
                />
              );
            })}
          </div>
        </div>
        {/* After the scroller: positioned tab labels (floating theme) would otherwise paint over the start button */}
        {isOverflowing && (
          // The buttons' shadows, clipped to the bar on their own layer so the buttons (and their focus rings) aren't
          <span className={styles.scrollShadows} aria-hidden="true">
            {renderScrollShadow('start')}
            {renderScrollShadow('end')}
          </span>
        )}
        {isOverflowing && renderScrollButton('start')}
        {isOverflowing && renderScrollButton('end')}
      </div>
      {tabList.map((tab, index) =>
        tab.component === undefined ? null : (
          <TabPanel
            key={index}
            id={getPanelId(index)}
            labelledBy={tab.disabled && !showDisabledTabs ? undefined : getTabId(tab, index)}
            currentTab={currentValue}
            value={resolveValue(tab, index)}
            keepInDom={keepInactiveTabsInDom}
          >
            {tab.component}
          </TabPanel>
        ),
      )}
    </ComponentContainer>
  );
};

export const Tabs = (props: TabsProps) => <TabsControl {...props} />;
