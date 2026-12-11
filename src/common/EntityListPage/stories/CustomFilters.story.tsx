import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import React, { useMemo, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.customFilters';

type PanelProps = {
  activeOnly: boolean;
  onActiveOnlyChange: (v: boolean) => void;
};

const FiltersPanel = ({ activeOnly, onActiveOnlyChange }: PanelProps) => (
  <div style={{ display: 'flex', gap: 12, flexDirection: 'column' }}>
    <CheckBox
      label="Active campaigns only"
      checked={activeOnly}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => onActiveOnlyChange(e.target.checked)}
    />
  </div>
);

const Host = () => {
  const [activeOnly, setActiveOnly] = useState(false);
  const staticArgs = useMemo(() => (activeOnly ? { filters: "status eq 'ACTIVE'" } : undefined), [activeOnly]);
  return (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      configOverrides={{ staticArgs }}
      pageProps={{ filters: <FiltersPanel activeOnly={activeOnly} onActiveOnlyChange={setActiveOnly} /> }}
    />
  );
};

export const CustomFilters: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Pass any node to the `filters` prop and it lands inside the toolbar's collapsible filters panel — toggled by the *Filters* button. Wire each input back to `config.staticArgs` to AND your custom filter into the query. Here a single *Active only* checkbox narrows the dataset.",
      },
    },
  },
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);

    const filtersToggle = canvas.getByRole('button', { name: /^filters$/i });
    await userEvent.click(filtersToggle);

    const labelText = await canvas.findByText(/active campaigns only/i, undefined, { timeout: 2500 });
    const labelEl = labelText.closest('label') ?? labelText.parentElement;
    expect(labelEl).not.toBeNull();
    await userEvent.click(labelEl!);

    await waitFor(
      async () => {
        const pausedChips = canvas.queryAllByText(/^paused$/i);
        expect(pausedChips.length).toBe(0);
      },
      { timeout: 2500 },
    );
  },
};
