import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { EntityListEmpty } from '@common/EntityListPage/EntityListEmpty/EntityListEmpty';
import cardGroundStyles from '@common/FormAiAssistant/FormAiAssistant.stories.module.scss';
import assistantStyles from '@common/FormAiAssistant/FormAiAssistantPanel/FormAiAssistantPanel.module.scss';
import type { StoryObj } from '@storybook/react-vite';
import { FileText } from 'lucide-react';
import { expect, waitFor, within } from 'storybook/test';

export default { title: 'Vanguard/Shared fallback mixins' };

const probeStyle = {
  color: 'var(--vgk-ground-control-fg)',
  backgroundColor: 'var(--vgk-ground-notice-fill)',
  border: '1px solid var(--button-muted-text-color)',
};

const colours = (scheme: 'light' | 'dark', ink: string, muted: string, variant: string): StoryObj => ({
  globals: { theme: scheme },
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
    <div className="react-container" data-testid="shared-fallbacks">
      <div className={assistantStyles.tile}>
        <span data-testid="cloud" style={probeStyle}>Cloud controls</span>
      </div>
      <div className={cardGroundStyles.pane}>
        <span data-testid="card" style={probeStyle}>Card controls</span>
      </div>
      <EntityListEmpty
        isSearchActive={false}
        onClearSearch={() => undefined}
        emptyState={{
          noItemsMessage: 'No reports',
          description: 'Reports will appear here.',
          icon: <FileText data-testid="list-icon" />,
        }}
      />
      <EmptyStateBlock
        icon={FileText}
        title={<span>No documents</span>}
        text="Documents will appear here."
        testId="document-empty"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('shared-fallbacks');
    const card = getComputedStyle(canvas.getByTestId('card'));
    const cloud = getComputedStyle(canvas.getByTestId('cloud'));
    const readColours = () => ({
      cloudControl: cloud.color,
      cloudMutedButton: cloud.borderTopColor,
      cardControl: card.color,
      cardMutedButton: card.borderTopColor,
      cardNotice: card.backgroundColor,
      listGlyph: getComputedStyle(canvas.getByTestId('list-icon')).color,
      listTitle: getComputedStyle(canvas.getByText('No reports')).color,
      listDescription: getComputedStyle(canvas.getByText('Reports will appear here.')).color,
      blockGlyph: getComputedStyle(canvas.getByTestId('document-empty-icon')).color,
      blockTitle: getComputedStyle(canvas.getByText('No documents')).color,
      blockDescription: getComputedStyle(canvas.getByText('Documents will appear here.')).color,
    });
    const check = (foreground: string, description: string, notice: string) => expect(readColours()).toEqual({
      cloudControl: foreground,
      cloudMutedButton: foreground,
      cardControl: foreground,
      cardMutedButton: foreground,
      cardNotice: notice,
      listGlyph: description,
      listTitle: foreground,
      listDescription: description,
      blockGlyph: description,
      blockTitle: foreground,
      blockDescription: description,
    });
    const theme = {
      '--fn-fg': '#123456',
      '--fn-fg-light': '#234567',
      '--fn-bg-var': '#345678',
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await waitFor(() => check(ink, muted, variant));
      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => check('rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)'));
    } finally {
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
    }
  },
});

export const Light = colours('light', 'rgb(38, 51, 73)', 'rgb(80, 101, 134)', 'rgb(242, 245, 249)');
export const Dark = colours('dark', 'rgb(246, 249, 252)', 'rgb(185, 197, 216)', 'rgb(1, 4, 11)');
