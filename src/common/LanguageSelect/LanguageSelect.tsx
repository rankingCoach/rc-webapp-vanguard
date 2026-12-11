import { LanguageOptionsContext, useLanguageOptions } from '@common/LanguageSelect/use-language-options';
import { FormConfigElement } from '@custom-hooks/useFormConfig';
import { FlagAdornment } from '@vanguard/FlagAdornment/FlagAdornment';
import { Select } from '@vanguard/Select/Select';
import React from 'react';

export interface LanguageSelectProps {
  /** Which languages to offer — an ISO 639-1 allow-list, or the project's country+language locales. */
  languages: LanguageOptionsContext;
  /** The stored option value: a bare language code, or the composite `"{countryId} {languageCode}"`. */
  value?: string;
  onChange: (selectedValue: string) => void;
  label: string;
  labelType?: 'floating' | 'static' | 'outer' | 'hidden';
  required?: boolean;
  disabled?: boolean;
  formconfig?: FormConfigElement;
  className?: string;
  testId?: string;
}

/**
 * The app's language dropdown. Owns the two things every language select had re-derived on its own: the option
 * titles (a localized country name plus the language code for a locale, the language's English name for a bare
 * code) and the flag adornment array, which Vanguard indexes by the option key rather than by value.
 */
export const LanguageSelect = (props: LanguageSelectProps) => {
  const {
    languages,
    value,
    onChange,
    label,
    labelType = 'floating',
    required = false,
    disabled = false,
    formconfig,
    className,
    testId,
  } = props;

  const languageOptions = useLanguageOptions(languages);
  const hasFlags = languageOptions.some((languageOption) => !!languageOption.countryShortCode);

  return (
    <Select
      className={className}
      testId={testId}
      formconfig={formconfig}
      options={languageOptions}
      required={required}
      disabled={disabled}
      label={label}
      labelType={labelType}
      value={value}
      adornment={
        hasFlags
          ? languageOptions.map((languageOption) => (
              <FlagAdornment key={languageOption.key} countryCode={languageOption.countryShortCode} />
            ))
          : undefined
      }
      onChange={(selectedLanguageEvent) => {
        onChange(selectedLanguageEvent.target.value);
      }}
    />
  );
};
