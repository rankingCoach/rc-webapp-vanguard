import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import { ReputationAtGlanceReport } from './ReputationAtGlanceReport';

// R1 review 31 F6 (and review 30 F4), AtGlance title: a trusted-markup title must give the same markup on every server render and
// hydrate without a mismatch; no inline tag may carry a generated attribute.
afterEach(() => vi.restoreAllMocks());

test.each(['panel', 'cards'] as const)(
  '%s layout: a tag-bearing title renders the same markup on server and client',
  async (layout) => {
    const element = (
      <ReputationAtGlanceReport
        layout={layout}
        title="A <b>bold</b> label"
        analysisTitle="Analysis"
        gauge={<p>Gauge</p>}
      />
    );
    const server = renderToString(element);
    expect(renderToString(element)).toBe(server);
    expect(server).toContain('<b>bold</b>');

    const container = document.createElement('div');
    container.innerHTML = server;
    document.body.appendChild(container);
    const consoleError = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, element, { onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    const bold = container.querySelectorAll('b');
    expect(bold).toHaveLength(1);
    expect(bold[0].getAttributeNames()).toEqual([]);
    act(() => root.unmount());
    container.remove();
  },
);
