import { render } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { DrawerLayout } from './DrawerLayout';

describe('DrawerLayout', () => {
  it('marks its root with data-slot', () => {
    const { container } = render(<DrawerLayout title="Filters">Body</DrawerLayout>);
    expect(container.querySelector('[data-slot="drawer-layout"]')).not.toBeNull();
  });
});
