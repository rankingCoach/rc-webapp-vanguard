import React from 'react';
import { render } from '@testing-library/react';
import { describe, test } from 'vitest';
import { screen, within } from '@testing-library/react';

import { AdPreview } from './AdPreview';

describe('AdPreview component tests', () => {
  test('should  render component with mandatory data', async () => {
    render(
      <AdPreview
        adProps={{ headline1: 'Headline1', headline2: 'Headline2', description1: 'description1', domain: 'domain' }}
      />,
    );

    const component = screen.getByTestId('ad-preview-component');
    await within(component).findByText('Ad');
    await within(component).findByText('·');
    await within(component).findByText('domain');
    await within(component).findByText('description1');
    await within(component).findByText('Headline1');
    await within(component).findByText('|');
    await within(component).findByText('Headline2');
  });

  test('should  render component with data', async () => {
    render(
      <AdPreview
        adProps={{
          headline1: 'Headline1',
          headline2: 'Headline2',
          headline3: 'Headline3',
          description1: 'description1',
          description2: 'description2',
          domain: 'domain',
          path1: 'path1',
          path2: 'path2',
        }}
        assetsProps={{
          localAddress: '362 East Main Street, 40507 Lexington, Kentucky, USA',
          assetsList: [
            {
              id: '1',
              type: 'call',
              data: { callPhoneNumber: '+1 859-309-3039' },
            },
            {
              id: '2',
              type: 'callout',
              data: { calloutText: 'Callout text 1' },
            },
            {
              id: '3',
              type: 'callout',
              data: { calloutText: 'Callout text 2' },
            },
            {
              id: '4',
              type: 'callout',
              data: { calloutText: 'Callout text 3' },
            },
            {
              id: '5',
              type: 'sitelink',
              data: {
                sitelinkText: 'First sitelink',
                sitelinkDescription: 'Sitelink description 1',
                sitelinkDescription2: 'Sitelink description 2',
              },
            },
            {
              id: '6',
              type: 'sitelink',
              data: {
                sitelinkText: 'Second sitelink',
                sitelinkDescription: 'Sitelink description 3',
                sitelinkDescription2: 'Sitelink description 4',
              },
            },
            {
              id: '8',
              type: 'location',
              data: { address: '362 East Main Street, 40507 Lexington, Kentucky, USA' },
            },
          ],
        }}
      />,
    );

    const component = screen.getByTestId('ad-preview-component');

    await within(component).findByText('Ad');
    await within(component).findByText('·');

    await within(component).findByText('domain');
    await within(component).findByText('description1');
    await within(component).findByText('description2');

    await within(component).findByText('Headline1');
    await within(component).findByText('Headline2');
    await within(component).findByText('Headline3');

    await within(component).findByText('› path1');
    await within(component).findByText('› path2');

    await within(component).findByText('+1 859-309-3039');
    await within(component).findByText('Callout text 1');
    await within(component).findAllByText('.');
    await within(component).findByText('Callout text 2');
    await within(component).findByText('Callout text 3');

    await within(component).findByText('362 East Main Street, 40507 Lexington, Kentucky, USA');

    await within(component).findByText('First sitelink');
    await within(component).findByText('Sitelink description 1');
    await within(component).findByText('Sitelink description 2');

    await within(component).findByText('Second sitelink');
    await within(component).findByText('Sitelink description 3');
    await within(component).findByText('Sitelink description 4');
  });
});
