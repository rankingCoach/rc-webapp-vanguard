import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ErrorBoundary } from './RcErrorBoundry';

vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

const Boom = () => {
  throw new Error('render failed');
};

describe('ErrorBoundary data-slot', () => {
  it('slots the fallback card; the happy path renders the children only', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ok = render(
      <ErrorBoundary onError={() => undefined}>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(ok.container.innerHTML).toBe('<p>fine</p>');

    const { container } = render(
      <ErrorBoundary onError={() => undefined}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('error-boundary');
  });
});
