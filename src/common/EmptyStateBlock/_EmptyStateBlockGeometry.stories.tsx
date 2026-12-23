import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { CloudOff } from 'lucide-react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EmptyStateBlock } from './EmptyStateBlock';

export default { title: 'Vanguard/EmptyStateBlock/Layout' };

const onRetry = fn();

function showDefaultLook() {
  const body = document.body;
  const previousLook = body.getAttribute('data-design-language');
  body.setAttribute('data-design-language', 'default');
  const restoreTheme = withoutStorybookTheme();
  return () => {
    restoreTheme();
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
  };
}

export const StandardAndNarrow = {
  beforeEach: showDefaultLook,
  render: () => (
    <>
      <div style={{ width: 320 }}>
        <EmptyStateBlock
          testId="standard-empty"
          icon={CloudOff}
          title="No documents"
          text="Documents will appear here."
          actions={<button type="button" onClick={onRetry}>Try again</button>}
        />
      </div>
      <div style={{ width: 180 }}>
        <EmptyStateBlock
          testId="narrow-empty"
          tone="danger"
          icon={CloudOff}
          title={<span>Unable to load documents</span>}
          text={<span>Try again in a moment.</span>}
        />
      </div>
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const root = canvas.getByTestId('standard-empty');
    const disc = canvas.getByTestId('standard-empty-icon');
    const title = canvas.getByText('No documents').closest('[data-slot="text"]')!;
    const description = canvas.getByText('Documents will appear here.').closest('[data-slot="text"]')!;
    const narrow = canvas.getByTestId('narrow-empty');
    const read = () => {
      const { paddingInlineStart, paddingTop, rowGap } = getComputedStyle(root);
      const { width, height, borderRadius } = getComputedStyle(disc);
      const { fontSize, fontWeight, lineHeight } = getComputedStyle(title);
      const descriptionStyle = getComputedStyle(description);
      const narrowBounds = narrow.getBoundingClientRect();
      return {
        inset: [paddingInlineStart, paddingTop],
        gap: rowGap,
        disc: [width, height, borderRadius],
        title: [fontSize, lineHeight, fontWeight],
        description: [descriptionStyle.fontSize, descriptionStyle.lineHeight],
        headerGap: description.getBoundingClientRect().top - title.getBoundingClientRect().bottom,
        narrowFits: Array.from(narrow.children).every((child) => {
          const box = child.getBoundingClientRect();
          return box.left >= narrowBounds.left && box.right <= narrowBounds.right;
        }),
      };
    };
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    for (const result of [defaultLookLight, defaultLookDark]) {
      expect(result).toEqual({
        inset: ['48px', '48px'],
        gap: '16px',
        disc: ['40px', '40px', '10px'],
        title: ['18px', '28px', '500'],
        description: ['14px', '22.75px'],
        headerGap: 8,
        narrowFits: true,
      });
    }
    const retry = canvas.getByRole('button', { name: 'Try again' });
    retry.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledOnce();
  },
};

// Without the attribute, with the host theme.
export const Classic = {
  render: StandardAndNarrow.render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    await expectClassicPaint(canvas.getByTestId('standard-empty'), 'with an action');
    await expectClassicPaint(canvas.getByTestId('narrow-empty'), 'danger');
  },
};

export const RestoreLegacyLayout = {
  beforeEach: showDefaultLook,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', behaviour: { 'emptyStateBlock.layout': 'legacy' } }}>
      <StandardAndNarrow.render />
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const root = canvas.getByTestId('standard-empty');
    const disc = canvas.getByTestId('standard-empty-icon');
    const title = canvas.getByText('No documents').closest('[data-slot="text"]')!;
    const description = canvas.getByText('Documents will appear here.').closest('[data-slot="text"]')!;
    const { defaultLookLight, defaultLookDark } = readPresetStyles(() => {
      const { paddingInlineStart, paddingTop, rowGap } = getComputedStyle(root);
      const { width, height, borderRadius } = getComputedStyle(disc);
      const { lineHeight, fontWeight } = getComputedStyle(title);
      return {
        inset: [paddingInlineStart, paddingTop],
        gap: rowGap,
        disc: [width, height, borderRadius],
        title: [lineHeight, fontWeight],
        descriptionLineHeight: getComputedStyle(description).lineHeight,
      };
    });
    for (const result of [defaultLookLight, defaultLookDark]) {
      expect(result).toEqual({
        inset: ['24px', '32px'],
        gap: '12px',
        disc: ['64px', '64px', '50%'],
        title: ['24px', '700'],
        descriptionLineHeight: '21px',
      });
    }
  },
};
