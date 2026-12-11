import { render } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { WaitRing } from './WaitRing';

describe('WaitRing', () => {
  it('marks its root with data-slot', () => {
    const { container } = render(<WaitRing />);
    expect(container.querySelector('[data-slot="wait-ring"]')).not.toBeNull();
  });
});
