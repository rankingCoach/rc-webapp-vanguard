import type { Meta } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import quoteMarks from '../../custom-hooks/use-dynamic-import/assets/QuoteMarks.svg?raw';
import { QuoteContainer } from './QuoteContainer';
import styles from './QuoteContainer.module.scss';

const meta: Meta<typeof QuoteContainer> = { title: 'Vanguard/QuoteContainer', component: QuoteContainer };
export default meta;

export const HostlessQuotePaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <QuoteContainer>
      Customer feedback
      <span className={styles.quoteMarks} data-testid="quote-paint-probe" aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: quoteMarks }} />
    </QuoteContainer>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const quote = canvasElement.querySelector<HTMLElement>('[data-slot="quote-container"]')!;
    const mark = quote.querySelector('[data-testid="quote-paint-probe"] svg path')!;
    const read = () => getComputedStyle(mark).fill;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toContain('/ 0.5)');
    expect(paint.defaultLookDark).toContain('/ 0.5)');
    expect(paint.defaultLookDark).not.toBe(paint.defaultLookLight);
    quote.style.setProperty('--fn-fg-light', '#123456');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toBe(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toBe(hosted.designLanguageDark);
  },
};
