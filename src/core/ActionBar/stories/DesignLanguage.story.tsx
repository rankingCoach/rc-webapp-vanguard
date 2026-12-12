import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { page } from '@test-utils/storybook-browser-events';
import { ActionBar } from '../ActionBar';
import type { Story } from './_ActionBar.default';

const contentLeft = '--dl-content-left';
const contentWidth = '--dl-content-width';

const setUpDesignLanguage = () => {
  const { body, documentElement } = document;
  const previousAttribute = body.getAttribute('data-design-language');
  const previous = [contentLeft, contentWidth].map((property) => ({
    property,
    value: documentElement.style.getPropertyValue(property),
    priority: documentElement.style.getPropertyPriority(property),
  }));
  for (const { property } of previous) documentElement.style.removeProperty(property);
  body.setAttribute('data-design-language', '');

  return () => {
    if (previousAttribute === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousAttribute);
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

export const DesignLanguageDesktop: Story = {
  beforeEach: setUpDesignLanguage,
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByTestId('ActionBar_Container');
    const message = canvas.getByTestId('ActionBarMessage_Container');
    const title = canvas.getByText('Changes ready');
    const description = canvas.getByText('Review and publish your updates.');
    const publish = canvas.getByRole('button', { name: 'Publish' });

    const defaultWidth = Math.min(880, innerWidth - 32);
    await expect(bar).toHaveStyle({
      bottom: '24px',
      left: `${(innerWidth - defaultWidth) / 2}px`,
      width: `${defaultWidth}px`,
      padding: '14px 16px 14px 20px',
    });
    await expect(message).toHaveStyle({ display: 'flex', flexDirection: 'row', gap: '16px' });
    await expect(title).toHaveStyle({ fontSize: '14px', lineHeight: '21px', fontWeight: '600' });
    await expect(description).toHaveStyle({ fontSize: '13px', lineHeight: '19px' });
    const messageInfo = message.querySelector<HTMLElement>('[data-slot="action-bar-message-info"]')!;
    const icon = await within(messageInfo).findByRole('figure');
    await expect(icon).toHaveStyle({ width: '20px', height: '20px' });
    await expect(icon.parentElement).toHaveStyle({ borderWidth: '0px', padding: '0px' });
    await expect(publish).toHaveStyle({ height: '40px' });

    document.documentElement.style.setProperty(contentLeft, '180px');
    document.documentElement.style.setProperty(contentWidth, '800px');
    await expect(bar).toHaveStyle({ left: '196px', width: '768px' });

    await userEvent.click(canvas.getByRole('button', { name: 'Hide action bar' }));
    await waitFor(() => expect(bar.getBoundingClientRect().top).toBeGreaterThanOrEqual(innerHeight - 0.1));
  },
};

export const DesignLanguagePhone: Story = {
  beforeEach: async () => {
    const restoreDesignLanguage = setUpDesignLanguage();
    const previous = { width: innerWidth, height: innerHeight };
    await page.viewport(390, 800);
    return async () => {
      restoreDesignLanguage();
      await page.viewport(previous.width, previous.height);
    };
  },
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByTestId('ActionBar_Container');
    const message = canvas.getByTestId('ActionBarMessage_Container');
    const description = canvas.getByText('Review and publish your updates.');
    const publish = canvas.getByRole('button', { name: 'Publish' });

    await expect(bar).toHaveStyle({ bottom: '16px', left: '16px', width: '358px' });
    await expect(message).toHaveStyle({ flexDirection: 'column', alignItems: 'stretch' });
    await expect(description.parentElement).toHaveStyle({ position: 'absolute', clipPath: 'inset(50%)' });
    await expect(publish).toHaveStyle({ height: '48px' });
    await expect(publish.getBoundingClientRect().width).toBeCloseTo(message.getBoundingClientRect().width, 0);
  },
};
