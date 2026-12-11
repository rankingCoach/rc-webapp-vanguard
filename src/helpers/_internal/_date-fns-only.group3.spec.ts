/**
 * moment → date-fns only, group 3 (DatePicker internals) and the stream's end state for source files: no shipped
 * source file imports moment. Test-only files (specs, stories, MUI references, the moment adapter reference, test
 * helpers and fixtures) may still use moment, a devDependency. The packed-dist gate comes later with the lock.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../..');
const MOMENT_IMPORT = /from ['"]moment(\/[^'"]*)?['"]|require\(['"]moment(\/[^'"]*)?['"]\)|import\(['"]moment(\/[^'"]*)?['"]\)/;
const TEST_ONLY = /(\.spec\.tsx?|\.stories\.tsx?|\.test-helper\.tsx?|[./]_[^/]*\.(mui-)?reference\.tsx?)$|\/stories\//;

const GROUP3_FILES = [
  'core/DatePicker/calendar-adapter.ts',
  'core/DatePicker/DateCalendar.tsx',
  'core/DatePicker/DateField.tsx',
  'core/DatePicker/date-field-sections.ts',
  'core/DatePicker/DatePickerShell.tsx',
  'core/DatePicker/date-picker-value-parser.ts',
];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe('group 3 files import no moment', () => {
  for (const file of GROUP3_FILES) {
    it(file, () => {
      expect(readFileSync(resolve(SRC, file), 'utf8')).not.toMatch(MOMENT_IMPORT);
    });
  }
});

describe('no shipped source file imports moment', () => {
  it('src/** without test-only files', () => {
    const offenders = walk(SRC)
      .map((path) => relative(SRC, path))
      .filter((path) => !TEST_ONLY.test(`/${path}`))
      .filter((path) => MOMENT_IMPORT.test(readFileSync(resolve(SRC, path), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
