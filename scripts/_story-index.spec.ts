import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { commonStoryFiles, NOT_INDEXABLE_COMMON_STORIES } from '../.storybook/common-stories';

/**
 * Storybook indexes every `src/common/**\/_*.stories.*` (stories ported by the common move appear without a config
 * edit), except the files in .storybook/common-stories-not-indexable.json: one un-indexable story breaks the index for
 * all, so those stay out until fixed. This spec builds the real index the way `storybook dev/build` does, without a
 * server or a bundle, and holds the exclusion list to files that still fail, so it only shrinks.
 *
 * Fix for "default export must be an object": `export default { ...SbDecorator({ title, component }) };`
 * (26527b31). Then remove the file from the JSON list in the same commit.
 */
const root = path.resolve(__dirname, '..');
const csfTools = () => import('storybook/internal/csf-tools');

const STORY_FILE = /^_.*\.stories\.(js|jsx|mjs|ts|tsx)$/;
/** Repo-relative story files under `dir`, minus the not-indexable list. */
const storyFilesUnder = (dir: string): string[] => {
  const excluded = new Set(NOT_INDEXABLE_COMMON_STORIES);
  return fs
    .readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => STORY_FILE.test(path.basename(file)))
    .map((file) => `${dir}/${file.split(path.sep).join('/')}`)
    .filter((file) => !excluded.has(file))
    .sort();
};

const parses = async (file: string): Promise<string | null> => {
  const { loadCsf } = await csfTools();
  try {
    loadCsf(fs.readFileSync(path.join(root, file), 'utf8'), { fileName: file, makeTitle: (title) => title ?? 'x' }).parse();
    return null;
  } catch (error) {
    return String((error as Error).message).split('\n')[0];
  }
};

describe('common stories in the Storybook index', () => {
  test('every common story outside the exclusion list parses as CSF', async () => {
    const failing: string[] = [];
    for (const file of commonStoryFiles(root)) {
      const error = await parses(file);
      if (error) failing.push(`${file}: ${error}`);
    }
    expect(failing).toEqual([]);
  });

  test('every excluded story exists and still fails (remove fixed ones from the list)', async () => {
    const fixed: string[] = [];
    for (const file of NOT_INDEXABLE_COMMON_STORIES) {
      if (!fs.existsSync(path.join(root, file)) || (await parses(file)) === null) fixed.push(file);
    }
    expect(fixed).toEqual([]);
  });

  test('the exclusion list is sorted and has no duplicates', () => {
    expect(NOT_INDEXABLE_COMMON_STORIES).toEqual([...new Set(NOT_INDEXABLE_COMMON_STORIES)].sort());
  });

  test('the real index builds and contains every story file under src', { timeout: 120_000 }, async () => {
    // @ts-expect-error internal entry point without declarations for this subpath in the spec project
    const { buildIndex } = await import('storybook/internal/core-server');
    process.env.STORYBOOK_DISABLE_TELEMETRY = '1';
    const index = await buildIndex({ configDir: path.join(root, '.storybook'), packageJson: { version: '0' } });
    const indexed = new Set(Object.values(index.entries).map((entry) => (entry as { importPath: string }).importPath));
    // Every `_*.stories.*` under src, not only the common ones: src/custom-hooks was outside the globs since d1d7be0a.
    const missing = storyFilesUnder('src').filter((file) => !indexed.has(`./${file}`));
    expect(missing).toEqual([]);
    expect([...indexed].some((file) => file.startsWith('./src/core/'))).toBe(true);
  });
});
