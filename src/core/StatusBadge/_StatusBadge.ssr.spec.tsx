import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { StatusBadge } from './StatusBadge';

/**
 * Review 64 F2: the provider writes `body[data-design-language]` only in a client effect, so server HTML has no body
 * switch. The badge takes its look from context at render and must carry it itself, so the sheet can paint the toned
 * badge before hydration (no inline paint in the opted-in looks, D39.2).
 */
const serverBadge = (preset?: 'classic' | 'designLanguage' | 'default') => {
  const container = document.createElement('div');
  const badge = <StatusBadge status="success" text="Published" translate={false} />;
  container.innerHTML = renderToString(
    preset ? <VanguardThemeProvider config={{ preset }}>{badge}</VanguardThemeProvider> : badge,
  );
  return container.querySelector<HTMLElement>('[data-slot="status-badge"]')!;
};

describe('StatusBadge server render', () => {
  test.each([
    ['default', 'default'],
    ['designLanguage', 'designLanguage'],
  ] as const)('preset %s: the badge carries its look and tone, no inline paint', (preset, look) => {
    const element = serverBadge(preset);
    expect(document.body.hasAttribute('data-design-language')).toBe(false);
    expect(element).toHaveAttribute('data-look', look);
    expect(element).toHaveAttribute('data-tone', 'success');
    expect(element).toHaveAttribute('data-status', 'success');
    expect(element.style.backgroundColor).toBe('');
    expect(element.style.color).toBe('');
  });

  test.each([['classic'], ['designLanguage'], ['default']] as const)(
    'preset %s: the server markup does not depend on ownSwitch (review 64b)',
    (preset) => {
      const markup = (ownSwitch: boolean) =>
        renderToString(
          <VanguardThemeProvider config={{ preset, ownSwitch }}>
            <StatusBadge status="ERROR" text="Failed" translate={false} />
          </VanguardThemeProvider>,
        );
      expect(markup(true)).toBe(markup(false));
    },
  );

  test.each([['classic'], [undefined]] as const)(
    'preset %s: classic markup, 4.0 inline paint, no look marker',
    (preset) => {
      const element = serverBadge(preset);
      expect(element).not.toHaveAttribute('data-look');
      expect(element.getAttribute('style')).toBe('background-color:var(--s100)');
    },
  );
});
