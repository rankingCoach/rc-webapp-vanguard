import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DESIGN_LANGUAGE_BODY_ATTRIBUTE,
  isDarkColorScheme,
  isDesignLanguageOn,
  useHasDesignLanguageAttribute,
  useIsDarkColorScheme,
} from './is-design-language';

// Ported from rc-webapp src/helpers/_is-design-language.spec.ts: the DOM-only part. The flag/ado-mode resolution
// (useIsDesignLanguage, setDesignLanguageBodyAttributes) reads the store and the agents package and stays in rc-webapp.

describe('isDesignLanguageOn', () => {
  it('needs the flag AND ado mode, and a light page', () => {
    expect(isDesignLanguageOn(true, true, false)).toBe(true);
    expect(isDesignLanguageOn(true, false, false)).toBe(false);
    expect(isDesignLanguageOn(false, true, false)).toBe(false);
    expect(isDesignLanguageOn(true, true, true)).toBe(false);
  });
});

describe('isDarkColorScheme', () => {
  afterEach(() => {
    delete document.documentElement.dataset.colorScheme;
    vi.unstubAllGlobals();
  });

  it('reads the stored choice on <html>', () => {
    document.documentElement.dataset.colorScheme = 'dark';
    expect(isDarkColorScheme()).toBe(true);
    document.documentElement.dataset.colorScheme = 'light';
    expect(isDarkColorScheme()).toBe(false);
  });

  it('follows the stored choice live', async () => {
    document.documentElement.dataset.colorScheme = 'light';
    const { result } = renderHook(() => useIsDarkColorScheme());
    expect(result.current).toBe(false);
    await act(async () => {
      document.documentElement.dataset.colorScheme = 'dark';
      await Promise.resolve();
    });
    expect(result.current).toBe(true);
  });

  it('follows OS theme changes in system mode only while enabled', () => {
    const media = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', (query: string) => {
      expect(query).toBe('(prefers-color-scheme: dark)');
      return media;
    });
    document.documentElement.dataset.colorScheme = 'system';
    const { result, rerender } = renderHook(({ enabled }) => useIsDarkColorScheme(enabled), {
      initialProps: { enabled: true },
    });

    expect(result.current).toBe(false);
    act(() => {
      media.matches = true;
      media.dispatchEvent(new Event('change'));
    });
    expect(result.current).toBe(true);
    rerender({ enabled: false });
    expect(result.current).toBe(false);
    rerender({ enabled: true });
    expect(result.current).toBe(true);
  });
});

describe('useHasDesignLanguageAttribute', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('follows the body attribute', async () => {
    const { result } = renderHook(() => useHasDesignLanguageAttribute());
    expect(result.current).toBe(false);
    await act(async () => {
      document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
      await Promise.resolve();
    });
    expect(result.current).toBe(true);
    await act(async () => {
      document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
      await Promise.resolve();
    });
    expect(result.current).toBe(false);
  });
});
