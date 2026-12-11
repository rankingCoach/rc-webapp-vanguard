import styles from './SearchInput.module.scss';
import { SearchInputLoader } from '@common/SearchInput/SearchInputLoader/SearchInputLoader';
import { w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { AvatarIconMap } from '@vanguard/Avatar';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input } from '@vanguard/Input/Input';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { useState } from 'react';

/** The fields read from rc-webapp's `GooglePlacesAutocompleteResult` model (structural, so the model is assignable). */
export type SearchInputSuggestion = {
  objectType?: string | null;
  type?: string;
  structuredFormatting?: { objectType?: string | null; mainText?: string; secondaryText?: string };
};

export interface SearchInputProps<TSuggestion extends SearchInputSuggestion = SearchInputSuggestion> {
  placeholder?: string;
  suggestions?: TSuggestion[];
  isLoading?: boolean;
  onSearchChange: (value: string) => void;
  searchBusinessCallback: (value: string) => void;
  onSuggestionClick: (suggestion: TSuggestion) => void;
  renderEmptyState?: () => React.ReactNode;
  renderNoSuggestionsState?: () => React.ReactNode;
  disabled?: boolean;
}

export type Suggestion = {
  name: string;
  location: string;
  type: string;
};

export const SearchInput = <TSuggestion extends SearchInputSuggestion = SearchInputSuggestion>(
  props: SearchInputProps<TSuggestion>,
) => {
  const {
    placeholder,
    suggestions,
    isLoading = false,
    onSearchChange,
    onSuggestionClick,
    renderEmptyState,
    renderNoSuggestionsState,
    searchBusinessCallback,
    disabled = false,
  } = props;

  const [isDropdownVisible, setDropdownVisible] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const handleInputChange = (event: { target: { value: any } }): void => {
    const value = event.target.value;

    setSearchTerm(value);
    onSearchChange(value);

    if (!value) setDropdownVisible(false);
    else setDropdownVisible(true);
  };

  const handleInputBlur = (): void => {
    if (isLoading || searchTerm.trim() === '' || !suggestions || suggestions.length !== 0) {
      setTimeout(() => setDropdownVisible(false), 200);
    }
  };

  const trimmedSearchTerm = searchTerm.trim();

  let iconClassName = '';
  if (!disabled) {
    if (trimmedSearchTerm) {
      iconClassName = styles.adornment;
    } else {
      iconClassName = '';
    }
  }

  let fillColor = '--fn-bg-hov-n-gl';
  if (!disabled) {
    fillColor = trimmedSearchTerm ? '--p500' : '--fn-bg-hov-n-gl';
  }

  return (
    <div data-slot="search-input" className={classNames(styles.searchContainer)}>
      <div
        className={classNames(
          styles.searchInput,
          isDropdownVisible ? styles.dropdownOpen : '',
          disabled ? styles.inputDisabled : '',
        )}
      >
        <Input
          required={true}
          id={'searchInput'}
          placeholder={placeholder}
          value={searchTerm}
          disabled={disabled}
          className={classNames(w100)}
          adornment={
            <AnimatedConditional condition={searchTerm.trim() === ''}>
              <Icon color={'var(--fn-fg-lightest)'}>{IconNames.search}</Icon>
            </AnimatedConditional>
          }
          onFocus={() => {
            setDropdownVisible(true);
          }}
          onBlur={handleInputBlur}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.code === 'Enter' && searchTerm.trim().length >= 1) {
              searchBusinessCallback(searchTerm.trim());
              setDropdownVisible(false);
            }
          }}
          endAdornment={
            <AnimatedConditional condition={searchTerm !== ''}>
              <Icon
                className={classNames(styles.adornment)}
                color={'var(--fn-fg-lightest)'}
                onClick={() => {
                  setSearchTerm('');
                  onSearchChange('');
                  setDropdownVisible(false);
                }}
              >
                {IconNames.close}
              </Icon>
            </AnimatedConditional>
          }
        />
        <Icon
          className={classNames(iconClassName)}
          color={'--fn-fg-on-dark'}
          fillColor={fillColor}
          type={IconSize.large}
          hasCircle={true}
          circleSize={40}
          role={'button'}
          onClick={() => {
            if (searchTerm.trim().length >= 1 && !disabled) {
              searchBusinessCallback(searchTerm.trim());
              setDropdownVisible(false);
            }
          }}
        >
          {IconNames.search}
        </Icon>
      </div>

      <Render if={isDropdownVisible}>
        <div className={classNames(styles.suggestionsDropdown)}>
          <div className={classNames(styles.suggestionsDropdownContent)}>
            {isLoading && <SearchInputLoader />}

            {!isLoading && searchTerm.trim() === '' && renderEmptyState && renderEmptyState()}

            {!isLoading &&
              searchTerm.trim() !== '' &&
              suggestions &&
              suggestions.length === 0 &&
              renderNoSuggestionsState &&
              renderNoSuggestionsState()}

            {!isLoading && suggestions && suggestions?.length > 0 && searchTerm.trim() !== '' && (
              <>
                <div
                  className={styles.searchOption}
                  onClick={() => {
                    if (searchTerm.trim().length >= 1) {
                      searchBusinessCallback(searchTerm.trim());
                      setDropdownVisible(false);
                    }
                  }}
                >
                  <Icon type={IconSize.large} color={'--fn-fg-lightest'}>
                    {IconNames.search}
                  </Icon>
                  <Text
                    replacements={{
                      searchTerm: searchTerm.trim(),
                    }}
                  >{`Search for <b>%searchTerm%</b>`}</Text>
                </div>
                {suggestions?.map((suggestion, index) => (
                  <div
                    key={index}
                    className={styles.suggestionItem}
                    onClick={() => {
                      onSuggestionClick(suggestion);
                      setDropdownVisible(false);
                    }}
                  >
                    <div className={styles.suggestionItemDetails}>
                      <div className={styles.avatar}>
                        <Icon color={'--fn-fg-lightest'} type={IconSize.large}>
                          {IconNames.gmb}
                        </Icon>
                        <div className={styles.avatarIcon}>
                          <Avatar size={'small'} icon={AvatarIconMap.gmb} />
                          {/* TODO: fb autocomplete not available
                          {suggestion.type === "gmb" ? (
                            <Avatar size={"small"} icon={AvatarIconMap.gmb} />
                          ) : (
                            <Avatar size={"small"} icon={AvatarIconMap.facebook} />
                          )}*/}
                        </div>
                      </div>
                      <div>
                        <Text>{suggestion.structuredFormatting?.mainText}</Text>
                        <Text type={TextTypes.textCaption} color={'--fn-fg-lightest'}>
                          {suggestion.structuredFormatting?.secondaryText}
                        </Text>
                      </div>
                    </div>
                    <Icon color={'--fn-fg-lightest'}>{IconNames.arrowRight}</Icon>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </Render>
    </div>
  );
};
