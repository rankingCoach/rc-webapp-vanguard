import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { SearchInput, SearchInputProps, type SearchInputSuggestion } from './SearchInput';
import styles from './SearchInput.module.scss';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/SearchInput',
    component: SearchInput,
    extra: {
      ...disableControls([]),
    },
    opts: {
      withRedux: true,
    },
  }),
};

/**
 * We create the story type referencing its component
 */
// rc-webapp's suggestion model also carries the description the story finds a suggestion by
type StorySuggestion = SearchInputSuggestion & { description?: string };

type Story = StoryObj<SearchInputProps<StorySuggestion>>;

export const SearchInputStory: Story = {
  args: {
    placeholder: 'Search for something...',
    suggestions: [],
    isLoading: false,
    onSearchChange: fn(),
    searchBusinessCallback: fn(),
    onSuggestionClick: fn(),
    renderEmptyState: () => <div>No input provided</div>,
    renderNoSuggestionsState: () => <div>No suggestions found</div>,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // Interact with the search input field
    const searchInput = canvas.getByPlaceholderText('Search for something...');
    await userEvent.type(searchInput, 'Domino');

    // Simulate user interaction and assertions
    await expect(searchInput).toHaveValue('Domino');

    // Simulate selecting a suggestion (if suggestions were provided)
    if (args.suggestions?.length) {
      const firstSuggestion = canvas.getByText(args.suggestions[0].description ?? '');
      await userEvent.click(firstSuggestion);
      await expect(args.onSuggestionClick).toHaveBeenCalledWith(args.suggestions[0]);
    }
  },
};

/**
 * Empty State Story
 */
export const SearchInputEmptyStateStory: Story = {
  args: {
    placeholder: 'Search for something...',
    suggestions: [],
    isLoading: false,
    onSearchChange: fn(),
    searchBusinessCallback: fn(),
    renderEmptyState: () => <div>No input provided</div>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Interact with the input to trigger empty state
    const searchInput = canvas.getByPlaceholderText('Search for something...');
    await expect(searchInput).toBeVisible();
  },
};

/**
 * Loading State Story
 */
export const SearchInputLoadingStateStory: Story = {
  args: {
    placeholder: 'Search for something...',
    suggestions: [],
    isLoading: true, // Indicating loading state
    onSearchChange: fn(),
    searchBusinessCallback: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Interact with the input
    const searchInput = canvas.getByPlaceholderText('Search for something...');
    await userEvent.type(searchInput, 'Domino');
    await waitFor(() => expect(canvasElement.querySelector('.loader-spinner')).toBeVisible(), { timeout: 5000 });
  },
};

/**
 * Suggestions Shown Story
 */
export const SearchInputSuggestionsShownStory: Story = {
  args: {
    placeholder: 'Search for something...',
    suggestions: [
      {
        description: "Domino's Pizza - London - High Holborn",
        structuredFormatting: {
          mainText: "Domino's Pizza",
          secondaryText: 'London - High Holborn',
          objectType:
            'App\\Domain\\Presence\\Entities\\ListingServices\\Google\\Places\\GooglePlacesAutocompleteResult\\StructuredFormatting',
        },
        objectType: 'App\\Domain\\Presence\\Entities\\ListingServices\\Google\\Places\\GooglePlacesAutocompleteResult',
      },
      {
        description: 'Marvel Comics',
        structuredFormatting: {
          mainText: 'Marvel Comics',
          secondaryText: 'New York',
          objectType:
            'App\\Domain\\Presence\\Entities\\ListingServices\\Google\\Places\\GooglePlacesAutocompleteResult\\StructuredFormatting',
        },
        objectType: 'App\\Domain\\Presence\\Entities\\ListingServices\\Google\\Places\\GooglePlacesAutocompleteResult',
      },
    ],
    isLoading: false,
    onSearchChange: fn(),
    searchBusinessCallback: fn(),
    onSuggestionClick: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // Interact with the input
    const searchInput = canvas.getByPlaceholderText('Search for something...');
    await userEvent.type(searchInput, 'Domino');

    // Check if suggestions are displayed: each shows its place name (structuredFormatting.mainText)
    await waitFor(() =>
      expect(canvas.getByText(args.suggestions?.[0].structuredFormatting?.mainText ?? '')).toBeVisible(),
    );
    await expect(canvas.getByText(args.suggestions?.[1].structuredFormatting?.mainText ?? '')).toBeVisible();

    // Simulate clicking a suggestion
    const firstSuggestion = canvas.getByText(args.suggestions?.[0].structuredFormatting?.mainText ?? '');
    await userEvent.click(firstSuggestion);
    await expect(args.onSuggestionClick).toHaveBeenCalledWith(args.suggestions?.[0]);
  },
};

/**
 * No Suggestions Found Story
 */
export const SearchInputNoSuggestionsFoundStory: Story = {
  args: {
    placeholder: 'Search for something...',
    suggestions: [],
    isLoading: false,
    onSearchChange: fn(),
    searchBusinessCallback: fn(),
    renderNoSuggestionsState: () => <div>No suggestions found</div>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Interact with the input
    const searchInput = canvas.getByPlaceholderText('Search for something...');
    await userEvent.type(searchInput, 'Domino');

    // Check if "No suggestions found" is displayed
    await waitFor(() => expect(canvas.getByText('No suggestions found')).toBeVisible());
  },
};

export const HostlessSuggestionPaint: Story = {
  args: SearchInputSuggestionsShownStory.args,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement, args }) => {
    const { userEvent: browser } = await import('vitest/browser');
    const canvas = within(canvasElement);
    const input = canvas.getByPlaceholderText(args.placeholder!);
    await userEvent.type(input, 'Domino');
    const suggestion = await canvas.findByText("Domino's Pizza");
    const shell = input.closest<HTMLElement>(`.${styles.searchInput}`)!;
    const dropdown = suggestion.closest<HTMLElement>(`.${styles.suggestionsDropdown}`)!;
    const row = suggestion.closest<HTMLElement>(`.${styles.suggestionItem}`)!;
    row.style.transition = 'none';
    await browser.hover(row);

    const paint = readPresetStyles(() => ({
      shell: getComputedStyle(shell).backgroundColor,
      dropdown: getComputedStyle(dropdown).backgroundColor,
      divider: getComputedStyle(shell.querySelector('fieldset')!).borderBottomWidth,
      edge: getComputedStyle(dropdown).borderLeftWidth,
      highlight: getComputedStyle(row).backgroundColor,
    }));
    for (const [result, surface, tint] of [
      [paint.defaultLookLight, 'oklch(1 0 0)', 'oklch(0.97 0 0)'],
      [paint.defaultLookDark, 'oklch(0.205 0 0)', 'oklch(0.269 0 0)'],
    ] as const) {
      expect.soft(result.shell).toBe(surface);
      expect.soft(result.dropdown).toBe(surface);
      expect.soft(result.divider).toBe('2px');
      expect.soft(result.edge).toBe('1px');
      expect.soft(result.highlight).toBe(tint);
    }
  },
};
