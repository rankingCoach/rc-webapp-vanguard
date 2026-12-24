import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { AccentSoftBand } from './AccentSoftBand';

describe('AccentSoftBand', () => {
  it('reads its one line with the replacement, the sparkle hidden', () => {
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
