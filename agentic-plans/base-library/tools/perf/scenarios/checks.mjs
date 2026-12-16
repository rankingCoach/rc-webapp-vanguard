// Postconditions of the perf scenarios (plan 02 §5), as plain DOM functions: the scenarios call them in the browser,
// tools/_selftest/perf.selftest.mjs calls them in jsdom with reduced-work components (review m0-part2c finding 12).
// Each returns a list of problems (empty: the sample did the work it claims to measure); `must` throws on any.
//
// What "less work" the review showed, and what now catches it:
//   300 empty SVG elements                -> glyphChecks: every glyph has drawable geometry, one geometry per name,
//                                            30 different geometries
//   another 30 icons after an enumeration -> ICON_NAMES is pinned here; iconNameChecks: each pinned name exists
//   change
//   rows without their cells              -> tableChecks: every one of the 200 rows has its 8 cells with their text,
//                                            and the sort is checked on every row
//   transparent options                   -> visibleChecks on the first option at the moment it is stamped
//   an unrelated style recalculation      -> styleSnapshot before and after the step must differ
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
/** The geometry of a glyph: its drawable elements and their geometry attributes, in document order. '' when none. */
export function glyphGeometry(svg) {
  const parts = [];
  for (const el of svg.querySelectorAll(DRAWABLE)) {
    const tag = el.tagName.toLowerCase();
    const attrs = (GEOMETRY[tag] ?? []).map((a) => el.getAttribute(a) ?? '');
    if (attrs.some((v) => v.trim() !== '' && v.trim() !== '0')) parts.push(`${tag}(${attrs.join(',')})`);
  }
  return parts.join(';');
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
/** The computed values of STYLE_PROPS on each element, as one string. */
export function styleSnapshot(elements, win = globalThis.window) {
  return elements.map((el) => { const cs = win.getComputedStyle(el); return STYLE_PROPS.map((p) => cs.getPropertyValue(p)).join('|'); }).join('||');
}
/** A style step changed what it claims to change: the snapshots differ. */
export const styleChangedChecks = (before, after, what) => (before === after ? [`${what}: no computed style of the probe elements changed`] : []);

/** CDP Performance.getMetrics must carry every field as a finite number. */
export const CDP_FIELDS = Object.freeze(['RecalcStyleDuration', 'LayoutDuration', 'RecalcStyleCount', 'LayoutCount']);
export function cdpChecks(m) {
  return CDP_FIELDS.filter((f) => typeof m?.[f] !== 'number' || !Number.isFinite(m[f])).map((f) => `CDP Performance.getMetrics has no ${f} (got ${JSON.stringify(m?.[f])})`);
}
/** The Profiler saw at least one commit with render work. */
export const workChecks = (commits, actual, what) => (commits >= 1 && actual > 0 ? [] : [`no profiled render work for ${what} (commits ${commits}, actualDuration ${actual})`]);
