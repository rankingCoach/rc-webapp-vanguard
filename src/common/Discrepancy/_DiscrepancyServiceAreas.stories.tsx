import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { Discrepancy, DiscrepancyDivergencyType, type DiscrepancyProps } from './Discrepancy';

type HostServiceAreas = {
  objectType: string | null;
  elements?: { serviceAreaId: number; serviceArea: { name: string; countryCode: string } }[];
};

const directoryAreas: HostServiceAreas = {
  objectType: 'LocationServiceAreas',
  elements: [{ serviceAreaId: 1, serviceArea: { name: 'Paris', countryCode: 'FR' } }],
};

const check = fn(async (areas?: HostServiceAreas) =>
  areas?.elements?.some(({ serviceArea }) => serviceArea.countryCode !== 'DE') ?? false,
);

const hostProps: DiscrepancyProps<HostServiceAreas> = {
  locationLabel: 'Current profile',
  directoryLabel: 'Google Business Profile',
  divergency: { type: DiscrepancyDivergencyType.LOCATIONSERVICEAREAS, dataOnDirectory: directoryAreas },
  checkServiceAreasOutsideCountry: check,
  onSelection: () => {},
};

const meta = { title: 'Vanguard/Discrepancy/Service areas', component: Discrepancy } satisfies Meta<typeof Discrepancy>;
export default meta;

export const HostServiceAreaModel: StoryObj<typeof meta> = {
  args: hostProps,
  render: () => <Discrepancy {...hostProps} />,
  play: async ({ canvasElement }) => {
    await waitFor(async () => {
      const [location, directory] = within(canvasElement).getAllByRole('radio');
      await expect(location).toBeEnabled();
      await expect(directory).toBeDisabled();
    });
    await expect(check.mock.calls[0]?.[0]).toBe(directoryAreas);
  },
};
