import {
  AutocompleteControl,
  type AutocompleteProps as CoreAutocompleteProps,
  type LegacyAutocompleteChangeHandler,
} from '../core/Autocomplete/Autocomplete';

export type AutocompleteProps = Omit<CoreAutocompleteProps, 'onValueChange'> & {
  onChange?: LegacyAutocompleteChangeHandler;
};

export const Autocomplete = ({ onChange, ...props }: AutocompleteProps) => (
  <AutocompleteControl {...props} onLegacyChange={onChange} />
);
