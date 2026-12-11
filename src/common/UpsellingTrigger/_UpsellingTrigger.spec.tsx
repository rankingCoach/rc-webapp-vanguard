import { appScreen, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { UpsellingTrigger } from './UpsellingTrigger';

describe('UpsellingTrigger component tests', () => {
  test('should render product title and description', async () => {
    const title = 'Get more engagement and increase your budget';
    const productName = 'rankingcoach';
    const description = `Increase your budget by upgrading to <b>${productName}</b>. With a higher budget, your ads will be displayed and clicked more often and you will get more visitors on your website.`;

    render(<UpsellingTrigger productName={productName} onclick={() => {}} />);

    const titleEl = await appScreen.findByTestId('title');
    expect(titleEl.innerHTML).toBe(title);

    const descriptionEl = await appScreen.findByTestId('description');
    expect(descriptionEl.innerHTML).toBe(description);
  });
});
