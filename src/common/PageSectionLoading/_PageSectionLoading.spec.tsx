import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PageSectionLoading } from './PageSectionLoading';

vi.mock('@custom-hooks/use-dynamic-import/use-dynamic-import', () => ({
  useDynamicImport: () => ({ SvgIcon: 'loading.gif', loading: false, error: null }),
}));

describe('PageSectionLoading defaults (rc-webapp parity)', () => {
  it('renders the title as text-intro bold and the large image by default', () => {
    const { container } = render(<PageSectionLoading title={'Loading title'} description={'Loading description'} />);
    expect(screen.getByTestId('PageSectionLoading_Container')).toBeInTheDocument();
    const title = screen.getByText('Loading title');
    expect(title.closest('[data-type]')?.getAttribute('data-type')).toBe('text-intro');
    expect(container.querySelector('[data-slot="page-section-loading-image"]')?.getAttribute('data-size')).toBe(
      'large',
    );
  });

  it('keeps an explicit titleType', () => {
    render(<PageSectionLoading title={'T'} description={'D'} titleType={'text'} />);
    expect(screen.getByText('T').closest('[data-type]')?.getAttribute('data-type')).toBe('text');
  });
});
