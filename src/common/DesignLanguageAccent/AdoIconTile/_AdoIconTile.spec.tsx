import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { AdoIconTile } from './AdoIconTile';

describe('AdoIconTile', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<AdoIconTile testId="tile" />);
    expect(screen.queryByTestId('tile')).toBeNull();
  });

  it('is decorative without an accessible label', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<AdoIconTile testId="tile" />);
    expect(screen.getByTestId('tile')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is an image named by its label when it has one', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<AdoIconTile glyph="ado-mark" accessibleLabel="Suggestion from ADO" testId="tile" />);
    expect(screen.getByRole('img', { name: 'Suggestion from ADO' })).toBe(screen.getByTestId('tile'));
  });
});
