import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EditableCard } from './EditableCard';

// rc-wordpress passes className, editButtonFloatRight and padding (OnboardingSummary).
describe('EditableCard props kept for existing callers', () => {
  it('accepts the WordPress props and keeps className', () => {
    const { container } = render(
      <EditableCard
        title={'T'}
        className={'editableCard'}
        editCallback={vi.fn()}
        editButtonFloatRight={true}
        padding={true}
      >
        x
      </EditableCard>,
    );
    expect(container.querySelector('[data-slot="editable-card"]')?.classList.contains('editableCard')).toBe(true);
  });

  it('hoverable adds the hover class even without a container click', () => {
    const plain = render(
      <EditableCard title={'T'} editCallback={vi.fn()} hideEditButton={true}>
        x
      </EditableCard>,
    ).container.querySelector('[data-slot="editable-card"]');
    const forced = render(
      <EditableCard title={'T'} editCallback={vi.fn()} hideEditButton={true} hoverable={true}>
        x
      </EditableCard>,
    ).container.querySelector('[data-slot="editable-card"]');
    expect(forced?.classList.length).toBe((plain?.classList.length ?? 0) + 1);
  });
});
