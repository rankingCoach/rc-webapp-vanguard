/**
 * GATED consumer fixture, default entry: Tooltip and Autocomplete compound parts (arch stream gap 1). Autocomplete's
 * statics leave its props unchanged; Tooltip is a parts-only object; both compose as a consumer would write them.
 */
import { Autocomplete, type AutocompleteProps } from '@rankingcoach/vanguard/Autocomplete';
import { Tooltip } from '@rankingcoach/vanguard/Tooltip';
import type React from 'react';
import { memo } from 'react';
import type { Equal, Expect } from './_helpers';

const MemoAutocomplete = memo(Autocomplete);

export type APartsChecks = [
  Expect<Equal<React.ComponentProps<typeof Autocomplete>, AutocompleteProps>>,
  Expect<Equal<React.ComponentProps<typeof MemoAutocomplete>, AutocompleteProps>>,
];

export const APartsUsage = ({ open }: { open: boolean }) => (
  <>
    <Tooltip.Root open={open} placement="top">
      <Tooltip.Trigger render={<a href="#tip" className="t" />}>{'Hover me'}</Tooltip.Trigger>
      <Tooltip.Popup className="surface">
        {'Tip'}
        <Tooltip.Arrow />
      </Tooltip.Popup>
    </Tooltip.Root>
    <Autocomplete.Root options={['Apple', 'Banana']} onChange={(_event, value) => value}>
      <Autocomplete.Input render={(params) => <input id={params.id} disabled={params.disabled} />} />
      <Autocomplete.Listbox className="lb" />
      <Autocomplete.Option
        render={(props, option) => (
          <li {...props} key={String(option)}>
            {String(option)}
          </li>
        )}
      />
    </Autocomplete.Root>
    {/* @ts-expect-error [Autocomplete.Input.render] is required */}
    <Autocomplete.Input />
    {/* @ts-expect-error [Tooltip.Root.open] boolean only */}
    <Tooltip.Root open="yes">{null}</Tooltip.Root>
  </>
);
