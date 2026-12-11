import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PageSectionLoading } from './PageSectionLoading';

vi.mock('@custom-hooks/use-dynamic-import/use-dynamic-import', () => ({
  useDynamicImport: () => ({ SvgIcon: 'loading.gif', loading: false, error: null }),
}));

const image = (container: HTMLElement) =>
  container.querySelector('[data-slot="page-section-loading-image"]') as HTMLImageElement;

describe('PageSectionLoading knobs (4.0 default, rc-webapp selectable)', () => {
  it('4.0 default: text title, large image, no inline margin', () => {
    const { container } = render(<PageSectionLoading title={'Loading title'} description={'Loading description'} />);
    expect(screen.getByTestId('PageSectionLoading_Container')).toBeInTheDocument();
    expect(screen.getByText('Loading title').closest('[data-type]')?.getAttribute('data-type')).toBe('text');
    expect(image(container).getAttribute('data-size')).toBe('large');
    expect(image(container).style.marginTop).toBe('');
  });

  it('rc-webapp values: text-intro title and a 48 px image margin', () => {
    const { container } = render(
      <PageSectionLoading title={'T'} description={'D'} titleType={'text-intro'} imgMarginTop={48} />,
    );
    expect(screen.getByText('T').closest('[data-type]')?.getAttribute('data-type')).toBe('text-intro');
    expect(image(container).style.marginTop).toBe('48px');
  });
});
