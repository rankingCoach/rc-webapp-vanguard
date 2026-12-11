import { render } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { TabCount } from './TabCount';

describe('TabCount', () => {
  it('marks its root with data-slot', () => {
    const { container } = render(<TabCount count={3} />);
    expect(container.querySelector('[data-slot="tab-count"]')).not.toBeNull();
  });
});
