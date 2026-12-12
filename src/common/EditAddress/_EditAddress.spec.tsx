import { deviceService } from '@services/device.service';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { EditAddress } from './EditAddress';

beforeEach(() => { vi.spyOn(deviceService, 'isMobile').mockReturnValue(false); });
afterEach(() => { vi.restoreAllMocks(); });

const base = {
  title: 'Edit business type',
  mapTitle: 'Move the marker to pin your exact location',
  savingInProgress: false,
  savable: true,
  onSave: vi.fn(),
  onCancel: vi.fn(),
  onClose: vi.fn(),
  testId: 'edit-business-address',
};

test('uses the form panel width and forwards save once', () => {
  render(<EditAddress {...base}><p>Address form</p></EditAddress>);
  expect(screen.getByText('Edit business type')).toBeInTheDocument();
  expect(screen.getByText('Address form')).toBeInTheDocument();
  expect(screen.getByTestId(base.testId).querySelector('.modal-content')).toHaveStyle({ width: '617px' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(base.onSave).toHaveBeenCalledOnce();
});

test('shows the map heading, map width and translated confirmation action', () => {
  render(
    <EditAddress {...base} mode="map" saveLabel="Confirm business address" savable={false}>
      <p>Map preview</p>
    </EditAddress>,
  );
  expect(screen.getByText(base.mapTitle)).toBeInTheDocument();
  expect(screen.getByText('Map preview')).toBeInTheDocument();
  expect(screen.getByTestId(base.testId).querySelector('.modal-content')).toHaveStyle({ width: '864px' });
  expect(screen.getByRole('button', { name: 'Confirm business address' })).toBeDisabled();
});
