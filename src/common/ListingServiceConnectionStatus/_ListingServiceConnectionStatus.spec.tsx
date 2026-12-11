import { fireEvent, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ListingServiceConnectionPlaceholder } from './ListingServiceConnectionPlaceholder/ListingServiceConnectionPlaceholder';
import { ListingServiceConnectionStatus } from './ListingServiceConnectionStatus';

const clickDisconnect = (container: HTMLElement) =>
  fireEvent.click(
    container.querySelector(
      '[data-slot="listing-service-connection-status-details"] a, [data-slot="listing-service-connection-status-details"] button, [data-slot="listing-service-connection-status-details"] [role="link"]',
    ) as Element,
  );

describe('ListingServiceConnectionStatus', () => {
  it('calls disconnect when idle', () => {
    const onDisconnect = vi.fn();
    const { container } = render(
      <ListingServiceConnectionStatus fullName={'Jane Doe'} disconnectCallbackClick={onDisconnect} />,
    );
    clickDisconnect(container);
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });

  it('does not call disconnect while loading or disabled', () => {
    const onDisconnect = vi.fn();
    const loading = render(
      <ListingServiceConnectionStatus fullName={'Jane Doe'} isLoading={true} disconnectCallbackClick={onDisconnect} />,
    );
    clickDisconnect(loading.container);
    const disabled = render(
      <ListingServiceConnectionStatus fullName={'Jane Doe'} isDisabled={true} disconnectCallbackClick={onDisconnect} />,
    );
    clickDisconnect(disabled.container);
    expect(onDisconnect).not.toHaveBeenCalled();
  });

  it('renders the placeholder', () => {
    const { container } = render(<ListingServiceConnectionPlaceholder />);
    expect(container.querySelector('[data-slot="listing-service-connection-placeholder"]')).not.toBeNull();
  });
});
