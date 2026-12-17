// Postconditions of the perf scenarios (plan 02 §5), as plain DOM functions: the scenarios call them in the browser,
// tools/_selftest/perf.selftest.mjs calls them in jsdom with reduced-work components (review m0-part2c finding 12).
// Each returns a list of problems (empty: the sample did the work it claims to measure); `must` throws on any.
//
// What "less work" the review showed, and what now catches it:
//   300 empty SVG elements, or paths that -> glyphChecks / glyphsDrawn: every glyph draws something (draws(): a path
//   only move ("M0 1")                       needs a drawing command), one geometry per name, 30 different geometries;
//                                            the icon timer stops only when every glyph draws (glyphsDrawn)
//   another 30 icons after an enumeration -> ICON_NAMES is pinned here; iconNameChecks: each pinned name exists
//   change
//   rows without their cells              -> tableChecks: every one of the 200 rows has its 8 cells with their text,
//                                            and the sort is checked on every row
//   transparent options, an empty box     -> visibleTextChecks on the first option at the frame that is stamped
//   an unrelated style recalculation      -> every probe's computed style changes, and returns when the step is undone
//   a missing CDP field / no profiled work-> cdpChecks, workChecks

/** The 30 icons of icon-300x30 and the styles page, pinned (Object.values(IconNames).slice(0, 30) on control 2b683654). */
export const ICON_NAMES = Object.freeze([
  'hamburger-menu', 'search', 'location', 'calendar', 'language', 'check', 'close', 'close-canvas', 'warning', 'info',
  'help', 'add', 'save', 'save-active', 'login', 'user', 'user-active', 'settings', 'settings-active', 'link', 'mail',
  'phone', 'message', 'attachment', 'download', 'upload', 'refresh', 'filter', 'home', 'home-active',
]);

export const must = (problems, what) => {
  if (problems.length) throw new Error(`perf: postcondition failed${what ? ` (${what})` : ''}: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ` ... ${problems.length - 5} more` : ''}`);
};

/** Every pinned name is a value of the archive's IconNames. */
export function iconNameChecks(IconNames) {
  const values = new Set(Object.values(IconNames ?? {}));
  const missing = ICON_NAMES.filter((n) => !values.has(n));
  return missing.length ? [`IconNames lacks ${missing.join(', ')}`] : [];
}

const DRAWABLE = 'path, circle, ellipse, rect, polygon, polyline, line';
const GEOMETRY = { path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], rect: ['x', 'y', 'width', 'height'], polygon: ['points'], polyline: ['points'], line: ['x1', 'y1', 'x2', 'y2'] };
const num = (el, a) => Number.parseFloat(el.getAttribute(a) ?? '');
/**
 * Whether an element draws something by its attributes (review m0-part2d-a finding 15): a path needs a drawing command
 * after its first move (a path of moves only, such as "M0 1", draws nothing); a circle a positive radius; an ellipse
 * and a rect positive sizes; a polygon or polyline at least two points; a line two different ends. An element whose
 * fill and stroke are both "none" draws nothing either.
 */
export function draws(el) {
  if (el.getAttribute('fill') === 'none' && (el.getAttribute('stroke') ?? 'none') === 'none') return false;
  switch (el.tagName.toLowerCase()) {
    case 'path': return /[LHVCSQTAZlhvcsqtaz]/.test((el.getAttribute('d') ?? '').replace(/^\s*[Mm][^A-Za-z]*/, ''));
    case 'circle': return num(el, 'r') > 0;
    case 'ellipse': return num(el, 'rx') > 0 && num(el, 'ry') > 0;
    case 'rect': return num(el, 'width') > 0 && num(el, 'height') > 0;
    case 'polygon': case 'polyline': return ((el.getAttribute('points') ?? '').trim().split(/[\s,]+/).filter(Boolean).length >= 4);
    case 'line': return num(el, 'x1') !== num(el, 'x2') || num(el, 'y1') !== num(el, 'y2');
    default: return false;
  }
}
/** The geometry of a glyph: its drawing elements and their geometry attributes, in document order. '' when none. */
export function glyphGeometry(svg) {
  const parts = [];
  for (const el of svg.querySelectorAll(DRAWABLE)) {
    if (!draws(el)) continue;
    const tag = el.tagName.toLowerCase();
    parts.push(`${tag}(${(GEOMETRY[tag] ?? []).map((a) => el.getAttribute(a) ?? '').join(',')})`);
  }
  return parts.join(';');
}
/**
 * The stamp predicate of icon-300x30: `count` icon slots under root, each with an SVG that draws something now. The
 * time is taken when this holds, not when the SVG shells exist (review m0-part2d-a finding 15).
 */
export function glyphsDrawn(root, count) {
  const slots = root.querySelectorAll('[data-slot="icon"]');
  if (slots.length !== count) return false;
  for (const slot of slots) {
    const svg = slot.querySelector('svg');
    if (!svg) return false;
    let ok = false;
    for (const el of svg.querySelectorAll(DRAWABLE)) if (draws(el)) { ok = true; break; }
    if (!ok) return false;
  }
  return true;
}

/**
 * Icons rendered in order names[i % names.length]: `count` icon slots, each with an SVG that draws something; every
 * instance of one name draws the same geometry, and the names draw `names.length` different geometries.
 */
export function glyphChecks(root, count, names = ICON_NAMES) {
  const problems = [];
  const slots = [...root.querySelectorAll('[data-slot="icon"]')];
  if (slots.length !== count) problems.push(`${slots.length} icon slots, expected ${count}`);
  const byName = new Map();
  slots.forEach((slot, i) => {
    const svg = slot.querySelector('svg');
    if (!svg) { problems.push(`icon ${i} has no svg`); return; }
    const g = glyphGeometry(svg);
    if (!g) { problems.push(`icon ${i} (${names[i % names.length]}) draws nothing`); return; }
    const name = names[i % names.length];
    if (!byName.has(name)) byName.set(name, g);
    else if (byName.get(name) !== g) problems.push(`icon ${i} (${name}) draws another glyph than the first ${name}`);
  });
  const distinct = new Set(byName.values()).size;
  if (!problems.length && distinct !== names.length) problems.push(`${distinct} different glyphs for ${names.length} names`);
  return problems.slice(0, 20);
}

/**
 * A table of `rows` (each an array of the 8 cell texts, in display order) under `root`: the header has `columns`
 * cells, every body row has exactly as many cells as its expected row, each cell's text equals the expected text.
 */
export function tableChecks(root, columns, rows) {
  const problems = [];
  const head = root.querySelectorAll('thead tr > *');
  if (head.length !== columns.length) problems.push(`${head.length} header cells, expected ${columns.length}`);
  [...head].forEach((c, i) => { if (columns[i] !== undefined && (c.textContent ?? '').trim() !== columns[i]) problems.push(`header cell ${i} is "${c.textContent}", expected "${columns[i]}"`); });
  const body = [...root.querySelectorAll('tbody tr')];
  if (body.length !== rows.length) problems.push(`${body.length} body rows, expected ${rows.length}`);
  body.forEach((tr, r) => {
    const want = rows[r];
    if (!want) return;
    const cells = [...tr.children];
    if (cells.length !== want.length) { problems.push(`row ${r} has ${cells.length} cells, expected ${want.length}`); return; }
    cells.forEach((c, i) => { if ((c.textContent ?? '').trim() !== String(want[i])) problems.push(`row ${r} cell ${i} is "${(c.textContent ?? '').trim()}", expected "${want[i]}"`); });
  });
  return problems.slice(0, 20);
}

const alpha = (color) => {
  if (!color || color === 'transparent') return 0;
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length >= 4 ? Number.parseFloat(parts[3]) : 1;
};
/**
 * The element is visible now: it has a box, and neither it nor an ancestor is display:none, visibility other than
 * visible, or opacity 0; its text colour is not transparent.
 */
export function visibleChecks(el, win = globalThis.window) {
  if (!el) return ['no element'];
  const problems = [];
  const r = el.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) problems.push(`no box (${r.width}x${r.height})`);
  const own = win.getComputedStyle(el);
  if (own.visibility !== 'visible') problems.push(`visibility ${own.visibility}`);
  if (alpha(own.color) === 0) problems.push(`text colour ${own.color}`);
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const cs = win.getComputedStyle(n);
    if (cs.display === 'none') { problems.push(`display none on ${n.tagName.toLowerCase()}`); break; }
    if (Number.parseFloat(cs.opacity) === 0) { problems.push(`opacity 0 on ${n.tagName.toLowerCase()}`); break; }
  }
  return problems;
}

export const STYLE_PROPS = Object.freeze(['color', 'background-color', 'border-top-color', 'border-top-width', 'border-top-left-radius', 'font-family', 'font-size', 'font-weight', 'padding-top', 'padding-left', 'height', 'box-shadow']);
/** The computed values of STYLE_PROPS, one string per element (review m0-part2d-a finding 15: per probe, not joined). */
export function styleSnapshot(elements, win = globalThis.window) {
  return elements.map((el) => { const cs = win.getComputedStyle(el); return STYLE_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join('|'); });
}
/**
 * A style step changed what it claims to change: EVERY probe's computed style differs between `before` and `after`
 * (one changed property on one probe is not enough). `names` labels the probes in messages.
 */
export function styleChangedChecks(before, after, what, names = []) {
  if (!Array.isArray(before) || !Array.isArray(after) || !before.length || before.length !== after.length) return [`${what}: probe snapshots missing or of different length`];
  return before.flatMap((b, i) => (b === after[i] ? [`${what}: the computed style of probe ${names[i] ?? i} did not change`] : []));
}
/** Two snapshots are the same state (a step and its inverse: the look switched back, the sheet enabled again). */
export function styleSameChecks(a, b, what, names = []) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return [`${what}: probe snapshots missing or of different length`];
  return a.flatMap((x, i) => (x !== b[i] ? [`${what}: probe ${names[i] ?? i} is not back in its earlier state`] : []));
}

/**
 * The element is visible and shows `text` now (the Select's stamp, review m0-part2d-a finding 15: an empty visible box
 * before its text appears does not count).
 */
export function visibleTextChecks(el, text, win = globalThis.window) {
  const p = visibleChecks(el, win);
  if (el && !(el.textContent ?? '').includes(text)) p.push(`shows "${(el.textContent ?? '').trim().slice(0, 40)}", not "${text}"`);
  return p;
}

/** CDP Performance.getMetrics must carry every field as a finite number. */
export const CDP_FIELDS = Object.freeze(['RecalcStyleDuration', 'LayoutDuration', 'RecalcStyleCount', 'LayoutCount']);
export function cdpChecks(m) {
  return CDP_FIELDS.filter((f) => typeof m?.[f] !== 'number' || !Number.isFinite(m[f])).map((f) => `CDP Performance.getMetrics has no ${f} (got ${JSON.stringify(m?.[f])})`);
}
/** The Profiler saw at least one commit with render work. */
export const workChecks = (commits, actual, what) => (commits >= 1 && actual > 0 ? [] : [`no profiled render work for ${what} (commits ${commits}, actualDuration ${actual})`]);
