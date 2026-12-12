import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { alignItemsCenter, dFlex, flexWrap, gap1, justifyContentBetween, mt7, p1, pl1, pr1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Autocomplete } from '@vanguard/Autocomplete/Autocomplete';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { BigAssEditModal } from '@vanguard/CustomModals/BigAssEditModal/BigAssEditModal';
import { EditModal } from '@vanguard/CustomModals/EditModal/EditModal';
import { IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import type { ModalResponse } from '@vanguard/Modal/ModalResponse';
import { Popover } from '@vanguard/Popover/Popover';
import { Select } from '@vanguard/Select/Select';
import { TagType } from '@vanguard/TagList/Tag/TagType.enum';
import { TagList } from '@vanguard/TagList/TagList';
import { Text } from '@vanguard/Text/Text';
import { useMemo, useRef, useState } from 'react';

export interface EditableCategory {
  id: number;
  name: string;
  externalId?: string;
}

export interface EditCategoriesBodyProps {
  /** The first category is the primary one. */
  categories: readonly EditableCategory[];
  options: readonly EditableCategory[];
  maxCategories: number;
  onSearchChange?: (query: string) => void;
  /**
   * The field dropped an uncommitted query (blur reset of restrict-to-options): the view clears it without a new
   * search, and the host can cancel a pending lookup.
   */
  onSearchCancel?: () => void;
  onAdd?: (categoryId: number) => void;
  onAddRejected?: (reason: 'limit' | 'duplicate') => void;
  onRemove?: (categoryId: number) => void;
  onEditPrimary?: () => void;
}

const searchHint = 'Search category eg.: Computer repair shop';

export function EditCategoriesBody({
  categories,
  options,
  maxCategories,
  onSearchChange,
  onSearchCancel,
  onAdd,
  onAddRejected,
  onRemove,
  onEditPrimary,
}: EditCategoriesBodyProps) {
  const [query, setQueryState] = useState('');
  // The latest query, readable in the same event: a blur reset cancels the host lookup only when it drops real text.
  const queryRef = useRef('');
  const setQuery = (text: string) => {
    queryRef.current = text;
    setQueryState(text);
  };
  const [primary, ...additional] = categories;
  const displayOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { name } of options) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return options.map((option) => ({
      ...option,
      displayName:
        (counts.get(option.name) ?? 0) > 1 && option.externalId
          ? `${option.name} (${option.externalId.replaceAll('_', ' ')})`
          : option.name,
    }));
  }, [options]);

  const updateQuery = (text: string) => {
    setQuery(text);
    onSearchChange?.(text);
  };

  const selectCategory = (categoryId: number) => {
    if (categories.length >= maxCategories) {
      onAddRejected?.('limit');
    } else if (categories.some(({ id }) => id === categoryId)) {
      onAddRejected?.('duplicate');
    } else {
      onAdd?.(categoryId);
    }
    updateQuery('');
  };

  return (
    <>
      <div className={p1}>
        <Autocomplete
          testId="business-profile-categories-edit-input"
          inputAriaLabel="Search category"
          required
          controlled
          options={displayOptions}
          value={null}
          inputValue={query}
          restrictToOptions
          hideCaret
          filterOptions={(matches) => matches}
          hideClearButton
          label={false}
          placeholder={searchHint}
          noOptionsText={searchHint}
          infoText="You can add up to %max_categories% categories."
          replacements={{ max_categories: maxCategories }}
          optionKey="displayName"
          blurOnSelect
          onInputChange={(_event, value, reason) => {
            if (reason === 'input' || reason === 'clear') updateQuery(value);
            // A blur reset empties the field (4.0's uncontrolled behaviour). A non-empty reset only echoes a selected
            // option's label, which this search field never shows.
            else if (reason === 'reset' && value === '') {
              const dropped = queryRef.current !== '';
              setQuery('');
              if (dropped) onSearchCancel?.();
            }
          }}
          onValueChange={(option, details) => {
            if (details.reason === 'item-press' && option) selectCategory(option.id);
          }}
        />
      </div>
      <div
        className={classNames(pl1, pr1, dFlex, justifyContentBetween, mt7, gap1)}
        data-testid="business-profile-categories-edit-tags"
      >
        {primary && (
          <div className={classNames(dFlex, alignItemsCenter, gap1, flexWrap)}>
            <TagList
              className="primary-container"
              tags={[
                {
                  id: primary.id,
                  text: primary.name,
                  type: TagType.primary,
                  hasDeleteBtn: !!onRemove,
                  deleteBtnCallback: () => onRemove?.(primary.id),
                },
              ]}
            />
            <Text color="--fn-fg-lightest">Primary category</Text>
            <InfoIcon
              title="Primary category"
              message="The primary category is mandatory. If you will remove it the next one added will replace it automatically"
              size={IconSize.small}
            />
          </div>
        )}
        {additional.length > 0 && onEditPrimary && (
          <Popover position="top" message="Edit primary category">
            <Button
              testId="cta"
              ariaLabel="Edit primary category"
              size={ButtonSizes.medium}
              icon={IconNames.edit}
              iconSize={IconSize.small}
              iconColor="--fn-fg-light"
              onClick={onEditPrimary}
              type={ButtonTypes.default}
            />
          </Popover>
        )}
      </div>
      {additional.length > 0 && (
        <div className={p1}>
          <TagList
            tags={additional.map(({ id, name }) => ({
              id,
              text: name,
              type: TagType.default,
              hasDeleteBtn: !!onRemove,
              deleteBtnCallback: () => onRemove?.(id),
            }))}
          />
        </div>
      )}
    </>
  );
}

export interface EditCategoriesProps extends EditCategoriesBodyProps {
  close: (response?: ModalResponse<boolean>) => void;
  savable: boolean;
  savingInProgress: boolean;
  onSave: () => void;
  onCancel: () => void;
}

export function EditCategories({ close, savable, savingInProgress, onSave, onCancel, ...body }: EditCategoriesProps) {
  return (
    <BigAssEditModal
      testId="business-profile-categories-edit-modal"
      title="Edit business categories"
      description="The more specific you are in selecting your business category, the better we can analyze your website."
      cancelCallback={onCancel}
      saveCallback={onSave}
      close={close}
      savable={savable}
      savingInProgress={savingInProgress}
    >
      <EditCategoriesBody {...body} />
    </BigAssEditModal>
  );
}

export interface EditPrimaryCategoriesProps {
  categories: readonly EditableCategory[];
  close: (response?: ModalResponse<boolean>) => void;
  savingInProgress?: boolean;
  onSave: (categoryId: number) => void;
}

export function EditPrimaryCategories({
  categories,
  close,
  savingInProgress = false,
  onSave,
}: EditPrimaryCategoriesProps) {
  const [selectedId, setSelectedId] = useState<number>();
  const [hasFocused, setHasFocused] = useState(false);
  const selected = categories.find(({ id }) => id === selectedId) ?? categories[0];
  return (
    <EditModal
      testId="categories-edit-primary-cat-modal"
      title="Edit primary category"
      close={close}
      savable={hasFocused && selected !== undefined}
      savingInProgress={savingInProgress}
      saveCallback={() => {
        if (selected) onSave(selected.id);
      }}
      cancelCallback={() => {}}
      width="528px"
    >
      <Select
        testId="categories-edit-select"
        label="Primary category"
        required
        options={categories.map(({ id, name }) => ({ key: id, value: id, title: name }))}
        translateOptions={false}
        value={selected?.id ?? ''}
        onFocus={() => setHasFocused(true)}
        onValueChange={(value) => setSelectedId(Number(value))}
      />
    </EditModal>
  );
}
