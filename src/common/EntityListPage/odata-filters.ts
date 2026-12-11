import type { ColumnDef, FilterOperator, SearchFieldDef } from './types';

export const escapeOData = (value: string): string => value.replace(/'/g, "''");

export const isFulltextOperator = (op: FilterOperator): boolean => op === 'ft' || op === 'fb';

export const toBooleanPrefix = (value: string): string =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.endsWith('*') ? word : `${word}*`))
    .join(' ');

const buildFieldFilter = (field: string, value: string, operator: FilterOperator = 'eq'): string => {
  const escaped = escapeOData(value);
  return `${field} ${operator} '${escaped}'`;
};

export const detectActiveFulltextField = <TItem>(
  globalSearch: string,
  searchFields: SearchFieldDef[],
  columnSearches: Record<string, string>,
  columns: ColumnDef<TItem>[],
  displayMode: string,
): string | undefined => {
  if (displayMode === 'table') {
    for (const [key, value] of Object.entries(columnSearches)) {
      if (!value.trim()) continue;
      const col = columns.find((c) => c.key === key);
      const op = col?.searchOperator ?? 'eq';
      if (isFulltextOperator(op)) {
        return col?.filterField ?? key;
      }
    }
  }
  if (globalSearch) {
    for (const sf of searchFields) {
      const op = sf.operator ?? 'eq';
      if (isFulltextOperator(op)) {
        return sf.field;
      }
    }
  }
  return undefined;
};

export const buildSearchFilters = (
  globalSearch: string,
  searchFields: SearchFieldDef[],
  customBuilder?: (query: string) => string,
): string | undefined => {
  if (!globalSearch) return undefined;
  if (customBuilder) return customBuilder(globalSearch);
  if (searchFields.length === 0) return undefined;

  const fieldFilters = searchFields.map((sf) => {
    const operator = sf.operator ?? 'eq';
    const searchValue =
      operator === 'fb' ? toBooleanPrefix(globalSearch) : operator === 'ft' ? globalSearch : `*${globalSearch}*`;
    return buildFieldFilter(sf.field, searchValue, operator);
  });

  return fieldFilters.length === 1 ? fieldFilters[0] : `(${fieldFilters.join(' or ')})`;
};

export const buildColumnFilters = <TItem>(
  columnSearches: Record<string, string>,
  columns: ColumnDef<TItem>[],
): string | undefined => {
  const parts = Object.entries(columnSearches)
    .filter(([, value]) => value.trim())
    .map(([key, value]) => {
      const col = columns.find((c) => c.key === key);
      const trimmed = value.trim();
      const operator = col?.searchOperator ?? 'eq';
      const filterField = col?.filterField ?? key;

      if (operator === 'fb') {
        return buildFieldFilter(filterField, toBooleanPrefix(trimmed), operator);
      }
      if (operator === 'ft') {
        return buildFieldFilter(filterField, trimmed, operator);
      }

      const useSimilarity = col?.similaritySearch !== false;
      const searchValue = useSimilarity ? `*${trimmed}*` : trimmed;
      return buildFieldFilter(filterField, searchValue, operator);
    });

  return parts.length > 0 ? parts.join(' and ') : undefined;
};

export const combineFilters = (...parts: (string | undefined)[]): string | undefined => {
  const nonEmpty = parts.filter(Boolean) as string[];
  if (nonEmpty.length === 0) return undefined;
  if (nonEmpty.length === 1) return nonEmpty[0];
  return nonEmpty.join(' and ');
};

export const sanitizeSearchInput = (value: string): string => value.replace(/^\s+/, '');

export const sanitizeColumnSearches = (columnSearches: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(columnSearches)
      .map(([key, value]) => [key, sanitizeSearchInput(value)] as const)
      .filter(([, value]) => value.length > 0),
  );

export const buildStaticArgsKey = (staticArgs: Record<string, unknown> | undefined): string => {
  if (!staticArgs) return '';
  const entries = Object.entries(staticArgs).sort(([a], [b]) => a.localeCompare(b));
  return entries
    .map(([k, v]) => {
      if (v == null) return `${k}=`;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        return `${k}=${String(v)}`;
      }
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[entity-list] staticArgs.%s is a non-primitive value; reset detection may be unreliable', k);
      }
      return `${k}=${String(v)}`;
    })
    .join('&');
};

export const buildColumnSearchesKey = (searches: Record<string, string>): string =>
  Object.entries(searches)
    .filter(([, v]) => v.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
