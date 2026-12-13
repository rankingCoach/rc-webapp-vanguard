import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';
import registry from './knobs.registry.json';
import cobrand from './cobrand-vars.json';
import { invalidWitnessValue, witnessDeclaration } from '../../test-utils/standalone-knobs/css-value';
import initialValues from '../../test-utils/standalone-knobs/initial-values.json';
import { storyModules } from '../../test-utils/standalone-knobs/stories';
import witnesses from '../../test-utils/standalone-knobs/witnesses.json';

/**
 * A verified token uses its exact registered classic value in the default preset, one token at a time.
 * The value must resolve on the look switch and match classic paint at the recorded reader and state in
 * light, plus dark when the registry pairs the token. The browser project replays these witnesses.
 */
const reasons = new Set(['companion', 'failed-unclassified', 'no-observable-effect', 'no-story', 'no-witness', 'preset-only']);

// These legacy values are Sass source anchors and remain ineligible for standalone use.
const sassAnchors = new Set([
  'button.radius',
  'text.paragraphFontSize',
  'text.paragraphLineHeight',
  'text.helpFontSize',
  'text.helpLineHeight',
  'text.helpTightLineHeight',
  'drawer.layoutGap',
  'textEditDrawer.titleLineHeight',
  'textEditDrawer.descriptionFontSize',
  'textEditDrawer.descriptionLineHeight',
  'textEditDrawer.bodyGap',
  'textEditDrawer.bodyPadding',
  'textEditDrawer.restorePaddingY',
  'textEditDrawer.restorePaddingX',
  'textEditDrawer.restoreFontSize',
  'textEditDrawer.actionPaddingY',
  'textEditDrawer.actionPaddingX',
  'textEditDrawer.actionFontSize',
  'textEditDrawer.mobileBodyPadding',
  'textEditDrawer.mobileActionPaddingY',
  'infoBox.padding',
  'infoBox.borderWidth',
  'infoBox.radius',
  'infoBox.titleFontSize',
  'infoBox.titleLineHeight',
  'infoBox.descriptionFontSize',
  'infoBox.descriptionLineHeight',
  'infoBox.actionsInset',
  'infoBox.actionsGap',
  'infoBox.mobileButtonPaddingY',
  'alert.fontSize',
  'alert.lineHeight',
  'button.mutedBackdropBlur',
  'toggleButtonGroup.trackPadding',
  'toggleButtonGroup.itemRadius',
  'tabs.trackPadding',
  'tabs.triggerPadding',
  'tabs.triggerRadius',
  'tabs.labelSize',
]);
const legacyExpressions: Readonly<Record<string, string>> = {
  'toggleButtonGroup.trackRadius': '#{$x0_5 + $x0_25}',
  'tabs.trackRadius': '#{$rounded-border-radius + $floating-padding}',
  'tabs.labelLineHeight': '#{$x4 - $x0_5}',
  'radioButton.outlineSize': '#{$x2 + $x0_25}',
  'radioButton.checkedBorder': '#{$x0_5 + $x0_125} solid var(--vanguard-radio-classic-ring)',
};
const interpolation = /#\{\$[\w-]+\}/g;
const hasDeclarationSyntax = (value: string) =>
  /[;{}]/.test(value) || /--(?:[\w\u0080-\uFFFF-]|\\.)+\s*:/u.test(value.replace(/\/\*[\s\S]*?\*\//g, ''));

function exportedStories(file: string) {
  const path = resolve(__dirname, '..', file);
  const source = ts.createSourceFile(file, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest);
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement) && !statement.isTypeOnly &&
        statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const entry of statement.exportClause.elements) {
        if (!entry.isTypeOnly) names.add(entry.name.text);
      }
    }
    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
    if (!modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ||
        modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword)) continue;
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name) {
      names.add(statement.name.text);
    }
  }
  return names;
}

type StandaloneRow = {
  id: string;
  kind: string;
  classic: unknown;
  dark?: string;
  defaultLookDark?: string;
  verifiedAlone?: unknown;
  standaloneReason?: string;
};

const rows: StandaloneRow[] = registry.knobs;
const allowedReferences = new Set([
  ...cobrand.vars,
  ...[...readFileSync(resolve(__dirname, 'vanguard-tokens.generated.css'), 'utf8')
    .matchAll(/^\s*(--[\w-]+)\s*:/gm)].map(([, name]) => name),
]);

const length = (value: string) =>
  /^[+-]?(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:px|em|rem|vw|vh|vmin|vmax|%))$/i.test(value);
const nonnegativeLength = (value: string) => length(value) && Number.parseFloat(value) >= 0;
const parts = (value: string, max: number, accepts: (part: string) => boolean) => {
  const tokens = value.trim().split(/\s+/);
  return tokens.length <= max && tokens.every(accepts);
};
const keywords = (...values: string[]) => (value: string) => values.includes(value);
const size = (value: string) => nonnegativeLength(value) || /^(?:min-content|max-content|fit-content|stretch)$/.test(value);
const ordinarySize = (value: string) => size(value) || value === 'auto';
const maxSize = (value: string) => size(value) || value === 'none';
const gap = (value: string) => nonnegativeLength(value) || value === 'normal';
const inlineMargin = (value: string) => length(value) || value === 'auto';

// cssstyle does not validate these properties' values. Keep the static grammar to the forms we verify.
const permissiveProperties: Record<string, (value: string) => boolean> = {
  'outline-offset': (value) => length(value) && !value.endsWith('%'),
  'margin-inline': (value) => parts(value, 2, inlineMargin),
  'margin-block': (value) => parts(value, 2, inlineMargin),
  'padding-inline': (value) => parts(value, 2, nonnegativeLength),
  'padding-block': (value) => parts(value, 2, nonnegativeLength),
  'border-radius': (value) => parts(value, 4, nonnegativeLength),
  'min-width': ordinarySize,
  'min-height': ordinarySize,
  'inline-size': ordinarySize,
  'block-size': ordinarySize,
  'max-width': maxSize,
  'max-height': maxSize,
  'align-items': keywords('normal', 'stretch', 'center', 'start', 'end', 'flex-start', 'flex-end', 'baseline'),
  'place-items': keywords('normal', 'stretch', 'center', 'start', 'end'),
  'justify-content': keywords('normal', 'stretch', 'center', 'start', 'end', 'flex-start', 'flex-end',
    'space-between', 'space-around', 'space-evenly'),
  'text-align': keywords('start', 'end', 'left', 'right', 'center', 'justify', 'match-parent'),
  'flex-direction': keywords('row', 'row-reverse', 'column', 'column-reverse'),
  'display': keywords('none', 'contents', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid'),
  'position': keywords('static', 'relative', 'absolute', 'fixed', 'sticky'),
  'gap': (value) => parts(value, 2, gap),
  'column-gap': gap,
  'row-gap': gap,
  'stroke-width': (value) => nonnegativeLength(value) || /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value),
  'box-shadow': keywords('none'),
};

function acceptsWitness(id: string, property: string, value: string) {
  // Chromium validates math functions and resolves the permitted custom-property references.
  if (/\b(?:calc|min|max|clamp|var)\(/i.test(value)) return true;
  if (Object.hasOwn(permissiveProperties, property)) return permissiveProperties[property](value);
  if (property === 'border-top' && value === 'none') return true;
  if (property === 'backdrop-filter') {
    if (value === 'none') return true;
    const blur = /^blur\(([^()]*)\)$/.exec(value)?.[1];
    return !!blur && nonnegativeLength(blur) && !blur.endsWith('%');
  }
  const style = document.createElement('span').style;
  style.setProperty(property, invalidWitnessValue);
  const validates = style.getPropertyValue(property) === '';
  style.removeProperty(property);
  style.setProperty(property, witnessDeclaration(id, property, value));
  return validates && style.getPropertyValue(property) !== '';
}

describe('standalone knob status', () => {
  test('every registry row declares whether it restores classic on its own', () => {
    const missing = rows.filter(({ verifiedAlone }) => typeof verifiedAlone !== 'boolean');
    expect(missing.map(({ id }) => id)).toEqual([]);
  });

  test('verified statuses belong to token rows and unverified statuses give a reason', () => {
    const invalid = rows.filter((row) => row.verifiedAlone === true
      ? row.kind !== 'token' || row.standaloneReason !== undefined
      : !row.standaloneReason || !reasons.has(row.standaloneReason));
    expect(invalid.map(({ id }) => id)).toEqual([]);
  });

  test('classic values cannot introduce extra CSS declarations', () => {
    const actualSass = [];
    const invalid = [];
    for (const { id, classic, verifiedAlone } of rows) {
      if (typeof classic !== 'string') continue;
      if (classic.includes('#{')) {
        actualSass.push(id);
        if (!verifiedAlone && classic === legacyExpressions[id]) continue;
        if (!verifiedAlone && sassAnchors.has(id) && !hasDeclarationSyntax(classic.replace(interpolation, ''))) {
          continue;
        }
      }
      if (hasDeclarationSyntax(classic)) invalid.push(id);
    }
    expect(invalid).toEqual([]);
    expect(actualSass.sort()).toEqual([...sassAnchors, ...Object.keys(legacyExpressions)].sort());
    expect(actualSass).toHaveLength(44);
  });

  test('the release gate includes the standalone Chromium project', () => {
    const path = resolve(__dirname, '../../agentic-plans/mui-upgrade-gates/package.sh');
    expect(readFileSync(path, 'utf8')).toMatch(
      /^node node_modules\/vitest\/vitest\.mjs run --project knob-sweep --maxWorkers=2 --no-file-parallelism\b/m,
    );
  });

  test('verified rows expose CSS values that can be used as registered', () => {
    const invalid = rows.filter((row) => row.verifiedAlone === true &&
      (typeof row.classic !== 'string' || row.classic === 'unset' || row.classic.includes('#{')));
    expect(invalid.map(({ id }) => id)).toEqual([]);
  });

  test('classic values are valid for every verified consuming property', () => {
    const matrix = witnesses as Record<string, string[][]>;
    const invalid = rows.filter((row) => row.verifiedAlone === true).flatMap(({ id, classic }) => {
      if (typeof classic !== 'string') return [id];
      const unknown = [...classic.matchAll(/\bvar\(\s*([^\s,()]+)/gi)]
        .map(([, name]) => name).filter((name) => !allowedReferences.has(name));
      if (unknown.length) return [`${id} · unknown custom properties: ${unknown.join(', ')}`];
      const properties = new Set((matrix[id] ?? []).map(([, , , property]) => property));
      return [...properties].filter((property) => !acceptsWitness(id, property, classic))
        .map((property) => `${id} · ${property}: ${classic}`);
    });
    expect(invalid).toEqual([]);
  });

  test('verified rows have live fixture witnesses for their required schemes', () => {
    const verified = rows.filter((row) => row.verifiedAlone === true);
    expect(Object.keys(witnesses).sort()).toEqual(verified.map(({ id }) => id).sort());
    const matrix = witnesses as Record<string, string[][]>;
    const byId = new Map(verified.map((row) => [row.id, row]));
    for (const [id, properties] of Object.entries(initialValues as Record<string, Record<string, string>>)) {
      for (const [property, value] of Object.entries(properties)) {
        expect(matrix[id]?.some(([, , , measured]) => measured === property), id).toBe(true);
        expect(byId.get(id)?.classic, `${id} · ${property} initial marker`).toBe(value);
      }
    }
    const exportsByFile = new Map<string, Set<string>>();
    for (const row of verified) {
      const entries = matrix[row.id];
      for (const entry of entries) {
        const [fixture, scheme, state, property] = entry;
        expect(entry, row.id).toHaveLength(4);
        const parts = fixture.split('#');
        expect(parts, fixture).toHaveLength(2);
        const [file, name] = parts;
        expect(storyModules[file], fixture).toBeTypeOf('function');
        const exports = exportsByFile.get(file) ?? exportedStories(file);
        exportsByFile.set(file, exports);
        expect(exports.has(name), fixture).toBe(true);
        expect(['light', 'dark'], row.id).toContain(scheme);
        expect(['rest', 'hover', 'focus'], row.id).toContain(state);
        expect(property, row.id).toBeTruthy();
      }
      const schemes = new Set(entries.map(([, scheme]) => scheme));
      expect(schemes.has('light'), row.id).toBe(true);
      if (('dark' in row && row.dark !== undefined) || ('defaultLookDark' in row && row.defaultLookDark !== undefined)) {
        expect(schemes.has('dark'), row.id).toBe(true);
      }
    }
  });
});
