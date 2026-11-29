import '@testing-library/jest-dom/vitest';

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { ProgressBar } from './ProgressBar';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): ProgressBar has no MUI LinearProgress route any more.
 * Real uses (rc-webapp 3018e8d / origin/master, 30+ sites incl. ReportDemographicsCities and the agents surface
 * `vanguard-components.tsx`, which passes height, color, progressValue and variant determinate|indeterminate) never
 * pass variant "buffer" or "query"; rc-wordpress does not use ProgressBar. Those two variants stay in the type, render
 * the closest own variant (buffer → determinate, query → indeterminate) and warn once in development.
 */
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const warnedFor = (variant: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard ProgressBar: ignored MUI-only prop\\(s\\) (.*, )?variant="${variant}"(,|\\.)`).test(String(m)),
  ).length;

describe('ProgressBar without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./ProgressBarMuiFallback.tsx'))).toEqual([]);
  });

  it('variant="buffer" renders the own determinate bar synchronously and warns once', () => {
    const { rerender } = render(<ProgressBar variant="buffer" progressValue={40} />);
    rerender(<ProgressBar variant="buffer" progressValue={40} />);
    const root = screen.getByRole('progressbar');
    expect(root).toHaveAttribute('data-vg-core');
    expect(root.getAttribute('aria-valuenow')).toBe('40');
    expect(warnedFor('buffer')).toBe(1);
  });

  it('variant="query" renders the own indeterminate bar synchronously and warns once', () => {
    const { rerender } = render(<ProgressBar variant="query" progressValue={40} />);
    rerender(<ProgressBar variant="query" progressValue={40} />);
    const root = screen.getByRole('progressbar');
    expect(root).toHaveAttribute('data-vg-core');
    expect(root.hasAttribute('aria-valuenow')).toBe(false);
    expect(warnedFor('query')).toBe(1);
  });

  it('the real shapes (determinate default, indeterminate, height/color/progressValue) warn nothing', () => {
    render(
      <>
        <ProgressBar color="var(--sc-charts-06)" progressValue={30} height="8px" />
        <ProgressBar variant="indeterminate" height="4px" />
        <ProgressBar variant="determinate" progressValue={70} />
      </>,
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(3);
    expect(warn).not.toHaveBeenCalled();
  });
});
