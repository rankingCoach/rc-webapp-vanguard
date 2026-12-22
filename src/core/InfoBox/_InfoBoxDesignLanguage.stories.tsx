import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, useLook, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { InfoBox, type InfoBoxProps, type InfoBoxType } from './InfoBox';

const meta = { title: 'Vanguard/InfoBox/Design Language', component: InfoBox } satisfies Meta<typeof InfoBox>;
export default meta;
type Story = StoryObj;

const types: InfoBoxType[] = ['info', 'warn', 'danger', 'success'];
const action = (text: string) => ({ text, cta: () => undefined });
const shapes: Record<string, Omit<InfoBoxProps, 'type'>> = {
  'title, description and buttons': {
    title: 'Connection expired',
    description: 'Reconnect the account to keep your listings up to date.',
    positive: action('Reconnect'),
    negative: action('Later'),
  },
  'one line': { description: 'Your changes are live.' },
  'one line with dismiss': { description: 'Your changes are live.', dismissible: true },
  'title and description with dismiss': {
    title: 'Connection expired',
    description: 'Reconnect the account.',
    dismissible: true,
  },
};
const places = ['page', 'card', 'dialog'] as const;
const notices = (place: (typeof places)[number]) =>
  types.flatMap((type) =>
    Object.entries(shapes).map(([shape, props]) => (
      <div key={`${type} ${shape}`} data-testid={`${place}: ${type}, ${shape}`} style={{ marginBottom: 12 }}>
        <InfoBox type={type} {...props} />
      </div>
    )),
  );

// Under the empty attribute a card tints the muted buttons in it (`card-ground`). The card does that, not the notice, so the
// notices in the card get fixed muted colours and everything the notice paints is compared.
const mutedButtonColours = {
  '--button-muted-background-color': '#d5dde8',
  '--button-muted-hover-background-color': '#c3cedd',
  '--button-muted-blend-mode': 'normal',
  '--button-muted-text-color': '#123456',
} as CSSProperties;

/** The empty attribute keeps the classic notice: the box, the icon with its circle or triangle, the texts and the buttons. */
export const ClassicInfoBox: Story = {
  beforeEach: useLook(''),
  parameters: {
    viewport: {
      options: {
        desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } },
        phone: { name: 'Phone', styles: { width: '390px', height: '844px' } },
      },
    },
  },
  globals: { theme: 'light', viewport: { value: 'desktop', isRotated: false } },
  render: () => (
    <div className="classic-info-box-story">
      <style>
        {`.classic-info-box-story *, .classic-info-box-story *::before, .classic-info-box-story *::after {
          transition: none !important;
          animation: none !important;
        }`}
      </style>
      {notices('page')}
      <SurfaceCard padded>
        <div style={mutedButtonColours}>{notices('card')}</div>
      </SurfaceCard>
      <Modal aria-label="Notices">
        <ModalBody>{notices('dialog')}</ModalBody>
      </Modal>
    </div>
  ),
  play: async ({ canvasElement, globals }) => {
    const phone = globals.viewport.value === 'phone';
    // The default look's rules for phones start at this width.
    await expect(window.matchMedia('(max-width: 767px)').matches).toBe(phone);
    const canvas = within(canvasElement);
    // Without a host theme the classic colours do not resolve, so the box and the circle have no line at all.
    const themed = getComputedStyle(document.body).getPropertyValue('--fn-divider-gl').trim() !== '';
    const drawnIcons = () => canvas.getAllByTestId('info-box-icon').filter((icon) => icon.querySelector('svg'));
    // The icons load one by one, which takes a while on a busy machine.
    await waitFor(() => expect(drawnIcons()).toHaveLength(places.length * types.length * Object.keys(shapes).length), {
      timeout: 10_000,
    });

    for (const place of places) {
      for (const type of types) {
        for (const shape of Object.keys(shapes)) {
          const name = `${place}: ${type}, ${shape}`;
          const scope = canvas.getByTestId(name);
          const icon = within(scope).getByTestId('info-box-icon');
          await expect(within(scope).getByTestId('info-box-content'), name).toHaveStyle({
            padding: '8px 8px 8px 12px',
            borderWidth: themed ? '1px' : '0px',
            borderRadius: '16px',
            boxShadow: 'none',
          });
          // Classic draws the warn icon in a triangle and the others in a circle.
          await expect(getComputedStyle(icon, '::before').maskImage !== 'none', name).toBe(type === 'warn');
          await expect(getComputedStyle(icon).borderTopWidth, name).toBe(themed && type !== 'warn' ? '2px' : '0px');
          await expectClassicPaint(scope, name);
        }
      }
    }
  },
};

const phone = { viewport: { value: 'phone', isRotated: false } };
export const ClassicInfoBoxDark: Story = { ...ClassicInfoBox, globals: { ...ClassicInfoBox.globals, theme: 'dark' } };
export const ClassicInfoBoxPhone: Story = { ...ClassicInfoBox, globals: { theme: 'light', ...phone } };
export const ClassicInfoBoxPhoneDark: Story = { ...ClassicInfoBox, globals: { theme: 'dark', ...phone } };

export const ClassicInfoBoxHostless: Story = {
  ...ClassicInfoBox,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
};
export const ClassicInfoBoxHostlessDark: Story = {
  ...ClassicInfoBoxHostless,
  globals: { ...ClassicInfoBox.globals, theme: 'dark' },
};
