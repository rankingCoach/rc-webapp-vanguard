import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AdsUpsell } from './AdsUpsell';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

describe('AdsUpsell component tests', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  test('should render', async () => {
    render(<AdsUpsell />);
  });

  test('classic: the ribbon, the button calls onStart', async () => {
    const onStart = vi.fn();
    render(<AdsUpsell onStart={onStart} />);
    expect(screen.getByText('Recommendation')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('PageSectionRecommended_Button'));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test('design language: the accent pill, no surface of its own inside the card', () => {
    document.body.setAttribute('data-design-language', '');
    render(<AdsUpsell />);
    expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    expect(screen.getByTestId('PageSectionRecommended').className).toMatch(/inCallerSurface/);
  });
});
