import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Select, type SelectOptionProp } from '@vanguard/Select/Select';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { StatusBadge, type StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { useLayoutEffect, useRef } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';

import styles from './CustomerListTable.module.scss';

export interface CustomerListRow {
  /** The customer ID when available. The table supplies an index key for rows without one. */
  id?: number | string;
  email?: string;
  name?: string;
  date?: string;
  selected?: boolean;
  status?: {
    label: string;
    classic: StatusBadgeStatus;
    designLanguage: StatusBadgeStatus;
    hideClassicIcon?: boolean;
  };
}

export interface CustomerListTableProps {
  customers?: readonly CustomerListRow[];
  customersCount?: number;
  loadingCustomersCount?: boolean;
  isLoadingCustomers?: boolean;
  filter?: {
    value: string | number;
    options: SelectOptionProp[];
    onValueChange: (value: string | number) => void;
  };
  selection?: 'all' | 'some' | 'none';
  onSelectAllChange?: (checked: boolean) => void;
  /** Receives the clicked row and its index in the provided customers array. */
  onRowSelectionChange?: (row: CustomerListRow, checked: boolean, index: number) => void;
  showSelector?: boolean;
  displayStatus?: boolean;
  displayDate?: boolean;
  showCustomersTableTop?: boolean;
  showEndOfListMessage?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onRefresh?: () => void;
  scrollableTargetId?: string;
}

export const CustomerListTablePlaceholder = () => (
  <div data-testid="customer-list-placeholder">
    {[1, 2, 3, 4].map((row) => (
      <div key={row}>
        <Skeleton style={{ height: 32, width: '100%', borderRadius: 5 }} className={styles.placeholderRow} />
      </div>
    ))}
  </div>
);

function TableHeader({
  showSelector,
  displayStatus,
  displayDate,
  selection,
  onSelectAllChange,
}: Pick<CustomerListTableProps, 'showSelector' | 'displayStatus' | 'displayDate' | 'selection' | 'onSelectAllChange'>) {
  const selectionInput = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => {
    if (selectionInput.current) selectionInput.current.indeterminate = selection === 'some';
  }, [selection, showSelector]);
  const title = <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>Email address</Text>;
  return (
    <div className={classNames(styles.customersHeader, !(displayDate && displayStatus) && styles.twoColumns)}>
      {showSelector ? (
        <CheckBox
          testId="customer-list-select-all"
          inputRef={selectionInput}
          label={title}
          checked={selection !== 'none'}
          intermediate={selection === 'some'}
          onCheckedChange={onSelectAllChange}
          translate={false}
        />
      ) : title}
      <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} className={styles.nameHeader}>Customer name</Text>
      {displayDate && <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} className={styles.dateHeader}>Date</Text>}
      {displayStatus && (
        <div className={styles.statusHeader}>
          <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} textAlign="center">Status</Text>
        </div>
      )}
    </div>
  );
}

function TableRow({
  customer,
  rowKey,
  index,
  showSelector,
  displayStatus,
  displayDate,
  designLanguage,
  onRowSelectionChange,
}: Pick<CustomerListTableProps, 'showSelector' | 'displayStatus' | 'displayDate' | 'onRowSelectionChange'> & {
  customer: CustomerListRow;
  rowKey: string;
  index: number;
  designLanguage: boolean;
}) {
  const { email, name, date, selected, status } = customer;
  const escapedName = name ? escapeHtmlText(name) : undefined;
  const escapedEmail = email ? escapeHtmlText(email) : undefined;
  const phoneLine = [escapedName, displayDate && date].filter(Boolean).join(' · ');
  return (
    <div
      data-testid={'customer-list-row-' + rowKey}
      className={classNames(styles.customerItem, selected && styles.customerSelected, !(displayDate && displayStatus) && styles.twoColumns)}
    >
      {showSelector ? (
        <CheckBox
          testId="customer-list-row-select"
          className={classNames(styles.checkboxOverflow, styles.emailCell)}
          label={<Text textWrap="no-wrap" type={TextTypes.textHelp}>{escapedEmail}</Text>}
          checked={selected}
          translate={false}
          onCheckedChange={(checked) => onRowSelectionChange?.(customer, checked, index)}
        />
      ) : (
        <Text textWrap="no-wrap" type={TextTypes.textHelp} className={styles.emailCell}>{escapedEmail}</Text>
      )}
      {designLanguage && phoneLine && (
        <Text
          className={classNames(styles.phoneLine, showSelector && styles.indented)}
          type={TextTypes.textCaption}
          translate={false}
          testId="customer-list-row-meta"
        >
          {phoneLine}
        </Text>
      )}
      <div className={styles.nameCell}>
        <Text type={TextTypes.textHelp} testId="review-booster-customer-name" translate={false}>{escapedName ?? '—'}</Text>
      </div>
      {displayDate && (
        <div className={styles.dateCell}>
          <Text type={TextTypes.textHelp}>{date ?? '—'}</Text>
        </div>
      )}
      {displayStatus && status && (
        <div className={styles.statusItem} data-testid="customer-list-row-status">
          <StatusBadge
            status={designLanguage ? status.designLanguage : status.classic}
            hideIcon={!designLanguage && status.hideClassicIcon}
            text={status.label}
            iconVariant="reverse"
            capitalizeStatus
          />
        </div>
      )}
    </div>
  );
}

export function CustomerListTable({
  customers = [],
  customersCount = customers.length,
  loadingCustomersCount = false,
  isLoadingCustomers = false,
  filter,
  selection,
  onSelectAllChange,
  onRowSelectionChange,
  showSelector = true,
  displayStatus = true,
  displayDate = true,
  showCustomersTableTop = true,
  showEndOfListMessage = true,
  hasMore = false,
  onLoadMore,
  onRefresh,
  scrollableTargetId,
}: CustomerListTableProps) {
  const designLanguage = useHasDesignLanguageAttribute();
  return (
    <ComponentContainer className={styles.tableContainer} data-slot="customer-list-table">
      {showCustomersTableTop && (
        <div className={styles.top}>
          {loadingCustomersCount ? (
            <Skeleton style={{ height: 32, width: '20%', borderRadius: 5 }} className={styles.loadingCustomersCount} />
          ) : (
            <Text
              testId="customer-list-count"
              type={TextTypes.textHelp}
              color="var(--customer-list-ink)"
              replacements={{ noOfCustomers: customersCount }}
            >
              {'Total contacts <b>%noOfCustomers%</b>'}
            </Text>
          )}
          {filter && (
            <div key={filter.value}>
              <Select
                testId="customer-list-status-filter"
                label="Filter by status"
                options={filter.options}
                value={filter.value}
                onValueChange={filter.onValueChange}
                required
                className={styles.statusSelector}
                disabled={isLoadingCustomers}
              />
            </div>
          )}
        </div>
      )}

      <div className={styles.customersTable}>
        <TableHeader
          displayStatus={displayStatus}
          displayDate={displayDate}
          showSelector={showSelector}
          selection={selection}
          onSelectAllChange={onSelectAllChange}
        />
        <InfiniteScroll
          dataLength={customers.length}
          next={() => onLoadMore?.()}
          hasMore={hasMore}
          scrollThreshold={0.7}
          loader={<CustomerListTablePlaceholder />}
          initialScrollY={0}
          scrollableTarget={scrollableTargetId}
          endMessage={showEndOfListMessage && !designLanguage ? (
            <ComponentContainer className={styles.endText}>
              <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>You’ve reached the end of the list.</Text>
            </ComponentContainer>
          ) : undefined}
          refreshFunction={onRefresh}
          className={styles.overflow}
        >
          {customers.map((customer, index) => {
            const rowKey = customer.id == null ? `index-${index}` : `id-${typeof customer.id}-${customer.id}`;
            return (
              <TableRow
                key={rowKey}
                rowKey={rowKey}
                index={index}
                customer={customer}
                showSelector={showSelector}
                displayDate={displayDate}
                displayStatus={displayStatus}
                onRowSelectionChange={onRowSelectionChange}
                designLanguage={designLanguage}
              />
            );
          })}
        </InfiniteScroll>
      </div>
    </ComponentContainer>
  );
}
