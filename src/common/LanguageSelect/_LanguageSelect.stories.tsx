import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { LanguageSelect } from './LanguageSelect';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/LanguageSelect',
    component: LanguageSelect,
    opts: {
      withRedux: true,
    },
  }),
};

type Story = StoryObj<typeof LanguageSelect>;

/**
 * The allow-list context: the caller names the languages its feature supports, identified by language alone.
 */
export const SupportedLanguageCodes: Story = {
  args: {
    languages: { supportedLanguageCodes: ['de', 'en', 'fr', 'it', 'es', 'nl', 'pl', 'tr'] },
    label: 'Project language',
    value: 'de',
    required: true,
    onChange: fn(),
  },
};

/**
 * The project-locales context: one entry per country+language pair, each with its country flag, and the
 * composite `"{countryId} {languageCode}"` as the option value.
 */
export const ProjectLocales: Story = {
  args: {
    languages: {
      projectLocales: [
        {
          languageCode: 'de',
          countryId: 1,
          countryShortCode: 'DE',
          country: {
            name: 'Germany',
            objectType: 'App\\Domain\\Common\\Entities\\PoliticalEntities\\Countries\\Country',
          },
          objectType: 'App\\Domain\\Common\\Entities\\Locales\\Locale',
        },
        {
          languageCode: 'de',
          countryId: 2,
          countryShortCode: 'AT',
          country: {
            name: 'Austria',
            objectType: 'App\\Domain\\Common\\Entities\\PoliticalEntities\\Countries\\Country',
          },
          objectType: 'App\\Domain\\Common\\Entities\\Locales\\Locale',
        },
        {
          languageCode: 'en',
          countryId: 15,
          countryShortCode: 'GB',
          country: {
            name: 'United Kingdom',
            objectType: 'App\\Domain\\Common\\Entities\\PoliticalEntities\\Countries\\Country',
          },
          objectType: 'App\\Domain\\Common\\Entities\\Locales\\Locale',
        },
      ],
    },
    label: 'Interface language',
    labelType: 'outer',
    value: '1 de',
    required: true,
    onChange: fn(),
  },
};

const expectLabel = async (canvasElement: HTMLElement, label: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getAllByText(label)[0]).toBeVisible(), { timeout: 5000 });
};

SupportedLanguageCodes.play = ({ canvasElement }) => expectLabel(canvasElement, 'Project language');
ProjectLocales.play = ({ canvasElement }) => expectLabel(canvasElement, 'Interface language');

export const Disabled: Story = {
  args: {
    languages: { supportedLanguageCodes: ['de', 'en', 'fr'] },
    label: 'Project language',
    value: 'de',
    disabled: true,
    onChange: fn(),
  },
  play: ({ canvasElement }) => expectLabel(canvasElement, 'Project language'),
};

export const NoValueSelected: Story = {
  args: {
    languages: { supportedLanguageCodes: ['de', 'en', 'fr', 'it', 'es'] },
    label: 'Project language',
    required: true,
    onChange: fn(),
  },
  play: ({ canvasElement }) => expectLabel(canvasElement, 'Project language'),
};

/** Many languages: the dropdown has to scroll. */
export const LongLanguageList: Story = {
  args: {
    languages: {
      supportedLanguageCodes: [
        'bg',
        'cs',
        'da',
        'de',
        'el',
        'en',
        'es',
        'et',
        'fi',
        'fr',
        'hr',
        'hu',
        'it',
        'lt',
        'lv',
        'nl',
        'no',
        'pl',
        'pt',
        'ro',
        'ru',
        'sk',
        'sl',
        'sv',
        'tr',
        'uk',
      ],
    },
    label: 'Project language',
    value: 'hr',
    onChange: fn(),
  },
  play: ({ canvasElement }) => expectLabel(canvasElement, 'Project language'),
};
