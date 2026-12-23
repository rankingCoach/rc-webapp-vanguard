import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { CampaignUpsellingTrigger } from './CampaignUpsellingTrigger';

const JumpPageBackground = (props: { children: React.ReactNode }) => {
  const bg =
    'linear-gradient(135deg, #fff 0%, #fffaf7 10%, #fff3ea 20%, #f5f3f0 33%, #ddf3ff 66%, #d0f1c9 100%) center center fixed';
  return (
    <div
      style={{
        width: '100%',
        background: bg,
        display: 'flex',
        justifyContent: 'center',
        padding: 'min(100px, 4vw)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ width: '100%' }}>{props.children}</div>
    </div>
  );
};

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/CampaignUpsellingTrigger',
    component: CampaignUpsellingTrigger,
    extra: {
      ...disableControls(['']),
    },
  }),
  decorators: [
    (Story: React.ComponentType) => (
      <JumpPageBackground>
        <Story />
      </JumpPageBackground>
    ),
  ],
};

type Story = StoryObj<typeof CampaignUpsellingTrigger>;

const upgrade = { available: true, productName: 'rankingCoach 360', upgradeLink: '#upgrade' };

const boardViewports = {
  viewport: {
    options: {
      wide: { name: 'Board desktop 1440', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
      narrow: { name: 'Narrow page 1000', styles: { width: '1000px', height: '900px' }, type: 'desktop' },
      phone: { name: 'Board phone 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
    },
  },
};

/** The picture stays inside its column, and the button is as wide as its text needs. */
const hasPictureAndButtonInPlace = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const card = await canvas.findByTestId('PageSectionRecommended');
  const picture = card.querySelector('[data-slot="page-section-recommended-image"]')!;
  const drawing = await waitFor(() => {
    const svg = picture.querySelector('svg');
    if (!svg) throw new Error('the picture is still loading');
    return svg.getBoundingClientRect();
  });
  const column = picture.getBoundingClientRect();
  await expect(drawing.left).toBeGreaterThanOrEqual(column.left - 0.5);
  await expect(drawing.right).toBeLessThanOrEqual(column.right + 0.5);
  const button = canvas.getByRole('button', { name: 'Learn more' }).getBoundingClientRect();
  await expect(button.width).toBeLessThan(220);
  const box = card.getBoundingClientRect();
  return { centre: box.left + box.width / 2, drawing, button };
};

/** Side by side: the picture left of the text (1440 px). */
export const Panel: Story = {
  args: { upgrade },
  parameters: boardViewports,
  globals: { viewport: { value: 'wide', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { drawing, button } = await hasPictureAndButtonInPlace(canvasElement);
    await expect(drawing.right).toBeLessThan(button.left);
    await expectClassicPaint(within(canvasElement).getByTestId('CampaignUpsellingTrigger_TestId'), 'wide');
  },
};

const isCentred: Story['play'] = async ({ canvasElement }) => {
  const { centre, drawing, button } = await hasPictureAndButtonInPlace(canvasElement);
  await expect(Math.abs(drawing.left + drawing.width / 2 - centre)).toBeLessThanOrEqual(1);
  await expect(Math.abs(button.left + button.width / 2 - centre)).toBeLessThanOrEqual(1);
  await expectClassicPaint(within(canvasElement).getByTestId('CampaignUpsellingTrigger_TestId'), 'stacked');
};

/** Stacked below 1025 px: the picture and the button sit in the middle of the card. */
export const Stacked: Story = {
  ...Panel,
  globals: { viewport: { value: 'narrow', isRotated: false } },
  play: isCentred,
};

export const StackedOnAPhone: Story = {
  ...Panel,
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: isCentred,
};

/** No upgrade available: renders nothing. */
export const NoUpgrade: Story = { args: { upgrade: { available: false } } };
