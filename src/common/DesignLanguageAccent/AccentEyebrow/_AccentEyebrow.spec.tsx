import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { AccentEyebrow } from './AccentEyebrow';

describe('AccentEyebrow', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<AccentEyebrow testId="eyebrow" />);
    expect(screen.queryByTestId('eyebrow')).toBeNull();
  });

  it('says ADO suggests, the sparkle hidden from screen readers', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<AccentEyebrow withSparkle testId="eyebrow" />);
    const eyebrow = screen.getByTestId('eyebrow');
    expect(eyebrow).toHaveTextContent('ADO suggests');
    expect(eyebrow.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
  });
});
