import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import { expect, fireEvent, fn, mocked, userEvent, waitFor, within } from 'storybook/test';
import { RichTextEditor } from './RichTextEditor';
import { LexicalTheme } from './LexicalTheme/LexicalTheme';
import { richTextEditorStore } from './stories/bootstrap/richtexteditor.test.slice';
import { Story } from './stories/_RichTextEditor.default';
import { RichTextEditorStory as _RichTextEditorStory } from './stories/RichTextEditorStory.story';
import { RichTextEditorWithXSSAttackStory as _RichTextEditorWithXSSAttackStory } from './stories/RichTextEditorWithXSSAttackStory.story';

export const RichTextEditorStory: Story = { ..._RichTextEditorStory };
export const RichTextEditorWithXSSAttackStory: Story = { ..._RichTextEditorWithXSSAttackStory };

export const ValueChange: Story = {
  args: { defaultValue: '<p>Editable text</p>', onValueChange: fn() },
  render: (args) => {
    const [value, setValue] = useState<string>();
    return (
      <>
        <button type="button" onClick={() => setValue('<p>Replacement from the host</p>')}>
          Replace value
        </button>
        <RichTextEditor {...args} value={value} />
      </>
    );
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const editable = await canvas.findByText('Editable text');
    const editor = editable.closest<HTMLElement>('[contenteditable="true"]')!;
    editor.focus();
    const selection = editor.ownerDocument.getSelection()!;
    selection.selectAllChildren(editable);
    selection.collapseToEnd();

    const enter = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true });
    fireEvent(editor, enter);
    await waitFor(() => {
      expect(args.onValueChange).toHaveBeenLastCalledWith(
        expect.stringContaining('</p><p'),
        expect.objectContaining({ plainText: 'Editable text', reason: 'input-change', source: 'keyboard', event: enter }),
      );
    });

    selection.selectAllChildren(editable);
    const bold = await canvas.findByText('B', { exact: true });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    fireEvent(bold, click);
    await waitFor(() => {
      expect(args.onValueChange).toHaveBeenLastCalledWith(
        expect.stringMatching(/<strong\b[^>]*>Editable text<\/strong>/),
        expect.objectContaining({ plainText: 'Editable text', reason: 'input-change', source: 'mouse', event: click }),
      );
    });

    await userEvent.click(canvas.getByRole('button', { name: 'Replace value' }));
    await waitFor(() => {
      expect(args.onValueChange).toHaveBeenLastCalledWith(
        expect.stringContaining('Replacement from the host'),
        expect.objectContaining({
          plainText: 'Replacement from the host',
          reason: 'imperative',
          source: 'programmatic',
        }),
      );
    });
    const details = mocked(args.onValueChange!).mock.lastCall?.[1];
    await expect(details).not.toHaveProperty('cancel');
    await expect(details?.event).toBeUndefined();
  },
};

export default {
  ...SbDecorator({
    title: 'Vanguard/RichTextEditor',
    component: RichTextEditor,
    opts: {
      customStore: richTextEditorStore,
    },
  }),
};

// Lexical adds the selection class to the table while its table selection is active.
export const PresetTableSelection: Story = {
  args: { defaultValue: '<table><tbody><tr><td>Selected cell</td></tr></tbody></table>' },
  render: (args) => (
    <div style={{ '--p500': '#123456' } as CSSProperties}><RichTextEditor {...args} /></div>
  ),
  play: async ({ canvasElement }) => {
    const table = await within(canvasElement).findByRole('table');
    table.classList.add(LexicalTheme.tableSelected);
    expect(readPresetStyles(() => getComputedStyle(table).outlineColor)).toEqual({
      designLanguageLight: 'rgb(18, 52, 86)', designLanguageDark: 'rgb(18, 52, 86)',
      shadcnLight: 'oklch(0.205 0 0)', shadcnDark: 'oklch(0.922 0 0)',
    });
  },
};
