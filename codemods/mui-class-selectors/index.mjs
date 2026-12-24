/**
 * Codemod `mui-class-selectors` (5.0 gap G7): `.Mui*` class selectors in consumer styles → the data-attribute
 * selectors of ./map.mjs. Covers .scss/.css files and string/template literals in .ts/.tsx (querySelector,
 * styled strings). Unmapped classes, state classes whose compound names no mapped part, and bare class names
 * in code (`className="Mui-selected"`, not a selector) are listed, never changed. Reads of the design-language tokens
 * 5.0 removed are listed too, each with its successor from ../dl-token-migration.md (the one table), never changed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyEdits, lineOf, parse, ts } from '../lib/common.mjs';
import { SLOT_MAP, STATE_MAP, slotOf } from './map.mjs';

const TOKEN = /\.(Mui[A-Za-z]*-[A-Za-z]+|Mui-[A-Za-z]+)(?![\w-])/y;
const BARE = /(^|[\s'"`])(Mui[A-Za-z]*-[A-Za-z]+|Mui-[A-Za-z]+)(?![\w-])/g;
const BOUNDARY = /[\s,>+~{}()]/;

// Match class tokens only in selector syntax. Preserve the JS source text by interpreting its quote escapes
// during the scan, then applying replacements at the original offsets.
const classTokens = (segment, inLiteral, state = { inAttribute: false, quote: undefined }) => {
  const tokens = [];
  let escaped = false;
  let compound = 0;
  for (let i = 0; i < segment.length; i++) {
    let char = segment[i];
    if (inLiteral && char === '\\' && /[\\'"]/.test(segment[i + 1] ?? '')) char = segment[++i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\') {
      escaped = true;
      continue;
    }
    if (state.quote) {
      if (char === state.quote) state.quote = undefined;
      continue;
    }
    if (char === '"' || char === "'") {
      state.quote = char;
      continue;
    }
    if (char === '[') state.inAttribute = true;
    if (char === ']') state.inAttribute = false;
    if (state.inAttribute) continue;
    if (char === '/' && segment[i + 1] === '*') {
      const end = segment.indexOf('*/', i + 2);
      if (end === -1) break;
      i = end + 1;
    } else if (BOUNDARY.test(char)) {
      compound++;
    } else if (char === '.') {
      TOKEN.lastIndex = i;
      const match = TOKEN.exec(segment);
      if (match?.index === i) {
        tokens.push({ start: i, end: i + match[0].length, cls: match[1], compound });
        i += match[0].length - 1;
      }
    }
  }
  return tokens;
};

/**
 * Rewrites the selectors in `segment`; returns { text, rewrites: [{cls}], skips: [{cls, reason}] }.
 * `attrQuote`: the quote the emitted attribute values use (`'` inside a double-quoted JS string). Only the emitted
 * selectors use it; the rest of the segment, escaped quotes included, is left as it is.
 */
export const rewriteSelectors = (segment, { attrQuote = '"', inLiteral = false, state } = {}) => {
  const emit = (selector) => (attrQuote === '"' ? selector : selector.replaceAll('"', attrQuote));
  const matches = classTokens(segment, inLiteral, state);
  const edits = [];
  const rewrites = [];
  const skips = [];
  for (const m of matches) {
    if (SLOT_MAP[m.cls]) {
      edits.push({ start: m.start, end: m.end, text: emit(SLOT_MAP[m.cls].to) });
      rewrites.push({ cls: m.cls });
      continue;
    }
    if (STATE_MAP[m.cls]) {
      const parts = matches.filter((o) => o.compound === m.compound && SLOT_MAP[o.cls]).map((o) => slotOf(o.cls));
      const attr = parts.map((slot) => STATE_MAP[m.cls][slot]).find(Boolean);
      if (attr) {
        edits.push({ start: m.start, end: m.end, text: emit(attr) });
        rewrites.push({ cls: m.cls });
      } else
        skips.push({
          cls: m.cls,
          reason: parts.length
            ? 'state-class-on-a-part-without-that-attribute'
            : 'state-class-without-part-in-compound',
        });
      continue;
    }
    skips.push({ cls: m.cls, reason: 'unmapped-class' });
  }
  return { text: applyEdits(segment, edits), rewrites, skips };
};

const record = (report, file, text, offset, result) => {
  for (const r of result.rewrites) report.count(`.${r.cls}`);
  for (const s of result.skips) report.skip(file, lineOf(text, offset), s.reason, `.${s.cls}`);
};

const NO_SUCCESSOR = 'removed, no successor';

// Two names the 5.0 line dropped before the table was written; they have no successor.
const SUCCESSORS = new Map([
  ['--dl-data-alt-strong', NO_SUCCESSOR],
  ['--dl-tint-press', NO_SUCCESSOR],
]);

const cell = (value) => value.trim().replace(/^`|`$/g, '');

const MIGRATION_TABLE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dl-token-migration.md');

const readMigrationRows = () => {
  for (const line of fs.readFileSync(MIGRATION_TABLE, 'utf8').split('\n')) {
    const cells = line.split('|').slice(1, -1).map(cell);
    if (cells.length !== 4 || !cells[0].startsWith('--dl-')) continue;
    const [oldVar, , newVar, newId] = cells;
    SUCCESSORS.set(oldVar, newVar === 'removed' ? NO_SUCCESSOR : `${newVar} (${newId})`);
  }
};

readMigrationRows();

const REMOVED_TOKENS = new RegExp(
  `(?:${[...SUCCESSORS.keys()].sort((a, b) => b.length - a.length).join('|')})(?![\\w-])`,
  'g',
);

export const createTransform = () => (file, text, report) => {
  for (const m of text.matchAll(REMOVED_TOKENS)) {
    report.skip(file, lineOf(text, m.index), 'removed-token', `${m[0]} -> ${SUCCESSORS.get(m[0])}`);
  }
  if (!text.includes('Mui')) return text;
  if (/\.(s?css|sass|less)$/.test(file)) {
    const result = rewriteSelectors(text);
    // line numbers per occurrence: re-scan for the skipped ones
    for (const r of result.rewrites) report.count(`.${r.cls}`);
    let from = 0;
    for (const s of result.skips) {
      const at = text.indexOf(`.${s.cls}`, from);
      report.skip(file, lineOf(text, Math.max(at, 0)), s.reason, `.${s.cls}`);
      if (at >= 0) from = at + 1;
    }
    return result.text;
  }
  const sf = parse(file, text);
  const edits = [];
  const templateStates = new WeakMap();
  const visit = (node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const start = node.getStart(sf);
      const raw = text.slice(start, node.getEnd());
      let state;
      if (ts.isTemplateHead(node)) {
        // An interpolation can split a quoted attribute value across template segments.
        state = { inAttribute: false, quote: undefined };
        templateStates.set(node.parent, state);
      } else if (ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
        state = templateStates.get(node.parent.parent);
      }
      if (state || raw.includes('Mui')) {
        // The map writes double quotes. Inside a double-quoted JS string the emitted selectors use single quotes.
        const contentEnd = raw.length - (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) ? 2 : 1);
        const content = raw.slice(1, contentEnd);
        const result = rewriteSelectors(content, { attrQuote: raw[0] === '"' ? "'" : '"', inLiteral: true, state });
        record(report, file, text, start, result);
        if (result.text !== content) edits.push({ start: start + 1, end: start + contentEnd, text: result.text });
        for (const m of raw.matchAll(BARE)) report.skip(file, lineOf(text, start), 'bare-class-name-in-code', m[2]);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return edits.length ? applyEdits(text, edits) : text;
};
