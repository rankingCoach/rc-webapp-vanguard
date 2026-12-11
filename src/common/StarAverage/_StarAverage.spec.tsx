import { cleanup, render, screen } from '@testing-library/react';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StarAverage } from './StarAverage';

vi.mock('@vanguard/StarRating/StarRating', () => ({
  StarRating: ({ value }: { value: number }) => <span data-testid="star-rating" data-value={value} />,
}));

afterEach(cleanup);

/** The star average in the given environment locale (rc-webapp feeds `Location.locale`, '_' form included). */
const renderInLocale = (ui: React.ReactElement, locale: string) =>
  render(<VanguardEnvironmentProvider value={{ locale }}>{ui}</VanguardEnvironmentProvider>);

const value = () => screen.getByTestId('star-average-value');

describe('StarAverage', () => {
  it("writes the average with one decimal in the location's locale", () => {
    renderInLocale(<StarAverage value={4.84} starSize={20} starColor="--a2900" />, 'de_DE');
    expect(value().textContent).toBe('4,8');
    expect(screen.getByTestId('star-rating').getAttribute('data-value')).toBe('4.84');
  });

  it('keeps the decimal of a whole average', () => {
    renderInLocale(<StarAverage value={4} starSize={20} starColor="--a2900" />, 'ro_RO');
    expect(value().textContent).toBe('4,0');
  });

  it("writes an English location's average with a point", () => {
    renderInLocale(<StarAverage value={4.84} starSize={20} starColor="--a2900" />, 'en_US');
    expect(value().textContent).toBe('4.8');
  });

  it("caps the average at five stars, as Vanguard's Rating did", () => {
    renderInLocale(<StarAverage value={5.6} starSize={20} starColor="--a2900" />, 'de_DE');
    expect(value().textContent).toBe('5,0');
  });

  it('shows zero, blurred, for a blurred average', () => {
    renderInLocale(<StarAverage value={4.84} starSize={20} starColor="--a2900" isBlurred />, 'de_DE');
    expect(value().textContent).toBe('0,0');
    expect(value().className).toContain('text-isBlurred');
  });

  it('writes German without a locale (no environment provider)', () => {
    render(<StarAverage value={4.84} starSize={12} starColor="--a2900" testId="competitor-rating" />);
    expect(screen.getByTestId('competitor-rating-value').textContent).toBe('4,8');
  });
});
