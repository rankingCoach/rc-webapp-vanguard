import { render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { ButtonBase } from './ButtonBase';

/**
 * UI SDK state attribute (arch stream gap 2, review row 6) on the shared press primitive: `data-disabled` while
 * disabled, present-or-absent, next to the kept `Mui-disabled` class. A consumer's own data-disabled still wins.
 */
describe('ButtonBase state attributes', () => {
  it('disabled: data-disabled present, with the MUI class', () => {
    const { getByRole } = render(<ButtonBase disabled>{'Save'}</ButtonBase>);
    const button = getByRole('button');
    expect(button.getAttribute('data-disabled')).toBe('');
    expect(button.classList.contains('Mui-disabled')).toBe(true);
  });

  it('enabled: no data-disabled (never "false")', () => {
    const { getByRole } = render(<ButtonBase>{'Save'}</ButtonBase>);
    expect(getByRole('button').hasAttribute('data-disabled')).toBe(false);
  });

  it('a link host carries it too', () => {
    const { container } = render(
      <ButtonBase href="/x" disabled>
        {'Go'}
      </ButtonBase>,
    );
    expect(container.querySelector('a')?.getAttribute('data-disabled')).toBe('');
  });

  it('a consumer data-disabled wins', () => {
    const { getByRole } = render(
      <ButtonBase disabled {...({ 'data-disabled': 'custom' } as Record<string, string>)}>
        {'Save'}
      </ButtonBase>,
    );
    expect(getByRole('button').getAttribute('data-disabled')).toBe('custom');
  });
});
