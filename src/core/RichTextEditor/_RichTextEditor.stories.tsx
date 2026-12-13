import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import { expect, fireEvent, fn, mocked, userEvent, waitFor, within } from 'storybook/test';
import { RichTextEditor } from './RichTextEditor';
import styles from './RichTextEditor.module.scss';
import toolbarStyles from './RteToolbar/RteToolbar.module.scss';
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
      defaultLookLight: 'oklch(0.205 0 0)', defaultLookDark: 'oklch(0.922 0 0)',
    });
  },
};

export const HostlessEditorPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <RichTextEditor defaultValue={[
      '<h2>Project notes</h2>',
      '<p><a href="https://example.test/reference">Reference link</a></p>',
      '<blockquote>Quoted text</blockquote>',
      '<table><tbody><tr><th>Table label</th></tr></tbody></table>',
    ].join('')} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = await canvas.findByRole('heading', { name: 'Project notes' });
    const link = canvas.getByRole('link', { name: 'Reference link' });
    const cell = canvas.getByRole('columnheader', { name: 'Table label' });
    const quote = canvas.getByText('Quoted text').closest('blockquote')!;
    const scroller = heading.closest<HTMLElement>(`.${styles.scroller}`)!;
    const toolbarButton = canvas.getByText('B', { exact: true }).closest<HTMLElement>(`.${toolbarStyles.button}`)!;
    scroller.style.transition = 'none';
    toolbarButton.style.transition = 'none';
    const read = () => [
      getComputedStyle(scroller).backgroundColor, getComputedStyle(scroller).borderTopColor,
      getComputedStyle(heading).color, getComputedStyle(link).color,
      getComputedStyle(quote).borderLeftColor, getComputedStyle(cell).backgroundColor, getComputedStyle(cell).borderTopColor,
      getComputedStyle(toolbarButton).color,
    ];
    const observed = readPresetStyles(read);
    expect(observed.defaultLookLight).toEqual([
      'oklch(1 0 0)', 'oklch(0.922 0 0)', 'oklch(0.145 0 0)', 'oklch(0.205 0 0)',
      'oklch(0.922 0 0)', 'oklch(0.97 0 0)', 'oklch(0.922 0 0)', 'oklch(0.556 0 0)',
    ]);
    expect(observed.defaultLookDark).toEqual([
      'oklch(0.205 0 0)', 'oklch(1 0 0 / 0.1)', 'oklch(0.985 0 0)', 'oklch(0.922 0 0)',
      'oklch(1 0 0 / 0.1)', 'oklch(0.269 0 0)', 'oklch(1 0 0 / 0.1)', 'oklch(0.708 0 0)',
    ]);
    const wrapper = canvas.getByTestId('RichTextEditor');
    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--fn-brd-gl': '#234567', '--heading-color': '#345678',
      '--fn-fg-cta': '#456789', '--fn-bg-var': '#56789a', '--fn-fg-light': '#6789ab',
    })) wrapper.style.setProperty(name, value);
    const hosted = [
      'rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)', 'rgb(69, 103, 137)',
      'rgb(35, 69, 103)', 'rgb(86, 120, 154)', 'rgb(35, 69, 103)', 'rgb(103, 137, 171)',
    ];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: hosted, designLanguageDark: hosted, defaultLookLight: hosted, defaultLookDark: hosted,
    });
  },
};
