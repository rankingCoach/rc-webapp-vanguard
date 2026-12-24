import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { AdoIconTile } from './AdoIconTile';

describe('AdoIconTile', () => {
  it('is decorative without an accessible label', () => {
    render(<AdoIconTile testId="tile" />);
    expect(screen.getByTestId('tile')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is an image named by its label when it has one', () => {
    render(<AdoIconTile glyph="ado-mark" accessibleLabel="Suggestion from ADO" testId="tile" />);
    expect(screen.getByRole('img', { name: 'Suggestion from ADO' })).toBe(screen.getByTestId('tile'));
  });
});
