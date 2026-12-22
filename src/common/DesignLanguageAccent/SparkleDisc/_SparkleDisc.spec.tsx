import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, renderHook, screen } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon';
import { afterEach, describe, expect, it } from 'vitest';
import { SparkleDisc } from './SparkleDisc';
import { useSparkleDiscButtonIcon } from './use-sparkle-disc-button-icon';

describe('SparkleDisc', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<SparkleDisc testId="disc" />);
    expect(screen.queryByTestId('disc')).toBeNull();
  });

  it('is decorative: the label beside it carries the meaning', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<SparkleDisc testId="disc" />);
    expect(screen.getByTestId('disc')).toHaveAttribute('aria-hidden', 'true');
  });

  it('gives a Button no icon without the design language', () => {
    const { result } = renderHook(() => useSparkleDiscButtonIcon());
    expect(result.current).toEqual({});
  });

  it('gives a Button the disc in the accent roles under the design language', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    const { result } = renderHook(() => useSparkleDiscButtonIcon());
    expect(result.current).toMatchObject({
      icon: IconNames.ai,
      iconHasCircle: true,
      iconFillColor: 'var(--agent-accent, var(--vgk-role-hi-fallback))',
      iconColor: 'var(--agent-accent-text, var(--vgk-role-hi-on-fallback))',
    });
  });
});
