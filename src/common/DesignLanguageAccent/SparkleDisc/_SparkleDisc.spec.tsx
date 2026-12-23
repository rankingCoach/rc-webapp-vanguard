import '@testing-library/jest-dom/vitest';
import { render, renderHook, screen } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon';
import { describe, expect, it } from 'vitest';
import { SparkleDisc } from './SparkleDisc';
import { useSparkleDiscButtonIcon } from './use-sparkle-disc-button-icon';

describe('SparkleDisc', () => {
  it('is decorative: the label beside it carries the meaning', () => {
    render(<SparkleDisc testId="disc" />);
    expect(screen.getByTestId('disc')).toHaveAttribute('aria-hidden', 'true');
  });

  it('gives a Button the disc in the accent colours', () => {
    const { result } = renderHook(() => useSparkleDiscButtonIcon());
    expect(result.current).toMatchObject({
      icon: IconNames.ai,
      iconHasCircle: true,
      iconFillColor: 'var(--agent-accent, var(--vgk-role-hi-fallback, light-dark(#ffb800, #ffcf5e)))',
      iconColor: 'var(--agent-accent-text, var(--vgk-role-hi-on-fallback, light-dark(#2b1d00, #090d17)))',
    });
  });
});
