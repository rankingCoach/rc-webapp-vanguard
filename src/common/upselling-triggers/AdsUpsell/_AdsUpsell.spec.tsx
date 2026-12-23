import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { AdsUpsell } from './AdsUpsell';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

describe('AdsUpsell component tests', () => {
  test('should render', async () => {
    render(<AdsUpsell />);
  });

  test('the button calls onStart', async () => {
    const onStart = vi.fn();
    render(<AdsUpsell onStart={onStart} />);
    await userEvent.click(screen.getByTestId('PageSectionRecommended_Button'));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test('the accent pill, no surface of its own inside the card', () => {
    render(<AdsUpsell />);
    expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    expect(screen.getByTestId('PageSectionRecommended').className).toMatch(/inCallerSurface/);
  });
});
