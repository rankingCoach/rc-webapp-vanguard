import styles from './DataTableControls.module.scss';
import { translationService } from '@services/translation.service';
import { SelectControl, type SelectValueChangeDetails } from '@vanguard/Select/Select';

export type DataTableSelectionCountProps = {
  selectedCount: number;
  rowCount: number;
};

export const DataTableSelectionCount = ({ selectedCount, rowCount }: DataTableSelectionCountProps) => {
  const message = rowCount === 1 ? '%selected% of %total% row selected' : '%selected% of %total% rows selected';

  return (
    <span className={styles.selectionCount} data-slot="data-table-selection-count" role="status">
      {translationService.get(message, { selected: selectedCount, total: rowCount }).value}
    </span>
  );
};

export type DataTableRowsPerPageProps = {
  pageSize: number;
  pageSizeOptions: readonly number[];
  onPageSizeChange: (pageSize: number, details: SelectValueChangeDetails) => void;
  disabled?: boolean;
};

export const DataTableRowsPerPage = ({
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  disabled,
}: DataTableRowsPerPageProps) => {
  const label = translationService.get('Rows per page').value;
  const sizes = [...new Set([...pageSizeOptions, pageSize])];

  return (
    <div className={styles.rowsPerPage} data-slot="data-table-rows-per-page">
      <span className={styles.pageSizeLabel} aria-hidden="true">
        {label}
      </span>
      <SelectControl
        controlledValue
        boundValueSync="include-zero"
        className={styles.pageSizeSelect}
        size="small"
        labelType="hidden"
        options={sizes.map((size) => ({ key: size, title: size, value: size }))}
        translateOptions={false}
        value={pageSize}
        valueAsDefaultValue={false}
        disabled={disabled}
        textFieldProps={{ slotProps: { htmlInput: { 'aria-label': label } } }}
        onValueChange={(next, details) => {
          if (typeof next === 'number') onPageSizeChange(next, details);
        }}
      />
    </div>
  );
};
