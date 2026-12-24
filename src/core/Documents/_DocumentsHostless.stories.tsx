import { userEvent } from '@test-utils/storybook-browser-events';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { DocumentDisplay } from './DocumentDisplay/DocumentDisplay';
import { DocumentUpload } from './DocumentUpload/DocumentUpload';

const meta = { title: 'Vanguard/Documents/Hostless', component: DocumentDisplay } satisfies Meta<
  typeof DocumentDisplay
>;
export default meta;
type Story = StoryObj<typeof meta>;

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const noop = () => undefined;

/**
 * The file name and the upload placeholder keep 4.x's inline `var(--n500)` / `var(--p500)` (frozen MUI reference);
 * without a host theme the default look resolves them to the muted / accent roles, and a host value still wins.
 */
export const InlineInks: Story = {
  args: { fileSrc: PIXEL, fileName: 'invoice.png', fileMimeType: 'image/png', showDownload: false },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: (args) => (
    <>
      <div data-testid="hostless">
        <DocumentDisplay {...args} testId="display" />
        <DocumentUpload onDocumentSelected={noop} onDocumentRemoved={noop} testId="upload" />
      </div>
      <div data-testid="hosted" style={{ '--n500': 'rgb(1, 2, 3)', '--p500': 'rgb(4, 5, 6)' } as React.CSSProperties}>
        <DocumentDisplay {...args} testId="display-hosted" />
        <DocumentUpload onDocumentSelected={noop} onDocumentRemoved={noop} testId="upload-hosted" />
      </div>
      <div data-testid="roles" style={{ color: 'var(--vgk-role-fg-muted)', backgroundColor: 'var(--vgk-role-accent)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const ink = (selector: string) => getComputedStyle(canvasElement.querySelector(selector)!).color;
    const fileName = (root: string) =>
      `[data-testid="${root}"] [data-slot="document-display"] .MuiCollapse-root .rc-text.text-caption`;
    const placeholder = (root: string) => `[data-testid="${root}"] [data-testid="UploadDocumentPlaceholder"] .rc-text`;
    const styles = readPresetStyles(() => {
      const roles = getComputedStyle(canvasElement.querySelector('[data-testid="roles"]')!);
      return {
        fileName: ink(fileName('hostless')) === roles.color,
        placeholder: ink(placeholder('hostless')) === roles.backgroundColor,
        hostFileName: ink(fileName('hosted')),
        hostPlaceholder: ink(placeholder('hosted')),
      };
    });
    const wanted = { fileName: true, placeholder: true, hostFileName: 'rgb(1, 2, 3)', hostPlaceholder: 'rgb(4, 5, 6)' };
    expect.soft(styles.defaultLookLight).toEqual(wanted);
    expect(styles.defaultLookDark).toEqual(wanted);
  },
};

const formSubmit = fn();

export const KeyboardUpload: StoryObj<typeof DocumentUpload> = {
  args: { documentName: 'Invoice', onDocumentSelected: noop, onDocumentRemoved: noop },
  beforeEach: () => {
    formSubmit.mockClear();
    return withoutStorybookTheme();
  },
  render: (args) => (
    <form onSubmit={(event) => {
      event.preventDefault();
      formSubmit();
    }}>
      <button type="button">Before upload</button>
      <DocumentUpload {...args} />
    </form>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!;
    const open = fn((event: Event) => event.preventDefault());
    input.addEventListener('click', open);
    try {
      const upload = canvas.getByTestId('UploadDocumentPlaceholder');
      canvas.getByRole('button', { name: 'Before upload' }).focus();
      await userEvent.tab();
      expectFocusOutlineInEveryLook(upload);
      expect(canvas.getByRole('button', { name: 'Upload Invoice' })).toBe(upload);
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
      await userEvent.keyboard(' ');
      await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
      expect(formSubmit).not.toHaveBeenCalled();
    } finally {
      input.removeEventListener('click', open);
    }
  },
};
