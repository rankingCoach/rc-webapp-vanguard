import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import { expect, it, vi } from 'vitest';

import { TreeItem } from './TreeItem';
import { TreeView, type TreeViewProps } from './TreeView';

const Tree = (props: TreeViewProps) => (
  <TreeView {...props}>
    <TreeItem nodeId="parent" label="Parent">
      <TreeItem nodeId="child" label="Child" />
    </TreeItem>
  </TreeView>
);

it('reports native pointer selection and expansion, and honors each cancellation', () => {
  const onValueChange = vi.fn<NonNullable<TreeViewProps['onValueChange']>>((_, details) => details.cancel());
  const onExpandedChange = vi.fn<NonNullable<TreeViewProps['onExpandedChange']>>((_, details) => details.cancel());
  render(<Tree onValueChange={onValueChange} onExpandedChange={onExpandedChange} />);
  const parent = screen.getByRole('treeitem');
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });

  fireEvent(screen.getByText('Parent'), event);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'parent',
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event, canceled: true }),
  );
  expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(
    ['parent'],
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event, canceled: true }),
  );
  expect(parent).toHaveAttribute('aria-selected', 'false');
  expect(parent).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText('Child')).not.toBeInTheDocument();
});

it('reports native keyboard selection and arrow expansion and updates uncontrolled state', () => {
  const onValueChange = vi.fn();
  const onExpandedChange = vi.fn();
  render(<Tree value={undefined} onValueChange={onValueChange} onExpandedChange={onExpandedChange} />);
  const parent = screen.getByRole('treeitem');
  const select = new KeyboardEvent('keydown', { key: ' ', bubbles: true });
  const expand = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true });

  fireEvent(parent, select);
  fireEvent(parent, expand);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'parent',
    expect.objectContaining({ reason: 'item-press', source: 'keyboard', event: select }),
  );
  expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(
    ['parent'],
    expect.objectContaining({ reason: 'list-navigation', source: 'keyboard', event: expand }),
  );
  expect(parent).toHaveAttribute('aria-selected', 'true');
  expect(parent).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Child')).toBeInTheDocument();
});
