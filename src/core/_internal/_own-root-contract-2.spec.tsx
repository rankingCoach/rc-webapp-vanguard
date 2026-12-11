import { cleanupOverlaySpec } from '@test-utils/cleanup-overlay-spec';
import { appScreen, render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { Autocomplete } from '@vanguard/Autocomplete/Autocomplete';
import { DateRangeInput } from '@vanguard/DateRangeInput/DateRangeInput';
import { DateRangePicker } from '@vanguard/DateRangePicker/DateRangePicker';
import { DropdownMenu } from '@vanguard/DropdownMenu/DropdownMenu';
import { SearchableSelect } from '@vanguard/SearchableSelect/SearchableSelect';
import { Select } from '@vanguard/Select/Select';
import { TimePicker } from '@vanguard/TimePicker/TimePicker';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * UI SDK slot + state contract (arch stream gap 2, review rows 5-6), batch 5: the pickers and selects that render
 * their own root. Root = bare component name; data-open / data-disabled where the component owns that state.
 */
afterEach(cleanupOverlaySpec);

const AnyAutocomplete = Autocomplete as React.ElementType;
const AnySearchableSelect = SearchableSelect as React.ElementType;
const AnyTimePicker = TimePicker as React.ElementType;
const AnyDateRangeInput = DateRangeInput as React.ElementType;

describe('own-root slots and state, batch 5', () => {
  it('Select, Autocomplete, SearchableSelect, TimePicker and DateRangeInput name their root', () => {
    const select = render(<Select options={[]} disabled />);
    const selectRoot = select.container.querySelector('[data-slot="select"]');
    expect(selectRoot).not.toBeNull();
    expect(selectRoot?.getAttribute('data-disabled')).toBe('');
    select.unmount();
    const auto = render(<AnyAutocomplete options={[]} />);
    expect(auto.container.querySelector('[data-slot="autocomplete"]')).not.toBeNull();
    auto.unmount();
    const searchable = render(<AnySearchableSelect options={[]} />);
    expect(searchable.container.querySelector('[data-slot="searchable-select"]')).not.toBeNull();
    searchable.unmount();
    const time = render(<AnyTimePicker label={'Time'} hourListType={'all'} />);
    expect(time.container.querySelector('[data-slot="time-picker"]')).not.toBeNull();
    time.unmount();
    const range = render(
      <AnyDateRangeInput inputFormatter={{ formatFn: (v: string) => v, reverseFormatFn: (v: string) => v }} />,
    );
    expect(range.container.querySelector('[data-slot="date-range-input"]')).not.toBeNull();
  });

  it('DropdownMenu: root slot, data-open follows isOpen, the arrow names its part', () => {
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    const view = render(
      <DropdownMenu
        anchorEl={{ current: anchor }}
        isOpen
        toggleIsOpen={() => undefined}
        items={[{ text: 'One' } as never]}
      />,
    );
    const root = view.container.querySelector('[data-slot="dropdown-menu"]') as HTMLElement;
    expect(root.getAttribute('data-open')).toBe('');
    expect(document.querySelector('[data-slot="dropdown-menu-arrow"]')).not.toBeNull();
    view.rerender(
      <DropdownMenu
        anchorEl={{ current: anchor }}
        isOpen={false}
        toggleIsOpen={() => undefined}
        items={[{ text: 'One' } as never]}
      />,
    );
    expect(root.hasAttribute('data-open')).toBe(false);
    anchor.remove();
  });

  it('DateRangePicker: root slot, data-open while its popover is open', async () => {
    const view = render(<DateRangePicker testId={'drp'} onChange={() => undefined} />);
    const root = view.container.querySelector('[data-slot="date-range-picker"]') as HTMLElement;
    expect(root).not.toBeNull();
    expect(root.hasAttribute('data-open')).toBe(false);
    await userEvent.setup().click(appScreen.getByTestId('drp-left-reference-container'));
    expect(root.getAttribute('data-open')).toBe('');
  });
});
