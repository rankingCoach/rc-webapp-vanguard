import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { page } from '@test-utils/storybook-browser-events';
import { ActionBar } from '../ActionBar';
import type { Story } from './_ActionBar.default';

const contentLeft = '--vanguard-action-bar-content-left';
const contentWidth = '--vanguard-action-bar-content-width';

type Look = '' | 'default' | null;

const setLook = (look: Look) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};

const setUpLook = (look: Look) => () => {
  const { body, documentElement } = document;
  const previousAttribute = body.getAttribute('data-design-language');
  const previous = [contentLeft, contentWidth].map((property) => ({
    property,
    value: documentElement.style.getPropertyValue(property),
    priority: documentElement.style.getPropertyPriority(property),
  }));
  for (const { property } of previous) documentElement.style.removeProperty(property);
  setLook(look);

  return () => {
    setLook(previousAttribute as Look);
    for (const { property, value, priority } of previous) {
      if (value) documentElement.style.setProperty(property, value, priority);
      else documentElement.style.removeProperty(property);
    }
  };
};

const Example = () => {
  const [show, setShow] = useState(true);
  return (
    <>
      <button onClick={() => setShow(false)}>Hide action bar</button>
      <ActionBar
        show={show}
        templateProps={{
          template: 'message',
          type: 'info',
          title: 'Changes ready',
          description: 'Review and publish your updates.',
          button: { text: 'Publish', onClick: () => undefined },
        }}
      />
    </>
  );
};

const box = (element: Element) => element.getBoundingClientRect();
/** The page's content area: the bar is centred on it while the layout publishes no column of its own. */
const pageArea = (canvasElement: HTMLElement) =>
  document.querySelector<HTMLElement>('.react-container') ?? canvasElement;

const desktopPlay: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const bar = canvas.getByTestId('ActionBar_Container');
  const message = canvas.getByTestId('ActionBarMessage_Container');
  const title = canvas.getByText('Changes ready');
  const description = canvas.getByText('Review and publish your updates.');
  const publish = canvas.getByRole('button', { name: 'Publish' });
  const container = pageArea(canvasElement);

  const expectCentredOnPage = () => waitFor(() => {
    const column = box(container);
    const width = Math.min(880, column.width - 32);
    expect(box(bar).width).toBeCloseTo(width, 0);
    expect(box(bar).left).toBeCloseTo(column.left + (column.width - width) / 2, 0);
  });
  await expectCentredOnPage();
  await expect(bar).toHaveStyle({ bottom: '24px', padding: '14px 16px 14px 20px', borderRadius: '24px' });
  await expect(getComputedStyle(bar).boxShadow).toContain('0px 12px 40px 0px');
  await expect(message).toHaveStyle({ display: 'flex', flexDirection: 'row', gap: '16px' });
  await expect(title).toHaveStyle({ fontSize: '14px', lineHeight: '24px', fontWeight: '700' });
  await expect(description).toHaveStyle({ fontSize: '14px', lineHeight: '24px' });
  const messageInfo = message.querySelector<HTMLElement>('[data-slot="action-bar-message-info"]')!;
  const icon = await within(messageInfo).findByRole('figure');
  await expect(icon).toHaveStyle({ width: '20px', height: '20px' });
  await expect(icon.parentElement).toHaveStyle({ borderWidth: '0px', padding: '0px' });
  await expect(publish).toHaveStyle({ height: '40px' });

  // The end of the page clears the bar and the gap under it.
  await expect(parseFloat(container.style.marginBottom)).toBeGreaterThanOrEqual(innerHeight - box(bar).top);

  // A menu beside the page: the bar moves with the page instead of covering the menu.
  container.style.marginLeft = '200px';
  try {
    window.dispatchEvent(new Event('resize'));
    await expectCentredOnPage();
    await expect(box(bar).left).toBeGreaterThanOrEqual(200);

    // A column published by the layout wins.
    document.documentElement.style.setProperty(contentLeft, '180px');
    document.documentElement.style.setProperty(contentWidth, '800px');
    await expect(bar).toHaveStyle({ left: '196px', width: '768px' });
  } finally {
    container.style.marginLeft = '';
  }

  await userEvent.click(canvas.getByRole('button', { name: 'Hide action bar' }));
  await waitFor(() => expect(box(bar).top).toBeGreaterThanOrEqual(innerHeight - 0.1));
};

const setUpPhone = (look: Look) => async () => {
  const restoreLook = setUpLook(look)();
  const previous = { width: innerWidth, height: innerHeight };
  await page.viewport(390, 800);
  return async () => {
    restoreLook();
    await page.viewport(previous.width, previous.height);
  };
};

const phonePlay: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const bar = canvas.getByTestId('ActionBar_Container');
  const message = canvas.getByTestId('ActionBarMessage_Container');
  const description = canvas.getByText('Review and publish your updates.');
  const publish = canvas.getByRole('button', { name: 'Publish' });

  await expect(bar).toHaveStyle({ bottom: '16px', left: '16px', width: '358px' });
  await expect(message).toHaveStyle({ flexDirection: 'column', alignItems: 'stretch' });
  await expect(description.parentElement).toHaveStyle({ position: 'absolute', clipPath: 'inset(50%)' });
  await expect(publish).toHaveStyle({ height: '48px' });
  await expect(box(publish).width).toBeCloseTo(box(message).width, 0);
};

/** Without a title the description is the whole message, so phones show it. */
export const ClassicPhoneWithoutTitle: Story = {
  beforeEach: setUpPhone(null),
  args: { show: true, templateProps: { template: 'message', type: 'info', description: 'Review your updates.' } },
  play: async ({ canvasElement }) => {
    const text = within(canvasElement).getByText('Review your updates.');
    await expect(text.parentElement).toHaveStyle({ position: 'static', clipPath: 'none' });
    await expect(box(text).width).toBeGreaterThan(50);
  },
};

// Classic and the empty attribute share the accepted bar.
export const ClassicDesktop: Story = { beforeEach: setUpLook(null), render: () => <Example />, play: desktopPlay };
export const ClassicDesktopDark: Story = { ...ClassicDesktop, globals: { theme: 'dark' } };
export const ClassicPhone: Story = { beforeEach: setUpPhone(null), render: () => <Example />, play: phonePlay };
export const DesignLanguageDesktop: Story = { ...ClassicDesktop, beforeEach: setUpLook('') };
export const DesignLanguagePhone: Story = { ...ClassicPhone, beforeEach: setUpPhone('') };

/** The default look centres the bar on the window and keeps its own corners, border and shadow. */
export const DefaultLook: Story = {
  beforeEach: setUpLook('default'),
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByTestId('ActionBar_Container');
    const width = Math.min(880, innerWidth - 32);
    await expect(bar).toHaveStyle({
      bottom: '24px',
      left: `${(innerWidth - width) / 2}px`,
      width: `${width}px`,
      borderTopWidth: '1px',
      borderTopStyle: 'solid',
    });
    await expect(getComputedStyle(bar).boxShadow).toContain('0px 1px 3px 0px');
    await expect(canvas.getByText('Changes ready')).toHaveStyle({ fontWeight: '500' });
    await expect(canvas.getByRole('button', { name: 'Publish' })).toHaveStyle({ minHeight: '36px' });
  },
};

/** A host with layers of its own moves the bar between them. */
export const HostLayer: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const property = '--vgk-action-bar-z-index';
    const bar = within(canvasElement).getByTestId('ActionBar_Container');
    await expect(bar).toHaveStyle({ zIndex: '9' });
    document.body.style.setProperty(property, '900');
    try {
      await expect(bar).toHaveStyle({ zIndex: '900' });
    } finally {
      document.body.style.removeProperty(property);
    }
  },
};
