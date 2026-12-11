import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { DocumentDisplay } from './DocumentDisplay/DocumentDisplay';
import { DocumentUpload } from './DocumentUpload/DocumentUpload';

describe('Documents data-slot contract', () => {
  it('slots the DocumentDisplay root', () => {
    const { container } = render(<DocumentDisplay fileName={'a.png'} fileSrc={'a.png'} fileMimeType={'image/png'} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('document-display');
  });

  it('slots the DocumentUpload root', () => {
    const { container } = render(
      <DocumentUpload onDocumentSelected={() => undefined} onDocumentRemoved={() => undefined} />,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('document-upload');
  });
});
