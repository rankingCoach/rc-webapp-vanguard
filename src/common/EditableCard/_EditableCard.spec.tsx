import { EditableCard } from '@common/EditableCard/EditableCard';
import { render } from '@test-utils/test-utils';
import { fireEvent, getByTestId, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test } from 'vitest';

describe('Editable card tests', () => {
  test('should render title', async () => {
    const title = 'Test Title';
    render(
      <EditableCard title={title} editCallback={() => {}}>
        Child
      </EditableCard>,
    );

    const titleEl = await screen.findByTestId('title');
    expect(titleEl.innerHTML).toBe(title);
  });

  test('should render children', async () => {
    const title = 'Test Title';
    render(
      <EditableCard title={title} editCallback={() => {}}>
        Child
      </EditableCard>,
    );

    const titleEl = await screen.findByText('Child');
    expect(titleEl.innerHTML).toBe('Child');
  });

  test('that callback works', async () => {
    const title = 'Test Title';
    let toBeChanged: string | null = null;
    const user = userEvent.setup();

    const { container } = render(
      <EditableCard
        title={title}
        editCallback={() => {
          toBeChanged = 'changed';
        }}
      >
        Child
      </EditableCard>,
    );
    const cta = await getByTestId(container, 'cta');

    await user.click(cta);

    expect(toBeChanged).toEqual('changed');
  });
});
