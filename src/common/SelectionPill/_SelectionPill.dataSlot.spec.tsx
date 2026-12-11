import { render } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { SelectionPill } from './SelectionPill';

describe('SelectionPill', () => {
  it('marks its root with data-slot', () => {
    const { container } = render(<SelectionPill count={2} clearLabel="Clear" onClear={vi.fn()} />);
    expect(container.querySelector('[data-slot="selection-pill"]')).not.toBeNull();
  });
});
