import fs from "node:fs";
import path from "node:path";
import notIndexable from "./common-stories-not-indexable.json" with { type: "json" };

/**
 * Common story files Storybook indexes: every `src/common/**\/_*.stories.*` except the not-indexable ones. One story
 * the CSF indexer rejects breaks the index for all, so those stay listed in common-stories-not-indexable.json until
 * fixed; scripts/_story-index.spec.ts keeps that list to files that still fail.
 */
export const NOT_INDEXABLE_COMMON_STORIES: string[] = notIndexable;

const STORY_FILE = /^_.*\.stories\.(js|jsx|mjs|ts|tsx)$/;

/** Repo-relative paths (`src/common/...`), sorted. */
export const commonStoryFiles = (root: string): string[] => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (STORY_FILE.test(entry.name)) files.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  walk(path.join(root, "src", "common"));
  const excluded = new Set(NOT_INDEXABLE_COMMON_STORIES);
  return files.filter((file) => !excluded.has(file)).sort();
};
