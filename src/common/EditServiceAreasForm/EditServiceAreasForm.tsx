import { justifyContentCenter, mt1, mt2 } from '@globalStyles';
import { Autocomplete } from '@vanguard/Autocomplete/Autocomplete';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Form, type FormStatus } from '@vanguard/Form';
import { IconNames } from '@vanguard/Icon/IconNames';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import { TagType } from '@vanguard/TagList/Tag/TagType.enum';
import { TagList } from '@vanguard/TagList/TagList';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { type ComponentProps, useRef, useState } from 'react';
import styles from './EditServiceAreasForm.module.scss';

export type ServiceAreaMode = 'locally' | 'nationwide';

export interface ServiceAreaSuggestion {
  placeName?: string;
}

export interface EditableServiceArea {
  id?: number;
  name?: string;
}

export interface EditServiceAreasFormProps<
  TSuggestion extends ServiceAreaSuggestion = ServiceAreaSuggestion,
  TFields = unknown,
> {
  mode: ServiceAreaMode;
  countryName: string;
  localLabel?: string;
  nationwideLabel?: string;
  nationwideImageSrc?: string;
  suggestions: readonly TSuggestion[];
  areas: readonly EditableServiceArea[];
  maxAreas: number;
  searchDisabled?: boolean;
  formConfig?: ComponentProps<typeof Form<TFields>>['config'];
  searchBinding?: ComponentProps<typeof Autocomplete>['formconfig'];
  onFormChange?: (status: FormStatus<TFields>) => void;
  onModeChange?: (mode: ServiceAreaMode) => void;
  onSearchChange?: (query: string) => void;
  /**
   * The field dropped an uncommitted query (blur reset of restrict-to-options): the view clears it without a new
   * search, and the host can cancel a pending lookup.
   */
  onSearchCancel?: () => void;
  onSelectArea?: (suggestion: TSuggestion) => void;
  onRemoveArea?: (id: number) => void;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
}

const searchLabel = 'Search for a neighborhood, city or state';

export function EditServiceAreasForm<TSuggestion extends ServiceAreaSuggestion, TFields = unknown>({
  mode,
  countryName,
  localLabel = 'Locally',
  nationwideLabel = `Nationwide in the ${countryName}`,
  nationwideImageSrc,
  suggestions,
  areas,
  maxAreas,
  searchDisabled,
  formConfig,
  searchBinding,
  onFormChange,
  onModeChange,
  onSearchChange,
  onSearchCancel,
  onSelectArea,
  onRemoveArea,
  showFooterButtons = true,
  savable = false,
  savingInProgress = false,
  onSave,
  onCancel,
}: EditServiceAreasFormProps<TSuggestion, TFields>) {
  const [query, setQueryState] = useState('');
  // The latest query, readable in the same event: a blur reset cancels the host lookup only when it drops real text.
  const queryRef = useRef('');
  const setQuery = (text: string) => {
    queryRef.current = text;
    setQueryState(text);
  };

  return (
    <>
      <Form config={formConfig} onChange={onFormChange}>
        <RadioButtonGroup<ServiceAreaMode>
          formClassName={justifyContentCenter}
          options={[
            { labelText: localLabel, value: 'locally' },
            { labelText: nationwideLabel, value: 'nationwide' },
          ]}
          direction="row"
          name="editBusinessServiceAreas"
          value={mode}
          translate={false}
          capitalizeOptions={false}
          onValueChange={(nextMode) => {
            if (nextMode !== mode) {
              setQuery('');
              onModeChange?.(nextMode);
            }
          }}
        />

        {mode === 'locally' ? (
          <>
            <Text fontWeight={FontWeights.medium} className={mt2}>
              {searchLabel}
            </Text>
            <Autocomplete
              formconfig={searchBinding}
              inputAriaLabel={searchLabel}
              controlled
              value={null}
              inputValue={query}
              options={[...suggestions]}
              optionKey="placeName"
              restrictToOptions
              hideCaret
              hideClearButton
              placeholder="Eg: London"
              blurOnSelect
              disabled={searchDisabled}
              replacements={{ max_locations: maxAreas }}
              infoText="You can add a maximum of %max_locations% locations"
              onInputChange={(_event, value, reason) => {
                if (reason === 'input' || reason === 'clear') {
                  setQuery(value);
                  onSearchChange?.(value);
                } else if (reason === 'reset' && value === '') {
                  // A blur reset empties the field (4.0's uncontrolled behaviour). A non-empty reset only echoes a
                  // selected option's label, which this search field never shows.
                  const dropped = queryRef.current !== '';
                  setQuery('');
                  if (dropped) onSearchCancel?.();
                }
              }}
              onValueChange={(choice, details) => {
                if (details.reason !== 'item-press') return;
                const suggestion = suggestions.find((option) => option === choice);
                if (suggestion) {
                  onSelectArea?.(suggestion);
                  setQuery('');
                }
              }}
            />
            {areas.length > 0 && (
              <TagList
                className={mt1}
                tags={areas.map(({ id, name }) => ({
                  id,
                  text: name,
                  type: TagType.default,
                  hasDeleteBtn: id !== undefined && !!onRemoveArea,
                  deleteBtnCallback: () => {
                    if (id !== undefined) onRemoveArea?.(id);
                  },
                }))}
              />
            )}
          </>
        ) : (
          nationwideImageSrc && <img src={nationwideImageSrc} alt="" className={styles.nationwideSvg} />
        )}
      </Form>

      {showFooterButtons && (
        <div className={styles.actions}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            onClick={onSave}
            disabled={!savable || savingInProgress}
            isLoading={savingInProgress}
            icon={IconNames.save}
          >
            Save
          </Button>
          <Button size={ButtonSizes.extraLarge} type={ButtonTypes.default} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      )}
    </>
  );
}
