import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { ActionCard } from '@vanguard/ActionCard/ActionCard';
import { BigAssEditModal } from '@vanguard/CustomModals/BigAssEditModal/BigAssEditModal';
import { EditModal } from '@vanguard/CustomModals/EditModal/EditModal';
import { Drawer } from '@vanguard/Drawer/Drawer';
import { ListItem } from '@vanguard/ListItem/ListItem';
import { TreeItem } from '@vanguard/TreeView/TreeItem';
import { TreeView } from '@vanguard/TreeView/TreeView';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { List } from './List';

export default { title: 'Vanguard/List/Plain Content Typography', beforeEach: withoutStorybookTheme };

const setup = {
  savingInProgress: false,
  savable: true,
  close: () => {},
  saveCallback: () => {},
  cancelCallback: () => {},
};

export const PlainContent = {
  render: () => (
    <>
      <List type="none" listElements={[{ content: 'List copy' }]} title={<span>List title slot</span>} />
      <ListItem index={0}>ListItem copy</ListItem>
      <TreeView>
        <TreeItem nodeId="one" label="Tree label" />
      </TreeView>
      <EditModal {...setup} title="Edit">
        <p>Edit body</p>
      </EditModal>
      <BigAssEditModal {...setup} title="Large edit" description="Description">
        <p>Large edit body</p>
      </BigAssEditModal>
      <Drawer open variant="permanent">
        <p>Drawer body</p>
      </Drawer>
      <ActionCard>
        <p>Card body</p>
      </ActionCard>
      <div style={{ '--text-typeface': 'Georgia, serif' } as CSSProperties}>
        <ActionCard>
          <p>Hosted card body</p>
        </ActionCard>
      </div>
      <p data-testid="sans-reference" style={{ fontFamily: 'var(--vgk-role-font-sans)' }}>
        Preset font reference
      </p>
    </>
  ),
  play: async () => {
    const view = within(document.body);
    const names = [
      'List copy',
      'List title slot',
      'ListItem copy',
      'Tree label',
      'Edit body',
      'Large edit body',
      'Drawer body',
      'Card body',
    ];
    const nodes = await Promise.all(names.map((name) => view.findByText(name)));
    const font = (element: HTMLElement) => getComputedStyle(element).fontFamily;
    const reference = view.getByTestId('sans-reference');
    const hosted = view.getByText('Hosted card body');
    const measured = readPresetStyles(() => ({
      fonts: nodes.map(font),
      expected: font(reference),
      hosted: font(hosted),
    }));

    for (const [mode, state] of Object.entries({ light: measured.defaultLookLight, dark: measured.defaultLookDark })) {
      expect
        .soft(Object.fromEntries(names.map((name, index) => [name, state.fonts[index]])), mode)
        .toEqual(Object.fromEntries(names.map((name) => [name, state.expected])));
      expect.soft(state.hosted).toBe('Georgia, serif');
    }
  },
};
