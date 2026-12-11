import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BUSINESS_LOGO_PICKER_PAGE_SIZE, BusinessLogoPicker, type BusinessLogoPickerProps } from './BusinessLogoPicker';

type TestLogo = { fileId: string; fileName?: string; previewToken?: string };

const buildLogo = (fileId: string, overrides: Partial<TestLogo> = {}): TestLogo => ({
  fileId,
  fileName: `${fileId}.png`,
  previewToken: `token-${fileId}`,
  ...overrides,
});

const renderPicker = (props: Partial<BusinessLogoPickerProps<TestLogo>> = {}) =>
  render(
    <BusinessLogoPicker<TestLogo>
      getPreviewImageSrc={(logo) => (logo.previewToken ? `/preview/${logo.previewToken}` : undefined)}
      onRetry={() => {}}
      requestedLogoCount={BUSINESS_LOGO_PICKER_PAGE_SIZE}
      onShowMore={() => {}}
      onLogoChosen={() => {}}
      close={() => {}}
      {...props}
    />,
  );

describe('BusinessLogoPicker', () => {
  test('hands the chosen logo back — the caller opens the editor on it', async () => {
    const user = userEvent.setup();
    const chosenLogo = buildLogo('alpha');
    let handedBack: TestLogo | null = null;

    renderPicker({ logos: [chosenLogo, buildLogo('beta')], onLogoChosen: (logo) => (handedBack = logo) });

    await user.click(screen.getAllByRole('button', { name: 'Use this logo' })[0]);
    expect(handedBack).toBe(chosenLogo);
  });

  test('names each tile by its file name, so one logo is distinguishable from another', () => {
    renderPicker({ logos: [buildLogo('alpha'), buildLogo('beta')] });

    expect(screen.getByAltText('alpha.png')).toBeInTheDocument();
    expect(screen.getByAltText('beta.png')).toBeInTheDocument();
  });

  test('leaves out a logo with no preview — a tile with no bytes only fails once it is clicked', () => {
    renderPicker({ logos: [buildLogo('alpha'), buildLogo('tokenless', { previewToken: undefined })] });

    expect(screen.getAllByRole('button', { name: 'Use this logo' })).toHaveLength(1);
    expect(screen.getByAltText('alpha.png')).toBeInTheDocument();
  });

  test('shows skeleton tiles while loading, and no empty state', () => {
    renderPicker({ isLoading: true });

    expect(screen.queryByText(/You have no logos yet/)).toBeNull();
    expect(screen.queryByTestId('businessLogoPickerGrid')).toBeNull();
  });

  test('reports a FAILED request as a failure, never as an empty collection', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    renderPicker({ isError: true, onRetry });

    // "You have no logos yet" for a network error would send the customer off to upload a logo they own.
    expect(screen.getByText('Could not load your logos.')).toBeInTheDocument();
    expect(screen.queryByText(/You have no logos yet/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  test('only promises a generator in the empty state when one is actually offered', () => {
    const { unmount } = renderPicker({ logos: [], onGenerateNewLogo: () => {} });
    expect(
      screen.getByText('You have no logos yet. Upload one in the Media Library, or generate one now.'),
    ).toBeInTheDocument();
    unmount();

    renderPicker({ logos: [] });
    expect(screen.getByText('You have no logos yet. Upload one in the Media Library.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Generate a new logo' })).toBeNull();
  });

  // The 24 → 48 arithmetic now lives in the host (rc-webapp container: `count + BUSINESS_LOGO_PICKER_PAGE_SIZE`).
  test('offers more logos only once a FULL page came back, and asks the host for more', async () => {
    const user = userEvent.setup();
    const onShowMore = vi.fn();

    renderPicker({
      logos: Array.from({ length: BUSINESS_LOGO_PICKER_PAGE_SIZE }, (_logo, index) => buildLogo(`logo-${index}`)),
      onShowMore,
    });

    await user.click(screen.getByTestId('showMoreLogos'));
    expect(onShowMore).toHaveBeenCalledTimes(1);
  });

  test('does not offer more logos on a partial page — there is nothing left to fetch', () => {
    renderPicker({ logos: [buildLogo('alpha'), buildLogo('beta')] });

    expect(screen.queryByTestId('showMoreLogos')).toBeNull();
  });
});

describe('BusinessLogoPicker writing style', () => {
  const hostWindow = window as unknown as {
    TranslationsData?: Record<string, string>;
    translationsWritingStyle?: 'personal' | 'impersonal';
  };

  afterEach(() => {
    delete hostWindow.TranslationsData;
    delete hostWindow.translationsWritingStyle;
  });

  test('names the tiles in the personal wording by default', () => {
    hostWindow.TranslationsData = {
      'Use this logo': 'Nimm dieses Logo',
      'Use this logo_impersonal': 'Dieses Logo nehmen',
    };

    renderPicker({ logos: [buildLogo('alpha')] });

    expect(screen.getByRole('button', { name: 'Nimm dieses Logo' })).toBeInTheDocument();
  });

  test("names the tiles in the host's impersonal wording", () => {
    hostWindow.TranslationsData = {
      'Use this logo': 'Nimm dieses Logo',
      'Use this logo_impersonal': 'Dieses Logo nehmen',
    };
    hostWindow.translationsWritingStyle = 'impersonal';

    renderPicker({ logos: [buildLogo('alpha')] });

    expect(screen.getByRole('button', { name: 'Dieses Logo nehmen' })).toBeInTheDocument();
  });
});
