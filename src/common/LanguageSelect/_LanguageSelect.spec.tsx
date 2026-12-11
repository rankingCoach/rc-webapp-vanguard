import { appScreen, render } from '@test-utils/test-utils';
import { userEvent } from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { LanguageSelect } from './LanguageSelect';

const countryObjectType = 'App\\Domain\\Common\\Entities\\PoliticalEntities\\Countries\\Country';
const localeObjectType = 'App\\Domain\\Common\\Entities\\Locales\\Locale';

describe('LanguageSelect component tests', () => {
  test('should title a supported language code with its english name and emit the bare code', async () => {
    const onChange = vi.fn();
    render(
      <LanguageSelect
        languages={{ supportedLanguageCodes: ['de', 'nl'] }}
        label={'Project language'}
        value={'de'}
        onChange={onChange}
      />,
    );

    await userEvent.click(appScreen.getByRole('combobox'));
    await userEvent.click(await appScreen.findByText('Dutch'));

    expect(onChange).toHaveBeenCalledWith('nl');
  });

  test('should title a project locale with its country and emit the countryId + languageCode pair', async () => {
    const onChange = vi.fn();
    render(
      <LanguageSelect
        languages={{
          projectLocales: [
            {
              languageCode: 'de',
              countryId: 1,
              countryShortCode: 'DE',
              country: { name: 'Germany', objectType: countryObjectType },
              objectType: localeObjectType,
            },
            {
              languageCode: 'de',
              countryId: 2,
              countryShortCode: 'AT',
              country: { name: 'Austria', objectType: countryObjectType },
              objectType: localeObjectType,
            },
          ],
        }}
        label={'Interface language'}
        value={'1 de'}
        onChange={onChange}
      />,
    );

    await userEvent.click(appScreen.getByRole('combobox'));
    await userEvent.click(await appScreen.findByText('Austria (DE)'));

    expect(onChange).toHaveBeenCalledWith('2 de');
  });
});
