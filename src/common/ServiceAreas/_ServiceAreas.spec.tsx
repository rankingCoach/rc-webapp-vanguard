import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { ServiceAreas } from './ServiceAreas';

const props = {
  testId: 'business-profile-service-areas',
  title: 'Service areas',
  editLabel: 'Edit service area',
  subtitle: 'Local service areas:',
  designLanguageSubtitle: 'Customers in these areas',
  areas: [{ id: 1, name: 'London' }, { id: 2, name: 'Bristol' }],
};

afterEach(() => document.body.removeAttribute('data-design-language'));

test('shows local area labels and delegates editing', () => {
  const onEdit = vi.fn();
  render(<ServiceAreas {...props} onEdit={onEdit} />);

  expect(screen.getByTestId('business-profile-service-areas-subtitle')).toHaveTextContent('Local service areas:');
  expect(screen.getByText('London')).toBeInTheDocument();
  expect(screen.getByText('Bristol')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button'));
  expect(onEdit).toHaveBeenCalledOnce();
});

test('renders the supplied design-language copy and a read-only nationwide area', () => {
  document.body.setAttribute('data-design-language', '');
  render(<ServiceAreas
    {...props}
    designLanguageSubtitle="Nationwide service area:"
    areas={[{ id: 'gb', name: 'United Kingdom' }]}
  />);

  expect(screen.getByTestId('business-profile-service-areas-subtitle')).toHaveTextContent('Nationwide service area:');
  expect(screen.getByText('United Kingdom')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
