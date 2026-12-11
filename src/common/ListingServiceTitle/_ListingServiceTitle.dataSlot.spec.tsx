import { render } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ListingServiceTitle } from './ListingServiceTitle';

describe('ListingServiceTitle', () => {
  it('slots its root and keeps the disconnect button', () => {
    const { container } = render(
      <ListingServiceTitle avatarIcon={'facebook' as never} title="Facebook" disconnectCallback={vi.fn()} />,
    );
    expect(container.querySelector('[data-slot="listing-service-title"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="ListingService_TitleDisconnectBtn"]')).not.toBeNull();
  });
});
