import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  DISCREPANCY_LOCATION_VALUE_NOT_SET_YET_TEXT,
  Discrepancy,
  DiscrepancyDivergencyType,
  type DiscrepancyProps,
  DiscrepancySelectionType,
  DiscrepancyServiceAreaType,
  isEmptyDiscrepancyLabel,
} from './Discrepancy';

const COMPANY_OBJECT_TYPE = 'App_Domain_Common_Entities_Company_Company';

const renderDiscrepancy = (props: Partial<DiscrepancyProps> = {}) =>
  render(
    <Discrepancy
      onSelection={() => {}}
      locationLabel="Current profile"
      directoryLabel="Google Business Profile"
      divergency={{}}
      checkServiceAreasOutsideCountry={() => Promise.resolve(false)}
      {...props}
    />,
  );

const radios = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

describe('Discrepancy', () => {
  test('renders without a divergency type', () => {
    const { container } = renderDiscrepancy();

    expect(radios(container)).toHaveLength(0);
  });
});

describe("Discrepancy — empty 'Current profile' side (no profile round yet)", () => {
  test("shows the 'not set yet' placeholder on the location side when it has no data to compare", async () => {
    renderDiscrepancy({
      divergency: {
        type: DiscrepancyDivergencyType.COMPANY,
        dataOnLocation: { doingBusinessAsName: '', objectType: COMPANY_OBJECT_TYPE },
        dataOnDirectory: { doingBusinessAsName: "John's Coffee Shop", objectType: COMPANY_OBJECT_TYPE },
      },
    });

    expect(await screen.findByText(DISCREPANCY_LOCATION_VALUE_NOT_SET_YET_TEXT)).toBeInTheDocument();
  });

  test('keeps the diff render when the location side has data', async () => {
    renderDiscrepancy({
      divergency: {
        type: DiscrepancyDivergencyType.COMPANY,
        dataOnLocation: { doingBusinessAsName: "John's Coffee Shop", objectType: COMPANY_OBJECT_TYPE },
        dataOnDirectory: { doingBusinessAsName: 'Johns Coffee Shop', objectType: COMPANY_OBJECT_TYPE },
      },
    });

    expect(screen.queryByText(DISCREPANCY_LOCATION_VALUE_NOT_SET_YET_TEXT)).not.toBeInTheDocument();
    expect(await screen.findAllByText(/Coffee Shop/)).not.toHaveLength(0);
  });
});

describe('isEmptyDiscrepancyLabel', () => {
  test.each([
    ['null', null, true],
    ['undefined', undefined, true],
    ['an empty string', '', true],
    ['a whitespace-only string', '   ', true],
    ['a non-empty string', 'With physical location', false],
    // biome-ignore lint/correctness/useJsxKeyInIterable: test-table rows, never rendered as a list
    ['an element with no children', React.createElement('div'), true],
    ['an element with an empty children array', React.createElement('div', null, []), true],
    ['an element with actual children', React.createElement('div', null, 'some text'), false],
    // a component renders its content from its own props, so having no children says nothing about it
    // biome-ignore lint/correctness/useJsxKeyInIterable: test-table rows, never rendered as a list
    ['a component element without children', React.createElement(() => null), false],
  ] as const)('%s -> %s', (_label, labelText, expected) => {
    expect(isEmptyDiscrepancyLabel(labelText as React.ReactNode)).toBe(expected);
  });

  test('DiscrepancySelectionType.LOCATION stays the option value Discrepancy.tsx checks against', () => {
    expect(DiscrepancySelectionType.LOCATION).toBe('location');
  });
});

describe('Discrepancy service areas', () => {
  const OUTSIDE_COUNTRY_NOTICE = /include locations outside of your country/;
  const serviceAreas = (name: string) => ({ elements: [{ serviceAreaId: 1, serviceArea: { name } }] });
  const divergency = {
    type: DiscrepancyDivergencyType.LOCATIONSERVICEAREAS,
    dataOnLocation: serviceAreas('Berlin'),
    dataOnDirectory: serviceAreas('Paris'),
  };

  test('asks the host with the directory service areas and keeps both options enabled when they are inside the country', async () => {
    const check = vi.fn(() => Promise.resolve(false));
    const { container } = renderDiscrepancy({ divergency, checkServiceAreasOutsideCountry: check });

    await waitFor(() => expect(radios(container)).toHaveLength(2));
    expect(check).toHaveBeenCalledWith(divergency.dataOnDirectory);
    expect(radios(container).map((radio) => radio.disabled)).toEqual([false, false]);
    await waitFor(() => expect(screen.queryByText(OUTSIDE_COUNTRY_NOTICE)).not.toBeInTheDocument());
  });

  test('disables the directory option and shows the notice when areas lie outside the country', async () => {
    const { container } = renderDiscrepancy({
      divergency,
      checkServiceAreasOutsideCountry: () => Promise.resolve(true),
    });

    await waitFor(() => expect(radios(container)).toHaveLength(2));
    expect(radios(container).map((radio) => radio.disabled)).toEqual([false, true]);
    expect(await screen.findByText(OUTSIDE_COUNTRY_NOTICE)).toBeInTheDocument();
  });

  test('shows no options when the check fails', async () => {
    const check = vi.fn(() => Promise.reject(new Error('failed')));
    const { container } = renderDiscrepancy({ divergency, checkServiceAreasOutsideCountry: check });

    await waitFor(() => expect(check).toHaveBeenCalled());
    await Promise.resolve();
    expect(radios(container)).toHaveLength(0);
  });
});

describe('Discrepancy business type', () => {
  const YEXT_WARNING = /a few directories will still display your address/;
  const GOOGLE_WARNING = /Google will initiate a new verification process/;
  const divergency = {
    type: DiscrepancyDivergencyType.BUSINESSTYPE,
    dataOnLocation: { type: DiscrepancyServiceAreaType.CUSTOMER_AND_BUSINESS_LOCATION },
    dataOnDirectory: { type: DiscrepancyServiceAreaType.CUSTOMER_LOCATION_ONLY },
  };
  const hostWindow = window as unknown as {
    TranslationsData?: Record<string, string>;
    translationsWritingStyle?: 'personal' | 'impersonal';
  };

  afterEach(() => {
    delete hostWindow.TranslationsData;
    delete hostWindow.translationsWritingStyle;
  });

  test('warns about Yext when the directory hides an address already published to Yext', () => {
    const onSelection = vi.fn();
    const { container } = renderDiscrepancy({
      divergency,
      onSelection,
      yextPublishedBusinessType: DiscrepancyServiceAreaType.CUSTOMER_AND_BUSINESS_LOCATION,
    });

    fireEvent.click(radios(container)[1]);

    expect(onSelection).toHaveBeenCalledWith(DiscrepancySelectionType.DIRECTORY);
    expect(screen.getByText(YEXT_WARNING)).toBeInTheDocument();
  });

  test('warns about the Google verification when the location shows an address Google has hidden', () => {
    const { container } = renderDiscrepancy({
      divergency,
      googlePublishedBusinessType: DiscrepancyServiceAreaType.CUSTOMER_LOCATION_ONLY,
    });

    fireEvent.click(radios(container)[0]);

    expect(screen.getByText(GOOGLE_WARNING)).toBeInTheDocument();
  });

  test('shows no warning without published business types', async () => {
    const { container } = renderDiscrepancy({ divergency });

    fireEvent.click(radios(container)[1]);
    fireEvent.click(radios(container)[0]);

    await waitFor(() => {
      expect(screen.queryByText(YEXT_WARNING)).not.toBeInTheDocument();
      expect(screen.queryByText(GOOGLE_WARNING)).not.toBeInTheDocument();
    });
  });

  test.each([
    ['personal', undefined, 'Mit Standort'],
    ['impersonal', 'impersonal', 'Mit Standort (Sie)'],
  ] as const)('labels the business types in the %s wording', (_label, writingStyle, expected) => {
    hostWindow.TranslationsData = {
      'With physical location': 'Mit Standort',
      'With physical location_impersonal': 'Mit Standort (Sie)',
    };
    if (writingStyle) hostWindow.translationsWritingStyle = writingStyle;

    renderDiscrepancy({ divergency });

    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
