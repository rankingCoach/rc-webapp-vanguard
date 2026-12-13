import React from "react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Notification, NotificationProps } from "@vanguard/Notification/Notification";
import { expect, waitFor, within } from 'storybook/test';
import './QuoteContainer/QuouteContainer.scss';

export default {
  ...SbDecorator({
  title: "Vanguard/Notification",
  component: Notification,
}),
};

export const SmallLoaderStory = (props: NotificationProps) => {
  return (
    <div>
      <Notification {...props}>ImplementME</Notification>
    </div>
  );
};

export const HostlessSurfacePaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="notification-paint-probe">
      <Notification isCompetitor={false} title="Your update" date="2026-01-01" actions={[{ label: 'View update', cb: () => undefined }]} />
      <Notification isCompetitor title="Competitor update" date="2026-01-02">
        {/* The loaded SVG marks use the quote stylesheet's existing wrapper selectors. */}
        <div className="quote-container" data-slot="notification-quote">
          Review excerpt
          <div className="quote-marks" data-slot="notification-quote-marks">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h5v5H2zm7 0h5v5H9z" /></svg>
          </div>
        </div>
      </Notification>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('notification-paint-probe');
    const select = (name: string) => wrapper.querySelector(`[data-slot="${name}"]`)!;
    const mark = await waitFor(() => {
      const path = select('notification-quote-marks').querySelector('svg path');
      expect(path).not.toBeNull();
      return path!;
    });
    const notifications = [...wrapper.querySelectorAll('[data-slot="notification"]')];
    const placeholder = select('content-placeholder');
    const quote = select('notification-quote');
    const action = select('notification-action');
    const read = () => ({
      surfaces: [...notifications, action].map((node) => getComputedStyle(node).backgroundColor),
      borders: notifications.map((node) => getComputedStyle(node).borderTopColor),
      placeholder: [getComputedStyle(placeholder).backgroundColor, getComputedStyle(placeholder).borderTopColor],
      quote: [getComputedStyle(quote).backgroundColor, getComputedStyle(mark).fill],
      divider: getComputedStyle(action).boxShadow,
    });
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toMatchObject({
      surfaces: Array(3).fill('oklch(1 0 0)'),
      borders: ['rgb(19, 122, 42)', 'rgb(154, 88, 6)'],
      placeholder: ['oklch(0.97 0 0)', 'oklch(0.922 0 0)'],
      quote: ['oklch(0.97 0 0)', 'oklch(0.205 0 0)'],
    });
    expect(paint.defaultLookDark).toMatchObject({
      surfaces: Array(3).fill('oklch(0.205 0 0)'),
      borders: ['rgb(54, 195, 79)', 'rgb(239, 135, 0)'],
      placeholder: ['oklch(0.269 0 0)', 'oklch(1 0 0 / 0.1)'],
      quote: ['oklch(0.269 0 0)', 'oklch(0.922 0 0)'],
    });
    expect(paint.defaultLookLight.divider).not.toBe('none');
    expect(paint.defaultLookDark.divider).not.toBe('none');

    await userEvent.hover(action);
    const hover = readPresetStyles(() => getComputedStyle(action).backgroundColor);
    expect(hover.defaultLookLight).toBe('oklch(0.97 0 0)');
    expect(hover.defaultLookDark).toBe('oklch(0.269 0 0)');
    await userEvent.unhover(action);

    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--fn-bg-var': '#234567', '--s500': '#345678', '--w500': '#456789',
      '--a1100': '#56789a', '--a1500': '#6789ab', '--a2-500': '#789abc', '--fn-divider-gl': '#89abcd',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

export const HostlessMetadataInk = {
  beforeEach: withoutStorybookTheme,
  render: () => <Notification isCompetitor={false} title="Your update" date="2026-01-01" />,
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const date = canvasElement.querySelector<HTMLElement>('.notif-date')!;
    const read = () => getComputedStyle(date).color;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toBe('oklch(0.556 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.708 0 0)');
    date.style.setProperty('--n400', '#123456');
    expect(readPresetStyles(read).defaultLookLight).toBe('rgb(18, 52, 86)');
  },
};
