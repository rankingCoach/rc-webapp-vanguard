import path from 'node:path';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';

/**
 * W3 class-A swap: Vanguard compiles with `strictNullChecks: false`, rc-webapp strict. A view type that rc's own models
 * do not satisfy under strict settings passes Vanguard's typecheck and breaks rc's (LocationCategoriesList,
 * LocationServiceAreasList: rc's `objectType: string | null`). The fixture holds rc's model shapes; it must type-check
 * with Vanguard's paths and rc's strictness.
 */
const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'scripts/fixtures/rc-location-models.tsx');

const strictDiagnostics = (file: string) => {
  const config = ts.readConfigFile(path.join(root, 'tsconfig.app.json'), ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const program = ts.createProgram([file], {
    ...options,
    strict: true,
    strictNullChecks: true,
    strictFunctionTypes: true,
    noEmit: true,
    incremental: false,
    types: [],
  });
  return ts
    .getPreEmitDiagnostics(program, program.getSourceFile(file))
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n').split('\n')[0]);
};

describe('rc-webapp models satisfy the view props (strict)', () => {
  test('LocationCategoriesList and LocationServiceAreasList accept rc DDD models', () => {
    expect(strictDiagnostics(fixture)).toEqual([]);
  });
});
