/**
 * Codemod `mui-class-selectors` (5.0 gap G7): `.Mui*` class selectors in consumer styles → the data-attribute
 * selectors of ./map.mjs. Covers .scss/.css files and string/template literals in .ts/.tsx (querySelector,
 * styled strings). Unmapped classes, state classes whose compound names no mapped part, and bare class names
 * in code (`className="Mui-selected"`, not a selector) are listed, never changed.
 */
import { applyEdits, lineOf, parse, ts } from '../lib/common.mjs';
import { SLOT_MAP, STATE_MAP, slotOf } from './map.mjs';

const TOKEN = /\.(Mui[A-Za-z]*-[A-Za-z]+|Mui-[A-Za-z]+)(?![\w-])/g;
const BARE = /(^|[\s'"`])(Mui[A-Za-z]*-[A-Za-z]+|Mui-[A-Za-z]+)(?![\w-])/g;
const BOUNDARY = /[\s,>+~{}()]/;

/**
 * Rewrites the selectors in `segment`; returns { text, rewrites: [{cls}], skips: [{cls, reason}] }.
 * `attrQuote`: the quote the emitted attribute values use (`'` inside a double-quoted JS string). Only the emitted
 * selectors use it; the rest of the segment, escaped quotes included, is left as it is.
 */
export const rewriteSelectors = (segment, { attrQuote = '"' } = {}) => {
  const emit = (selector) => (attrQuote === '"' ? selector : selector.replaceAll('"', attrQuote));
  const matches = [...segment.matchAll(TOKEN)].map((m) => ({ start: m.index, end: m.index + m[0].length, cls: m[1] }));
  const compoundOf = (pos) => {
    let a = pos;
    while (a > 0 && !BOUNDARY.test(segment[a - 1])) a -= 1;
    let b = pos;
    while (b < segment.length && !BOUNDARY.test(segment[b])) b += 1;
    return [a, b];
  };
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
      const [a, b] = compoundOf(m.start);
      const parts = matches.filter((o) => o.start >= a && o.end <= b && SLOT_MAP[o.cls]).map((o) => slotOf(o.cls));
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

export const createTransform = () => (file, text, report) => {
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
      if (raw.includes('Mui')) {
        // The map writes attribute values in double quotes; inside a double-quoted string the emitted ones use single
        // quotes (the slot names hold no apostrophe). The caller's own text, escaped quotes included, is not touched.
        const result = rewriteSelectors(raw, { attrQuote: raw[0] === '"' ? "'" : '"' });
        record(report, file, text, start, result);
        if (result.text !== raw) edits.push({ start, end: node.getEnd(), text: result.text });
        for (const m of raw.matchAll(BARE)) report.skip(file, lineOf(text, start), 'bare-class-name-in-code', m[2]);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return edits.length ? applyEdits(text, edits) : text;
};
