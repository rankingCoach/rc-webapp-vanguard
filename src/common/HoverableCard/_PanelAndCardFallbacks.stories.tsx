import { CompetitorsMapSidebarContainer } from '@common/CompetitorsMap/CompetitorsMapSidebar/CompetitorsMapSidebar';
import { CompetitorsMapContext } from '@common/CompetitorsMap/use-competitors-map-state';
import type { StoryObj } from '@storybook/react-vite';
import { Text } from '@vanguard/Text/Text';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { HoverableCard } from './HoverableCard';

export default { title: 'Vanguard/HoverableCard/Panel and card fallbacks' };

const colours = (scheme: 'light' | 'dark', surface: string, variant: string, ink: string, muted: string): StoryObj => ({
  globals: { theme: scheme, viewport: { value: 'desktop', isRotated: false } },
  parameters: { viewport: { options: { desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } } } } },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  render: () => (
    <div className="react-container" data-testid="panel-card-fallbacks">
      <div className="SplitView-left-component">
        <HoverableCard title="Business category" subtitles={['Cafe']} onClick={() => undefined}>
          <Text>Shown on your public listing</Text>
        </HoverableCard>
      </div>
      <div style={{ position: 'relative', height: 320 }}>
        <CompetitorsMapContext.Provider value={{
          state: {
            competitors: [{
              index: 0, id: 'rival', position: 1, rating: 4, reviewsCount: 7,
              lat: 48, lng: 11, companyName: 'Neighbourhood Cafe', isOwnLocation: false,
            }],
            hoveredCompetitorIndex: -1,
            clickedCompetitorIndex: -1,
          },
          dispatch: () => undefined,
        }}>
          <CompetitorsMapSidebarContainer
            competitors={[]}
            isCompetitorsLoading={false}
            rankedBy="rating"
            cardRows
            isEmailRender
          />
        </CompetitorsMapContext.Provider>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('panel-card-fallbacks');
    const pencil = canvas.getByTestId('cta_button');
    const sidebar = root.querySelector('[data-competitors-map-sidebar]')!.parentElement!;
    const competitor = canvas.getByText('Neighbourhood Cafe').closest('li')!;
    const theme = {
      '--fn-bg-surface': '#123456',
      '--fn-bg-var': '#234567',
      '--fn-fg': '#345678',
      '--fn-fg-light': '#456789',
    };
    const check = (panel: string, row: string, value: string, help: string) => expect({
      sidebar: getComputedStyle(sidebar).backgroundColor,
      row: getComputedStyle(competitor).backgroundColor,
      pencil: getComputedStyle(pencil).backgroundColor,
      title: getComputedStyle(canvas.getByText('Business category')).color,
      value: getComputedStyle(canvas.getByText('Cafe')).color,
      help: getComputedStyle(canvas.getByText('Shown on your public listing')).color,
    }).toEqual({ sidebar: panel, row, pencil: panel, title: help, value, help });
    const checkPencilHover = async (fill: string) => {
      await userEvent.hover(pencil);
      await waitFor(() => expect(getComputedStyle(pencil).backgroundColor).toBe(fill));
      await userEvent.unhover(pencil);
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await waitFor(() => check(surface, variant, ink, muted));
      await checkPencilHover(surface);
      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => check('rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)', 'rgb(69, 103, 137)'));
      await checkPencilHover('rgb(18, 52, 86)');
    } finally {
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
    }
  },
});

export const Light = colours('light', 'rgb(255, 255, 255)', 'rgb(242, 245, 249)', 'rgb(38, 51, 73)', 'rgb(80, 101, 134)');
export const Dark = colours('dark', 'rgb(24, 33, 47)', 'rgb(1, 4, 11)', 'rgb(246, 249, 252)', 'rgb(185, 197, 216)');
