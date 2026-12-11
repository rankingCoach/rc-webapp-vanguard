import { render } from '@test-utils/test-utils';
import { beforeAll, describe, expect, it } from 'vitest';
import { StoryHost } from './stories/_EntityListPage.default';
import { CAMPAIGN_DATA } from './stories/_fixtures/campaign.data';

describe('EntityListPage', () => {
  beforeAll(() => {
    // jsdom has no ResizeObserver; the toolbar and grid observe their width.
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  it.each([
    ['cards', false],
    ['cards', true],
    ['panel', false],
    ['panel', true],
  ] as const)('slots the root in the %s layout (disablePageSection %s)', (layout, disablePageSection) => {
    const { container } = render(
      <StoryHost
        controlsKey={`spec.entityList.slot.${layout}.${disablePageSection}`}
        controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
        pageProps={{ layout, disablePageSection }}
      />,
    );
    expect(container.querySelector('[data-slot="entity-list-page"]')).not.toBeNull();
  });
});
