import '@testing-library/jest-dom/vitest';
import { appScreen, fireEvent, render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { StatisticsBoardItem } from './StatisticsBoardItem';

describe('StatisticsBoardItem component tests', () => {
  test('should render', async () => {
    const TestId = 'StatisticsBoardItem_testID';
    render(
      <StatisticsBoardItem
        total={15}
        title={'Events'}
        description={'Create events for your customers'}
        disabled={false}
        iconName={IconNames.calendar}
        linkText={'See events'}
        testId={TestId}
      />,
    );
    screen.getByTestId(TestId);
  });

  test('should have disabled class if disabled prop is true', async () => {
    const TestId = 'StatisticsBoardItemDisabled_testID';

    render(
      <StatisticsBoardItem
        total={15}
        title={'Events'}
        description={'Create events for your customers'}
        disabled={true}
        iconName={IconNames.calendar}
        linkText={'See events'}
        testId={TestId}
      />,
    );

    const boxItem = await appScreen.findByTestId('StatisticsBoardItemDisabled_testID');
    expect(boxItem.className).toMatch(/_disabled_/);
  });

  test('one link click calls onLinkNavigate once', async () => {
    const onLinkNavigate = vi.fn();
    render(
      <StatisticsBoardItem
        testId="nav"
        title="Events"
        description="d"
        linkText="See events"
        onLinkNavigate={onLinkNavigate}
      />,
    );
    await userEvent.click(await appScreen.findByTestId('nav_Link'));
    expect(onLinkNavigate).toHaveBeenCalledTimes(1);
  });

  test('showSubtitle=false hides the description; iconRotate rotates the icon', async () => {
    render(
      <StatisticsBoardItem
        testId="s"
        title="Reviews"
        description="hidden text"
        showSubtitle={false}
        iconRotate={180}
      />,
    );
    expect(screen.queryByText('hidden text')).toBeNull();
    expect((await appScreen.findByTestId('s')).querySelector('span[style*="rotate(180deg)"]')).not.toBeNull();
  });

  test('linkHref reaches the anchor as a real href', async () => {
    render(
      <StatisticsBoardItem testId="href" title="Events" description="d" linkText="See events" linkHref="/events" />,
    );
    expect((await appScreen.findByText('See events')).closest('a')).toHaveAttribute('href', '/events');
  });

  test('linkHref and onLinkNavigate: the anchor keeps its href, a plain click calls back once and prevents the default', async () => {
    const onLinkNavigate = vi.fn();
    render(
      <StatisticsBoardItem
        testId="both"
        title="Events"
        description="d"
        linkText="See events"
        linkHref="/events"
        onLinkNavigate={onLinkNavigate}
      />,
    );
    const anchor = (await appScreen.findByText('See events')).closest('a') as HTMLAnchorElement;
    expect(anchor).toHaveAttribute('href', '/events');
    const notPrevented = fireEvent.click(anchor);
    expect(notPrevented).toBe(false);
    expect(onLinkNavigate).toHaveBeenCalledTimes(1);
  });

  test('a modified click (new tab) keeps the native navigation and skips the callback', async () => {
    const onLinkNavigate = vi.fn();
    render(
      <StatisticsBoardItem
        testId="tab"
        title="Events"
        description="d"
        linkText="See events"
        linkHref="/events"
        onLinkNavigate={onLinkNavigate}
      />,
    );
    const anchor = (await appScreen.findByText('See events')).closest('a') as HTMLAnchorElement;
    expect(fireEvent.click(anchor, { ctrlKey: true })).toBe(true);
    expect(onLinkNavigate).not.toHaveBeenCalled();
  });

  test('a link without its own target still runs the card action (cardOnClick), once', async () => {
    const cardOnClick = vi.fn();
    render(
      <StatisticsBoardItem testId="card" title="Reviews" description="d" linkText="Reply" cardOnClick={cardOnClick} />,
    );
    await userEvent.click(await appScreen.findByText('Reply'));
    expect(cardOnClick).toHaveBeenCalledTimes(1);
  });
});
