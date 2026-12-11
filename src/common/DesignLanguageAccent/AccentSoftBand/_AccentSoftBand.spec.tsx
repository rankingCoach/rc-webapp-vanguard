import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { AccentSoftBand } from './AccentSoftBand';

describe('AccentSoftBand', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<AccentSoftBand text="ADO corrected %entries% this week." testId="band" />);
    expect(screen.queryByTestId('band')).toBeNull();
  });

  it('reads its one line with the replacement, the sparkle hidden', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(
      <AccentSoftBand
        text="ADO corrected %entries% this week."
        replacements={{ entries: '<b>4 entries</b>' }}
        testId="band"
      />,
    );
    const band = screen.getByTestId('band');
    expect(band).toHaveTextContent('ADO corrected 4 entries this week.');
    expect(band.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
  });
});
