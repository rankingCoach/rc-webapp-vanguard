import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Owner D22: the Text markup cleaner, proven on the BUILT package (server render of the dist Text chunk in node ESM),
// not only on the sources. Skipped when dist is missing or stale, unless the release runner requires it.
const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
const DIRTY =
  'ok <b>bold</b><script>alert(1)</script><iframe src="//evil.example"></iframe><style>*{}</style><font>kept</font>' +
  '<a href="javascript:alert(2)">link</a><img src="x" onerror="alert(3)">';

describe.skipIf(!required && Boolean(packedDistProblem()))('built Text chunk cleans markup', () => {
  test.each([
    ['translate={false}', false],
    ['translated (default)', true],
  ])('Text %s', async (_, translate) => {
    const { Text } = await import(pathToFileURL(path.join(root, 'dist/subpaths/Text.js')).href);
    const out = renderToString(createElement(Text, { translate }, DIRTY));
    expect(out).not.toMatch(/<(script|iframe|style|font)\b|javascript:|onerror|alert\(1\)/i);
    expect(out).toContain('ok <b>bold</b>');
    expect(out).toContain('kept');
    expect(out).toContain('<a>link</a>');
    expect(out).toContain('<img src="x"/>');
  });

  // review 33 F1, F3, F4, F5 on the built chunk
  test.each([true, false])('round 2 (translate=%s)', async (translate) => {
    const { Text } = await import(pathToFileURL(path.join(root, 'dist/subpaths/Text.js')).href);
    const out = renderToString(
      createElement(
        Text,
        { translate },
        'First<BR>Next &lt;b&gt;literal&lt;/b&gt; <table><tr><td>cell</td></tr></table><span style="position:fixed;color:red">s</span>',
      ),
    );
    // review 34 F3: the unwrapped cell keeps a word boundary to the span after it
    expect(out).toContain(
      'First<br/>Next &lt;b&gt;literal&lt;/b&gt; <!-- -->cell<!-- --> <span style="color:red">s</span>',
    );
  });

  // review 34 F1 (transforms on displayed text), F3 (block boundaries), F4 (CSS comments) on the built chunk
  test.each([true, false])('round 3 (translate=%s)', async (translate) => {
    const { Text } = await import(pathToFileURL(path.join(root, 'dist/subpaths/Text.js')).href);
    const text = renderToString(
      createElement(Text, { translate, highlightWords: ['&'], highlightColor: 'yellow', allowNewLines: true }, 'Tom &amp; Jerry&#10;next'),
    );
    expect(text).toContain('Tom <span style="background-color:yellow">&amp;</span> Jerry<br/>next');
    const markup = renderToString(
      createElement(
        Text,
        { translate },
        '<table><tr><td>Name</td><td>Value</td></tr></table><span style="color:red; /* note */ font-weight:bold">s</span>',
      ),
    );
    expect(markup).toContain('Name<!-- --> <!-- -->Value<!-- --> <span style="color:red;font-weight:bold">s</span>');
  });
});
