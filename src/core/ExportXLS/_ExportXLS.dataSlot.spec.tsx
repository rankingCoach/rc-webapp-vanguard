import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { ExportXLS } from './ExportXLS';

describe('ExportXLS data-slot contract', () => {
  it('slots the root around the export button', () => {
    const { container } = render(<ExportXLS rows={[]} fileName={'scores'} />);
    const root = container.querySelector('[data-slot="export-xls"]');
    expect(container.firstElementChild).toBe(root);
    expect(root?.querySelector('button')).not.toBeNull();
  });
});
