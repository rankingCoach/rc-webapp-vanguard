import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compile } from 'sass';
import { expect, test } from 'vitest';

test('compiles the classic strip with its RGB override and preserves the card surface', () => {
  const stylesheet = 'src/common/PerformanceCard/PerformanceCardBottom/PerformanceCardBottom.module.scss';
  const { css } = compile(stylesheet, {
    importers: [
      {
        findFileUrl(url) {
          if (!url.startsWith('@styles/')) return null;
          return pathToFileURL(resolve('src/styles', url.slice('@styles/'.length)));
        },
      },
    ],
  });

  expect(css).toMatch(/\.bottom\s*\{[^}]*background: rgba\(var\(--fn-bg-rgb\), 0\.6\);/);
  expect(css).toMatch(/\.bottom\.inside-surface-card\s*\{[^}]*background: var\(--fn-bg-var\);/);
});
