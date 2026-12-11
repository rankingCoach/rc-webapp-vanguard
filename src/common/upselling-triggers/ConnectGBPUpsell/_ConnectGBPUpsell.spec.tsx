import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ConnectGBPUpsell } from './ConnectGBPUpsell';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

describe('ConnectGBPUpsell component tests', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  test('should render', async () => {
    render(<ConnectGBPUpsell />);
  });

  test('the button and the create link call onConnect', async () => {
    const onConnect = vi.fn();
    render(<ConnectGBPUpsell onConnect={onConnect} />);
    await userEvent.click(screen.getByTestId('PageSectionRecommended_Button'));
    await userEvent.click(screen.getByText('create it'));
    expect(onConnect).toHaveBeenCalledTimes(2);
  });

  test('classic: the ribbon with "Needs your attention"', () => {
    render(<ConnectGBPUpsell />);
    expect(screen.getByText('Needs your attention')).toBeInTheDocument();
  });

  test('design language: the attention tag, no surface of its own inside the card', () => {
    document.body.setAttribute('data-design-language', '');
    render(<ConnectGBPUpsell />);
    expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Needs your attention');
    expect(screen.getByTestId('PageSectionRecommended').className).toMatch(/inCallerSurface/);
  });
});
