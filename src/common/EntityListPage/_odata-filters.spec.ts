import { describe, expect, it } from 'vitest';
import {
  buildColumnFilters,
  buildColumnSearchesKey,
  buildSearchFilters,
  buildStaticArgsKey,
  combineFilters,
  detectActiveFulltextField,
  escapeOData,
  isFulltextOperator,
  sanitizeColumnSearches,
  sanitizeSearchInput,
  toBooleanPrefix,
} from './odata-filters';
import type { ColumnDef, SearchFieldDef } from './types';

describe('escapeOData', () => {
  it('doubles single quotes', () => {
    expect(escapeOData("d'or")).toBe("d''or");
  });

  it('leaves safe input untouched', () => {
    expect(escapeOData('hello')).toBe('hello');
  });

  it('escapes multiple quotes', () => {
    expect(escapeOData("'a' and 'b'")).toBe("''a'' and ''b''");
  });
});

describe('isFulltextOperator', () => {
  it('detects ft and fb as fulltext', () => {
    expect(isFulltextOperator('ft')).toBe(true);
    expect(isFulltextOperator('fb')).toBe(true);
  });

  it('rejects non-fulltext operators', () => {
    expect(isFulltextOperator('eq')).toBe(false);
    expect(isFulltextOperator('gt')).toBe(false);
  });
});

describe('toBooleanPrefix', () => {
  it('appends asterisk to each token', () => {
    expect(toBooleanPrefix('hello world')).toBe('hello* world*');
  });

  it('does not double-append asterisk', () => {
    expect(toBooleanPrefix('foo* bar')).toBe('foo* bar*');
  });

  it('filters empty tokens', () => {
    expect(toBooleanPrefix('  hello   world  ')).toBe('hello* world*');
  });
});

describe('buildSearchFilters', () => {
  const fields: SearchFieldDef[] = [{ field: 'name' }, { field: 'description' }];

  it('returns undefined for empty query', () => {
    expect(buildSearchFilters('', fields)).toBeUndefined();
  });

  it('wraps single field in substring syntax', () => {
    const result = buildSearchFilters('foo', [{ field: 'name' }]);
    expect(result).toBe("name eq '*foo*'");
  });

  it('OR-joins multiple fields with substring', () => {
    const result = buildSearchFilters('foo', fields);
    expect(result).toBe("(name eq '*foo*' or description eq '*foo*')");
  });

  it('uses custom builder when provided', () => {
    const result = buildSearchFilters('foo', fields, (q) => `customField eq '*${q}*'`);
    expect(result).toBe("customField eq '*foo*'");
  });

  it('emits raw value for ft operator', () => {
    const result = buildSearchFilters('foo bar', [{ field: 'title', operator: 'ft' }]);
    expect(result).toBe("title ft 'foo bar'");
  });

  it('emits prefix-tokenized value for fb operator', () => {
    const result = buildSearchFilters('foo bar', [{ field: 'title', operator: 'fb' }]);
    expect(result).toBe("title fb 'foo* bar*'");
  });

  it('escapes single quotes in the query', () => {
    const result = buildSearchFilters("o'malley", [{ field: 'name' }]);
    expect(result).toBe("name eq '*o''malley*'");
  });
});

describe('buildColumnFilters', () => {
  const columns: ColumnDef<unknown>[] = [
    { key: 'name', header: 'Name', searchable: true },
    { key: 'channel', header: 'Channel', searchable: true },
    { key: 'status', header: 'Status', searchable: true, searchOperator: 'eq', similaritySearch: false },
    { key: 'title', header: 'Title', searchable: true, searchOperator: 'ft' },
    { key: 'rename', header: 'Rename', searchable: true, filterField: 'actual_field' },
  ];

  it('returns undefined when no column has a value', () => {
    expect(buildColumnFilters({}, columns)).toBeUndefined();
    expect(buildColumnFilters({ name: '' }, columns)).toBeUndefined();
    expect(buildColumnFilters({ name: '   ' }, columns)).toBeUndefined();
  });

  it('AND-joins multiple non-empty columns', () => {
    const result = buildColumnFilters({ name: 'foo', channel: 'bar' }, columns);
    expect(result).toBe("name eq '*foo*' and channel eq '*bar*'");
  });

  it('respects similaritySearch: false (exact match)', () => {
    const result = buildColumnFilters({ status: 'ACTIVE' }, columns);
    expect(result).toBe("status eq 'ACTIVE'");
  });

  it('uses ft operator without similarity wrapping', () => {
    const result = buildColumnFilters({ title: 'hello world' }, columns);
    expect(result).toBe("title ft 'hello world'");
  });

  it('uses filterField override when set', () => {
    const result = buildColumnFilters({ rename: 'foo' }, columns);
    expect(result).toBe("actual_field eq '*foo*'");
  });
});

describe('detectActiveFulltextField', () => {
  const columns: ColumnDef<unknown>[] = [
    { key: 'title', header: 'Title', searchable: true, searchOperator: 'ft' },
    { key: 'name', header: 'Name', searchable: true },
  ];
  const fields: SearchFieldDef[] = [{ field: 'name' }, { field: 'fullText', operator: 'ft' }];

  it('prefers column searches over global when both have fulltext', () => {
    const result = detectActiveFulltextField('global', fields, { title: 'x' }, columns, 'table');
    expect(result).toBe('title');
  });

  it("ignores fulltext columns when displayMode !== 'table'", () => {
    const result = detectActiveFulltextField('global', fields, { title: 'x' }, columns, 'grid');
    expect(result).toBe('fullText');
  });

  it('returns undefined when no fulltext field is active', () => {
    const result = detectActiveFulltextField('', [{ field: 'name' }], {}, columns, 'table');
    expect(result).toBeUndefined();
  });

  it('uses filterField for the fulltext column when present', () => {
    const cols: ColumnDef<unknown>[] = [
      { key: 'title', header: 'Title', searchable: true, searchOperator: 'ft', filterField: 'title_indexed' },
    ];
    const result = detectActiveFulltextField('', [], { title: 'x' }, cols, 'table');
    expect(result).toBe('title_indexed');
  });
});

describe('combineFilters', () => {
  it('returns undefined when all parts empty', () => {
    expect(combineFilters(undefined, undefined)).toBeUndefined();
  });

  it('returns single non-empty unchanged', () => {
    expect(combineFilters(undefined, "name eq 'x'", undefined)).toBe("name eq 'x'");
  });

  it('AND-joins non-empty parts', () => {
    expect(combineFilters("a eq '1'", undefined, "b eq '2'")).toBe("a eq '1' and b eq '2'");
  });
});

describe('sanitizeSearchInput', () => {
  it('strips leading whitespace only', () => {
    expect(sanitizeSearchInput('  hi ')).toBe('hi ');
  });

  it('returns empty for whitespace-only', () => {
    expect(sanitizeSearchInput('   ')).toBe('');
  });
});

describe('sanitizeColumnSearches', () => {
  it('drops keys with empty values after sanitize', () => {
    const result = sanitizeColumnSearches({ a: '  ', b: ' x', c: '' });
    expect(result).toEqual({ b: 'x' });
  });
});

describe('buildStaticArgsKey', () => {
  it('returns empty string for undefined', () => {
    expect(buildStaticArgsKey(undefined)).toBe('');
  });

  it('sorts keys alphabetically for stable cache keys', () => {
    const a = buildStaticArgsKey({ b: 2, a: 1, c: 3 });
    const b = buildStaticArgsKey({ c: 3, a: 1, b: 2 });
    expect(a).toBe(b);
    expect(a).toBe('a=1&b=2&c=3');
  });

  it('handles null/undefined values', () => {
    expect(buildStaticArgsKey({ a: null, b: undefined })).toBe('a=&b=');
  });

  it('preserves primitive value types in serialization', () => {
    expect(buildStaticArgsKey({ flag: true, count: 0 })).toBe('count=0&flag=true');
  });
});

describe('buildColumnSearchesKey', () => {
  it('sorts and concatenates non-empty entries', () => {
    expect(buildColumnSearchesKey({ z: '1', a: '2' })).toBe('a=2&z=1');
  });

  it('skips empty values', () => {
    expect(buildColumnSearchesKey({ a: '', b: 'v' })).toBe('b=v');
  });

  it('returns empty for empty input', () => {
    expect(buildColumnSearchesKey({})).toBe('');
  });
});
