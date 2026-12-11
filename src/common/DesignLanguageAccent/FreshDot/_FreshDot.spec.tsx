import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { FreshDot } from './FreshDot';

describe('FreshDot', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<FreshDot testId="dot" />);
    expect(screen.queryByTestId('dot')).toBeNull();
  });

  it('is read as New', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<FreshDot testId="dot" />);
    expect(screen.getByRole('img', { name: 'New' })).toBe(screen.getByTestId('dot'));
  });

  it('takes another name when the screen needs one', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<FreshDot accessibleLabel="Not opened yet" />);
    expect(screen.getByRole('img', { name: 'Not opened yet' })).toBeInTheDocument();
  });
});
