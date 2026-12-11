import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { AcceptModal } from './AcceptModal/AcceptModal';
import { ConfirmModal } from './ConfirmModal/ConfirmModal';
import { DateRangeModal } from './DateRangeModal/DateRangeModal';
import { SuccessModal } from './SuccessModal/SuccessModal';

describe('StandardModals data-slot', () => {
  it.each([
    ['accept-modal', AcceptModal],
    ['confirm-modal', ConfirmModal],
    ['success-modal', SuccessModal],
  ] as const)('slots the %s container', (slot, Modal) => {
    const { container } = render(<Modal close={() => undefined} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe(slot);
  });

  it('slots the date-range-modal container', () => {
    const { container } = render(<DateRangeModal close={() => undefined} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('date-range-modal');
  });
});
