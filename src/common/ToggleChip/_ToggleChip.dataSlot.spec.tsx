import { render } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ToggleChip } from './ToggleChip';

describe('ToggleChip', () => {
  it('marks its root with data-slot', () => {
    const { container } = render(
      <ToggleChip pressed={false} onToggle={vi.fn()}>
        Unanswered
      </ToggleChip>,
    );
    expect(container.querySelector('[data-slot="toggle-chip"]')).not.toBeNull();
  });
});
