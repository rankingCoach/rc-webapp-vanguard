import { breakpoints } from '@config/breakpoints';
import { convertKebabCaseToTitleCase } from '@helpers/convert-kebab-case-to-title-case';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { formatDateBasedOnLocale } from '@helpers/format-date-based-on-locale';
import { describe, expect, it } from 'vitest';

// The small rc-webapp helpers moved common components import (G1 foundations). Values equal rc-webapp's.
describe('rc-webapp helpers in Vanguard', () => {
  it('escapes html like rc-webapp', () => {
    expect(escapeHtmlText('<b>"a" & \'b\'</b>')).toBe('&lt;b&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/b&gt;');
  });

  it('converts kebab case to title case', () => {
    expect(convertKebabCaseToTitleCase('screen-size-selector')).toBe('Screen Size Selector');
  });

  it('formats dates with Intl in the given locale and zone', () => {
    const date = new Date(Date.UTC(2026, 11, 11, 13, 5));
    expect(formatDateBasedOnLocale(date, { locale: 'de-DE', type: 'date', timeZone: 'UTC' })).toBe('11.12.2026');
    expect(formatDateBasedOnLocale(date, { locale: 'de-DE', type: 'time', timeZone: 'UTC' })).toBe('13:05');
  });

  it("has rc-webapp's phone and wide breakpoints next to the existing ones", () => {
    expect(breakpoints).toEqual({ phone: 425, mobile: 767, tablet: 1025, desktop: 1200, wide: 1440 });
  });
});
