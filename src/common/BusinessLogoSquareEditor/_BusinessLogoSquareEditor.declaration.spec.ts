import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JsxEmit, transpileDeclaration } from 'typescript5';
import { expect, test } from 'vitest';

test.each([
  'BusinessLogoSquareStage/BusinessLogoSquareStage.tsx',
  'use-business-logo-square-transformation.ts',
])('keeps react-cropper out of the declaration for %s', (file) => {
  const fileName = join('src/common/BusinessLogoSquareEditor', file);
  const declaration = transpileDeclaration(readFileSync(fileName, 'utf8'), {
    fileName,
    compilerOptions: { jsx: JsxEmit.ReactJSX, removeComments: true },
  });

  expect(declaration.outputText).not.toContain('react-cropper');
  expect(declaration.diagnostics).toEqual([]);
});
