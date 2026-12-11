import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  EditModalFullscreenOnMobileOnly,
  EditModalFullscreenOnMobileOnlyProps,
} from './EditModalFullscreenOnMobileOnly';

const baseProps = (
  overrides: Partial<EditModalFullscreenOnMobileOnlyProps> = {},
): EditModalFullscreenOnMobileOnlyProps => ({
  title: 'Edit address',
  testId: 'edit-modal',
  children: <span>Form</span>,
  savingInProgress: false,
  savable: true,
  close: vi.fn(),
  saveCallback: vi.fn(),
  cancelCallback: vi.fn(),
  ...overrides,
});

describe('EditModalFullscreenOnMobileOnly', () => {
  it('saves, then closes with isOk once the save has finished', () => {
    const props = baseProps();
    const { rerender } = render(<EditModalFullscreenOnMobileOnly {...props} savingInProgress={false} />);
    expect(screen.queryByText('Edit address')).not.toBeNull();
    expect(screen.queryByText('Form')).not.toBeNull();
    fireEvent.click(screen.getByText('Save'));
    expect(props.saveCallback).toHaveBeenCalledTimes(1);
    rerender(<EditModalFullscreenOnMobileOnly {...props} savingInProgress={true} />);
    rerender(<EditModalFullscreenOnMobileOnly {...props} savingInProgress={false} />);
    expect(props.close).toHaveBeenCalledWith({ isOk: true, data: { requestGotError: false } });
  });

  it('keeps the form open after a failed save unless closeOnError', () => {
    const props = baseProps({ requestGotError: true });
    render(<EditModalFullscreenOnMobileOnly {...props} />);
    fireEvent.click(screen.getByText('Save'));
    expect(props.close).not.toHaveBeenCalled();
  });

  it('cancels with isOk false', () => {
    const props = baseProps();
    render(<EditModalFullscreenOnMobileOnly {...props} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(props.cancelCallback).toHaveBeenCalledTimes(1);
    expect(props.close).toHaveBeenCalledWith({ isOk: false });
  });
});
