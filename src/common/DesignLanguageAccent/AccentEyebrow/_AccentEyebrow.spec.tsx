import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { AccentEyebrow } from './AccentEyebrow';

describe('AccentEyebrow', () => {
  it('says ADO suggests, the sparkle hidden from screen readers', () => {
    render(<AccentEyebrow withSparkle testId="eyebrow" />);
    const eyebrow = screen.getByTestId('eyebrow');
    expect(eyebrow).toHaveTextContent('ADO suggests');
    expect(eyebrow.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
  });
});
