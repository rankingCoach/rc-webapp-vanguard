#!/usr/bin/env node
/**
 * The one writer of everything an agent reads about Vanguard, run at the end of the library build so it ships in the
 * tarball and matches the installed version:
 *   docs/llms.txt                     index of every export, quick start, theme tokens
 *   docs/components/<Name>.md         one page per value export of src/index.ts
 *   docs/mcp/vanguard-mcp.json        the data `vanguard mcp` serves (scripts/agent-mcp-data.mjs, scripts/vanguard-mcp.mjs)
 *   docs/theme/host-theme.template.css  what a host copies to theme Vanguard (scripts/agent-theme.mjs)
 *   skills/vanguard/SKILL.md          the agent skill (scripts/agent-skill.mjs)
 * All of it is build output: gitignored, never committed, shipped through package.json `files`. A tracked copy would
 * change with every commit that changes what it describes, and a build in a clean worktree would modify it. Inputs, all in the repo: src/index.ts and src/index-wordpress.ts (export lists),
 * src/exports-meta/*.json (summaries), the TS compiler path of scripts/generate-exports-props.js (props), the `args`
 * of each component's stories/*.story.tsx (usage examples), data-slot literals in its source (DOM contract), and the
 * package facts of scripts/agent-surface.mjs (package.json `exports`, peers and scripts, src/tiers.json, the knobs
 * registry, dist/ as built: the stylesheet for the theme template). No import path, dependency or version is written by
 * hand: they come from those facts.
 *
 * Deterministic: sorted, no timestamps, no absolute paths. Checked by scripts/_agent-docs.spec.ts,
 * scripts/_agent-surface.spec.ts and scripts/_host-theme.spec.ts.
 *
 * Usage: node scripts/generate-agent-docs.mjs [outDir] [--dist <dir>] [--skill <file> | --no-skill]
 *   outDir default docs; the skill is written to skills/vanguard/SKILL.md when outDir is the default, else only with
 *   --skill. --dist reads the build facts from another built dist (default: dist).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildMcpData, MCP_DATA_FILE } from './agent-mcp-data.mjs';
import { buildSkill, GENERATED_MARKER } from './agent-skill.mjs';
import { exportFacts, packageFacts, themeFacts } from './agent-surface.mjs';
import { buildHostTheme, HOST_THEME_FILE } from './agent-theme.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = '@rankingcoach/vanguard';
const MAX_TYPE_LENGTH = 90;

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const read = (p) => fs.readFileSync(p, 'utf8');

/** Value names exported by an entry file (`export { A, B as C } from`, `export const A`). Types are skipped. */
export const parseEntryExports = (file) => {
  const src = read(file);
  const names = new Set();
  for (const m of src.matchAll(/export\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(',')) {
      const p = part.trim();
      if (!p || p.startsWith('type ')) continue;
      names.add(p.split(/\s+as\s+/).pop().trim());
    }
  }
  for (const m of src.matchAll(/export\s+(?:const|function|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\*\s*as\s+([A-Za-z0-9_$]+)\s+from/g)) names.add(m[1]);
  return names;
};

/** Strips `import("/abs/path").` prefixes so no local path leaks into the docs. */
const cleanType = (t) => (t || '').replace(/import\("[^"]*"\)\./g, '').replace(/\s+/g, ' ').trim();

/** Short form of a type: long unions (typically MUI-derived) are cut at a member boundary. */
export const shortType = (t) => {
  const c = cleanType(t);
  if (c.length <= MAX_TYPE_LENGTH) return c;
  const cut = c.slice(0, MAX_TYPE_LENGTH);
  const bar = cut.lastIndexOf(' | ');
  return `${(bar > 20 ? cut.slice(0, bar) : cut).trim()} | …`;
};

// JSX (`data-slot="x"`, `data-slot={'x'}`) and object-key form (`{ 'data-slot': 'x' }`, props built for an element).
const SLOT_RE = /(?:data-slot=(?:\{\s*)?|['"]data-slot['"]\s*:\s*)['"`]([a-z0-9-]+)['"`]/g;
const STATE_RE = /\b(data-(?!slot\b|testid\b)[a-z][a-z0-9-]*)=/g;

/**
 * data-slot values and state attributes in a source file, in the same-folder files it imports or re-exports (its own
 * parts, e.g. DatePicker → DatePickerShell → DateField / DateCalendar), and in the src/primitives files those import.
 */
const resolveSource = (from, spec) => {
  const base = path.resolve(path.dirname(from), spec);
  for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts']) if (fs.existsSync(base + ext)) return base + ext;
  return null;
};
export const scrapeSlots = (file) => {
  const files = [file];
  const dir = path.dirname(file);
  for (let i = 0; i < files.length; i++) {
    const src = read(files[i]);
    for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      const sameFolder = spec.startsWith('./') && !spec.slice(2).includes('/');
      if (!sameFolder && !/primitives\//.test(spec)) continue;
      const target = resolveSource(files[i], spec);
      if (!target || files.includes(target) || /\.(spec|stories|story|test)\.|\.reference\.|Fallback\./.test(target)) continue;
      if (sameFolder && path.dirname(target) !== dir) continue;
      files.push(target);
    }
  }
  const slots = new Set();
  const states = new Set();
  for (const f of files) {
    const s = read(f);
    for (const m of s.matchAll(SLOT_RE)) slots.add(m[1]);
    if (s.includes('data-slot')) for (const m of s.matchAll(STATE_RE)) states.add(m[1]);
  }
  return { slots: [...slots].sort(), states: [...states].sort(), files: files.map(rel) };
};

const prodFiles = (dir) =>
  fs
    .readdirSync(dir, { recursive: true })
    .map((f) => path.join(dir, String(f)))
    .filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.(spec|stories|story|test)\./.test(f) && !f.includes(`${path.sep}stories${path.sep}`));

/** True when the component's own folder still imports MUI at runtime (plan §23: internals pending rebuild). */
const usesMui = (file) => {
  const dir = path.dirname(file);
  if (!dir.includes(`${path.sep}src${path.sep}core${path.sep}`) && !dir.includes(`${path.sep}src${path.sep}common${path.sep}`)) return false;
  return prodFiles(dir)
    .filter((f) => !/(^|[\\/])_[^\\/]*\.reference\.tsx?$|mui-reference\.tsx?$|Fallback\.tsx?$/.test(f))
    .some((f) => /^\s*import\s+(?!type\b)[^;]*from\s+['"]@mui\//m.test(read(f)));
};

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const INTERNAL_HOST_RE = /\b[a-z0-9.-]*rankingcoach\.(?:com|de|net|io|local)\b/i;
const ABS_PATH_RE = /(?:\/Users\/|\/home\/|[A-Z]:\\)/;
const MAX_ARGS_EXAMPLES = 3;
const MAX_EXAMPLE_JSX = 320;

/** JSX attribute for one story arg, or null when the value is not a plain literal (then the story is skipped). */
const attrFor = (ts, key, node, exported, uses, consts = new Map()) => {
  const lit = (n) => {
    while (n && (ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isParenthesizedExpression(n))) n = n.expression;
    if (ts.isIdentifier(n) && consts.has(n.text)) return lit(consts.get(n.text));
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && consts.has(n.expression.text)) {
      let obj = consts.get(n.expression.text);
      while (obj && (ts.isAsExpression(obj) || ts.isSatisfiesExpression?.(obj))) obj = obj.expression;
      if (obj && ts.isObjectLiteralExpression(obj)) {
        const prop = obj.properties.find((pr) => ts.isPropertyAssignment(pr) && pr.name && pr.name.getText() === n.name.text);
        return prop ? lit(prop.initializer) : null;
      }
      return null;
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return JSON.stringify(n.text);
    if (ts.isNumericLiteral(n)) return n.text;
    if (n.kind === ts.SyntaxKind.TrueKeyword) return 'true';
    if (n.kind === ts.SyntaxKind.FalseKeyword) return 'false';
    if (n.kind === ts.SyntaxKind.NullKeyword) return 'null';
    if (ts.isPrefixUnaryExpression(n) && ts.isNumericLiteral(n.operand)) return `-${n.operand.text}`;
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && exported.has(n.expression.text)) {
      uses.add(n.expression.text);
      return `${n.expression.text}.${n.name.text}`;
    }
    if (ts.isArrayLiteralExpression(n)) {
      const items = n.elements.map(lit);
      return items.includes(null) ? null : `[${items.join(', ')}]`;
    }
    if (ts.isObjectLiteralExpression(n)) {
      const items = n.properties.map((pr) => {
        if (!ts.isPropertyAssignment(pr)) return null;
        const v = lit(pr.initializer);
        const k = ts.isIdentifier(pr.name) ? pr.name.text : ts.isStringLiteral(pr.name) ? JSON.stringify(pr.name.text) : null;
        return v === null || k === null ? null : `${k}: ${v}`;
      });
      return items.includes(null) ? null : `{ ${items.join(', ')} }`;
    }
    return null;
  };
  const v = lit(node);
  if (v === null) return null;
  if (v === 'true') return key;
  if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !node.text.includes('"')) return `${key}=${v}`;
  return `${key}={${v}}`;
};


/** Top-level `const` initialisers of a story file and of the relative modules it imports (helpers like testMessages). */
const collectConsts = (ts, sf, file) => {
  const consts = new Map();
  const addFrom = (source, onlyNames) => {
    for (const st of source.statements) {
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (!onlyNames || onlyNames.has(d.name.text))) consts.set(d.name.text, d.initializer);
      }
    }
  };
  addFrom(sf);
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.moduleSpecifier.text.startsWith('.')) continue;
    const names = new Set((st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings) ? st.importClause.namedBindings.elements : []).map((e) => e.name.text));
    if (!names.size) continue;
    const base = path.resolve(path.dirname(file), st.moduleSpecifier.text);
    const target = ['.ts', '.tsx', '/index.ts'].map((e) => base + e).find((f) => fs.existsSync(f));
    if (!target) continue;
    addFrom(ts.createSourceFile(target, read(target), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), names);
  }
  return consts;
};

/**
 * Usage examples generated from story `args` (not story source): `import { X } from '<pkg>'` plus the JSX the args
 * describe. Plain identifiers and `helper.key` lookups resolve through top-level consts of the story file and its
 * relative imports (e.g. `testMessages.danger`). Stories with a custom `render`, spread args or other non-literal values are skipped; event-handler and test-id
 * args (`on*`, `testId`) are dropped. At most three examples with distinct args.
 */
const examplesFor = (name, file, exported) => {
  const dir = path.dirname(file);
  if (path.basename(dir) !== name) return [];
  const storyDir = path.join(dir, 'stories');
  // stories/*.story.tsx first, then the folder's own collected _*.stories.tsx files.
  const storyFiles = [
    ...(fs.existsSync(storyDir) ? fs.readdirSync(storyDir).filter((x) => x.endsWith('.story.tsx')).sort().map((x) => path.join(storyDir, x)) : []),
    ...fs.readdirSync(dir).filter((x) => /^_.*\.stories\.tsx$/.test(x)).sort().map((x) => path.join(dir, x)),
  ];
  if (!storyFiles.length) return [];
  const ts = require('typescript5');
  const seen = new Set();
  const out = [];
  for (const file of storyFiles) {
    const f = path.basename(file);
    const src = read(file);
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const consts = collectConsts(ts, sf, file);
    for (const stmt of sf.statements) {
      if (!ts.isVariableStatement(stmt) || !stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
      for (const decl of stmt.declarationList.declarations) {
        const init = decl.initializer;
        if (!init || !ts.isObjectLiteralExpression(init)) continue;
        const keys = init.properties.map((p) => (p.name && ts.isIdentifier(p.name) ? p.name.text : '?'));
        if (keys.includes('render') || init.properties.some((p) => ts.isSpreadAssignment(p))) continue;
        const argsProp = init.properties.find((p) => ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'args');
        if (!argsProp || !ts.isObjectLiteralExpression(argsProp.initializer)) continue;
        const uses = new Set([name]);
        const attrs = [];
        let children = null;
        let ok = true;
        for (const p of argsProp.initializer.properties) {
          if (!ts.isPropertyAssignment(p)) {
            ok = false;
            break;
          }
          const key = ts.isIdentifier(p.name) ? p.name.text : ts.isStringLiteral(p.name) ? p.name.text : null;
          if (!key || /^on[A-Z]/.test(key) || key === 'testId' || key.startsWith('data-')) continue;
          if (key === 'children') {
            const v = attrFor(ts, 'children', p.initializer, exported, uses, consts);
            if (v === null || !/^children=".*"$|^children=\{".*"\}$/.test(v)) {
              ok = false;
              break;
            }
            children = JSON.parse(v.replace(/^children=\{?/, '').replace(/\}?$/, ''));
            continue;
          }
          if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
            ok = false;
            break;
          }
          const a = attrFor(ts, key, p.initializer, exported, uses, consts);
          if (a === null) {
            ok = false;
            break;
          }
          attrs.push(a);
        }
        if (!ok || (!attrs.length && children === null)) continue;
        const open = [name, ...attrs].join(' ');
        const jsx = children !== null ? `<${open}>${children}</${name}>` : `<${open} />`;
        // Long literal data (chart series, big option lists) makes a poor usage example; skip it.
        if (jsx.length > MAX_EXAMPLE_JSX || seen.has(jsx) || EMAIL_RE.test(jsx) || INTERNAL_HOST_RE.test(jsx) || ABS_PATH_RE.test(jsx)) continue;
        seen.add(jsx);
        out.push(`import { ${[...uses].sort().join(', ')} } from '${PKG}';\n\n${jsx}`);
        if (out.length >= MAX_ARGS_EXAMPLES) return out;
      }
    }
  }
  return out;
};

/**
 * Plan §23 ("Paths still on MUI") is more precise than a folder-level `@mui` import for components that are partly on
 * the own core. `null` = fully on the own core (no note even if the folder still imports MUI for a type or a fallback).
 */
const MUI_NOTES = {
  Input: 'Outlined text field: own core. Filled/standard variants (`textFieldProps.variant`) and a custom `inputComponent`: pending rebuild (MUI).',
  Textarea: 'Outlined multiline field: own core. Filled/standard variants: pending rebuild (MUI).',
  Select: 'Outlined select and its menu: own core. Native select (`SelectProps.native`) and filled/standard variants: pending rebuild (MUI).',
  ToggleButton: null,
  ToggleButtonGroup: null,
  PopoverPopper: 'Positioning: own core (own Popper). The surrounding popper shell: pending rebuild (MUI).',
  MenuItem: 'Inside Select and Menu it renders the own-core menu option; standalone rendering: pending rebuild (MUI).',
  Autocomplete:
    'Own core for the props Vanguard and rc-webapp pass. Consumer `slots`, `slotProps`, `componentsProps`, `sx`, `ListboxProps`, `ListboxComponent`, `ChipProps`, `PaperComponent`, `PopperComponent` or `renderGroup`: MUI Autocomplete route (pending rebuild).',
  Menu: 'Own core for the modelled props, slots and items. Right-to-left, unmodelled props or slots, or function slot props: MUI Menu route (pending rebuild).',
  ProgressBar: '`determinate` and `indeterminate`: own core. `buffer` and `query`: MUI LinearProgress route (pending rebuild).',
  AppBar: 'Own core for the modelled props (the Navbar shape). Other props (e.g. `sx`, `component`, `classes`): MUI AppBar route (pending rebuild).',
  Toolbar: 'Own core for the modelled props. Other props (e.g. `sx`, `component`, `classes`): MUI Toolbar route (pending rebuild).',
  Snackbar: 'Own core for the modelled props. Any other prop: MUI Snackbar route (pending rebuild).',
  Popover: 'Own core, including positioning. Popper options the own Popper does not support, `slots` or `component`: MUI Popper route (pending rebuild).',
  InputBase:
    'Outlined text and select fields: own core, including a custom `inputComponent`. Filled/standard variants, a native select, MUI `classes`/`slots`/`sx`/`inputProps` on the input, or function-valued slot props: MUI TextField route (pending rebuild).',
};

/**
 * Static part names of `export const <name> = Object.assign(<any identifier>, { Root, … })` or of a plain
 * `export const <name> = { Root: …, … }` (casts and parentheses unwrapped); null for anything else. The first key must
 * be `Root`, so an ordinary exported object is not mistaken for parts.
 */
export const staticsOfSource = (text, name) => {
  const ts = require('typescript5');
  const sf = ts.createSourceFile('parts.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st) || !st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    for (const d of st.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || d.name.text !== name || !d.initializer) continue;
      let init = d.initializer;
      while (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init) || ts.isParenthesizedExpression(init)) init = init.expression;
      const assign =
        ts.isCallExpression(init) &&
        ts.isPropertyAccessExpression(init.expression) &&
        ts.isIdentifier(init.expression.expression) &&
        init.expression.expression.text === 'Object' &&
        init.expression.name.text === 'assign' &&
        init.arguments.length === 2 &&
        ts.isIdentifier(init.arguments[0]) &&
        ts.isObjectLiteralExpression(init.arguments[1])
          ? init.arguments[1]
          : null;
      const obj = assign ?? (ts.isObjectLiteralExpression(init) ? init : null);
      if (!obj) return null;
      const keys = obj.properties.map((p) =>
        (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && ts.isIdentifier(p.name) ? p.name.text : null,
      );
      return keys.length && !keys.includes(null) && keys[0] === 'Root' ? keys : null;
    }
  }
  return null;
};

/**
 * Hand-written docs of the compound parts (plan §41.7). Rows: [part, element / slot, notes], in the order of the
 * statics in code. The build fails when a row set and the statics in code differ (partsRows), so the docs cannot drift.
 */
export const PARTS = {
  Autocomplete: {
    rows: [
      ['Root', 'no element of its own: renders the bare own autocomplete', "The primitive's props (`options`, `value`, `onChange`, ...) without `renderInput` / `renderOption`, which the parts provide; other props pass through."],
      ['Input', 'none: renders your text field', '`render(params)` renders the input (it replaces `renderInput`). Required.'],
      ['Listbox', '`autocomplete-listbox`', "Its props go on the listbox and win over Root's `slotProps.listbox` (an object or an `(ownerState) => props` function)."],
      ['Option', '`autocomplete-option`', '`render(props, option, state, ownerState)` renders one option (it replaces `renderOption`): spread `props` onto your element and pass `key` separately.'],
    ],
    after: [
      'Input, Listbox and Option must be direct children of `<Autocomplete.Root>` (fragments are fine) and throw anywhere else; Root throws without an Input.',
      '`Autocomplete` itself (formconfig, adornments, validation) is unchanged. The parts are the bare autocomplete: no `formconfig`.',
    ],
  },
  Menu: {
    rows: [
      ['Root', 'none (state and context only)', '`open` / `defaultOpen`, `onOpenChange(open, details)` (`ChangeDetails`: `reason`, native `event`, `source`, `cancel()`); reason: `trigger-press`, `escape-key`, `outside-press`, `focus-out`. `cancel()` keeps an uncontrolled menu as it is. `anchorEl` defaults to the Trigger. Item clicks do not close the menu by themselves: close it from your handler (controlled `open`).'],
      ['Trigger', '`<button>` (default), `menu-trigger`', 'Default `type="button"`, `aria-haspopup="menu"`, `aria-expanded`, `data-open`. `render` prop (element, or a function of `(props, { open })`). Your `onClick` runs first; `event.preventDefault()` there skips the toggle.'],
      ['Popup', '`menu-popup`, `menu-paper`, `menu-list`', 'Takes the popup props except `open` / `anchorEl` / `onClose`, which come from Menu.Root.'],
      ['Item', '`menu-option`', 'The `MenuItem` component.'],
    ],
    after: ['Trigger and Popup throw outside `<Menu.Root>`; Menu.Item needs no Root. `Menu` itself is unchanged (same props, same DOM).'],
  },
  Modal: {
    rows: [
      ['Root', '`.rc-modal` and the content panel', '`Modal` itself (`Modal.Root === Modal`).'],
      ['Header', '`modal-header`', '`ModalHeader` (`Modal.Header === ModalHeader`).'],
      ['Body', '`modal-body`', '`ModalBody`.'],
      ['Footer', '`modal-footer`', '`ModalFooter`.'],
    ],
    after: [
      'Aliases only: either name works. There is no `Modal.Backdrop`: Modal renders no backdrop element of its own (its `backdrop` prop only sets classes; ModalRoot dims the page for modals opened through ModalService).',
    ],
  },
  ToggleButtonGroup: {
    rows: [
      ['Root', '`toggle-button-group`', '`ToggleButtonGroup` itself.'],
      ['Item', '`toggle-button`', '`ToggleButton` (`ToggleButtonGroup.Item === ToggleButton`).'],
    ],
    after: ['Aliases only: either name works.'],
  },
  Tooltip: {
    rows: [
      ['Root', 'no element of its own: reads its children and renders the tooltip', '`open`, `placement`, `classes`, `disableInteractive`, `describeChild`, `id`, `slotProps.popper` / `.transition`. Controlled only: `open` decides, there is no hover-driven open state.'],
      ['Trigger', 'your element child as is; text gets a `<button type="button">`', '`render`: an element, or a function of `({ children }, { open })`. Its other props go to the trigger.'],
      ['Popup', '`tooltip-popper` and `tooltip`', 'Its `className`, `style` and other props go on the tooltip surface; its children are the content.'],
      ['Arrow', '`tooltip-arrow`', 'A direct child of Tooltip.Popup; its presence turns the arrow on.'],
    ],
    after: [
      'Parts only: there is no `<Tooltip>` component; for a ready-made hover tooltip use `Popover`. Trigger and Popup must be direct children of `<Tooltip.Root>` (fragments are fine) and throw anywhere else; Root throws without a Trigger and a Popup.',
    ],
  },
};

/** The PARTS entry of `name`, checked against its statics in code; throws on any difference (docs drift). */
export const partsRows = (name, statics) => {
  const doc = Object.hasOwn(PARTS, name) ? PARTS[name] : null;
  if (!doc && !statics) return null;
  if (!doc) throw new Error(`[generate-agent-docs] ${name} has static parts (${statics.join(', ')}) but no PARTS entry: document them`);
  const documented = doc.rows.map(([part]) => part);
  if (!statics || documented.join() !== statics.join())
    throw new Error(
      `[generate-agent-docs] docs drift: PARTS.${name} documents ${documented.join(', ')}; the code has ${statics ? statics.join(', ') : 'no statics'}`,
    );
  return doc;
};

const partsSection = (name, doc) => [
  '## Parts',
  '',
  `Compound parts as static members of \`${name}\` (see "Compound parts" in llms.txt).`,
  '',
  '| Part | Element / slot | Notes |',
  '|---|---|---|',
  ...doc.rows.map(([part, element, notes]) => `| \`${name}.${part}\` | ${esc(element)} | ${esc(notes)} |`),
  '',
  ...doc.after.flatMap((line) => [line, '']),
];

/** Statics of `name` as the WordPress entry exports it (following one barrel re-export), or null. */
const wordpressStatics = (name) => {
  const find = (file, depth) => {
    const text = read(file);
    const own = staticsOfSource(text, name);
    if (own || depth > 2) return own;
    for (const m of text.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      const names = m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop());
      if (!names.includes(name) || !m[2].startsWith('.')) continue;
      const target = fs.existsSync(path.resolve(path.dirname(file), m[2])) && /\.tsx?$/.test(m[2]) ? path.resolve(path.dirname(file), m[2]) : resolveSource(file, m[2]);
      return target ? find(target, depth + 1) : null;
    }
    return null;
  };
  return find(path.join(ROOT, 'src', 'index-wordpress.ts'), 0);
};

const kindOf = (r) => {
  if (/^use[A-Z]/.test(r.name)) return 'hook';
  if (r.statics && !(r.expandedProps && Object.keys(r.expandedProps).length)) return 'parts';
  if (/^[A-Z]/.test(r.name) && r.from.endsWith('.tsx') && r.expandedProps && Object.keys(r.expandedProps).length)
    return 'component';
  return 'helper';
};

const loadMeta = (name) => {
  const p = path.join(ROOT, 'src', 'exports-meta', `${name}.json`);
  return fs.existsSync(p) ? JSON.parse(read(p)) : null;
};

const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n+/g, ' ');

const propsSection = (r) => {
  const entries = Object.entries(r.expandedProps || {}).sort(([a], [b]) => a.localeCompare(b, 'en'));
  const own = entries.filter(([, v]) => (v.source || '').startsWith('src/'));
  const inherited = {};
  for (const [, v] of entries) {
    if ((v.source || '').startsWith('src/')) continue;
    const src = v.source || '';
    const key = src.includes('@types/react') ? 'React DOM attributes' : src.includes('@mui/') ? 'MUI props' : 'other';
    inherited[key] = (inherited[key] || 0) + 1;
  }
  const lines = ['## Props', ''];
  if (own.length) {
    lines.push('| Prop | Type | Required | Description |', '|---|---|---|---|');
    for (const [k, v] of own) lines.push(`| \`${k}\` | \`${esc(shortType(v.type))}\` | ${v.optional ? 'no' : 'yes'} | ${esc(v.description || '')} |`);
  } else lines.push('No own props.');
  const inh = Object.entries(inherited).sort(([a], [b]) => a.localeCompare(b, 'en'));
  if (inh.length) lines.push('', `Also accepts: ${inh.map(([k, n]) => `${n} ${k}`).join(', ')} (not listed).`);
  return lines;
};

/** Recommendations of exports-meta as { target?, reason }: a string is a reason; an id that names no export is dropped. */
export const recommendationsOf = (meta, exported) =>
  (meta?.recommendations || [])
    .map((x) => (typeof x === 'string' ? { reason: x } : x))
    .filter((x) => x?.reason)
    .map((x) => {
      if (!x.id) return { reason: x.reason };
      const id = String(x.id).replace(/^[a-z]+:/, '');
      const target = [...exported].find((n) => n.replace(/([A-Z])/g, (_, c, o) => (o > 0 ? `-${c}` : c)).toLowerCase() === id);
      return target ? { target, reason: x.reason } : null;
    })
    .filter(Boolean);

const generatedLine = (facts) => `<!-- ${GENERATED_MARKER} from ${PKG}${facts?.version ? ` ${facts.version}` : ''}. Do not edit. -->`;

/** Tier and import lines of one export, from the package facts (package.json exports, src/tiers.json). */
const factLines = (name, facts) => {
  if (!facts) return [`- Import: \`import { ${name} } from '${PKG}';\``];
  const ef = exportFacts(name, facts);
  return [
    ...(ef.tier ? [`- Tier: ${ef.tier}`] : ef.shared ? [`- Tier: shared module (${ef.shared})`] : []),
    `- Import: \`${ef.import.root}\``,
    ...(ef.import.subpathLine ? [`- Import from its subpath (same object): \`${ef.import.subpathLine}\``] : []),
    ...(ef.declaration ? [`- Declaration: \`${ef.declaration}\``] : []),
  ];
};

export const buildPages = (records, wordpress, facts = null) => {
  const pages = new Map();
  const exported = new Set(records.map((r) => r.name));
  for (const r of records) {
    const file = path.join(ROOT, r.from);
    const meta = loadMeta(r.name);
    const kind = kindOf(r);
    const lines = [generatedLine(facts), '', `# ${r.name}`, ''];
    if (meta?.summary) lines.push(meta.summary, '');
    lines.push(`- Kind: ${kind}`, ...factLines(r.name, facts));
    const parts = partsRows(r.name, r.statics ?? null);
    const wpParts = parts && wordpress.has(r.name) && !wordpressStatics(r.name) ? ' (without the parts)' : '';
    lines.push(`- WordPress bundle: ${wordpress.has(r.name) ? `yes${wpParts}` : 'no'}`);
    if (meta?.keywords?.length) lines.push(`- Keywords: ${meta.keywords.join(', ')}`);
    lines.push('');
    if (kind === 'component' || kind === 'parts') {
      const note = kind === 'parts' ? null : Object.hasOwn(MUI_NOTES, r.name)
        ? MUI_NOTES[r.name]
        : usesMui(file)
          ? 'Internals pending rebuild: this component still renders MUI internally. Its DOM contract (data-slot parts) is not final yet; style it through the props and classes it documents.'
          : null;
      if (note) lines.push(`> ${note}`, '');
      const { slots, states } = scrapeSlots(file);
      lines.push('## DOM contract', '');
      if (slots.length) {
        lines.push(`Slots: ${slots.map((s) => `\`[data-slot="${s}"]\``).join(', ')}`);
        if (states.length) lines.push('', `State / variant attributes: ${states.map((s) => `\`${s}\``).join(', ')}`);
      } else lines.push('No slots yet.');
      lines.push('');
      if (parts) lines.push(...partsSection(r.name, parts));
      if (kind === 'component') lines.push(...propsSection(r), '');
    } else if (r.props && kind === 'hook') {
      lines.push('## Parameters', '', `\`${esc(shortType(r.props))}\``, '');
      if (r.expandedProps && Object.keys(r.expandedProps).length) lines.push(...propsSection(r).slice(1), '');
    }
    const related = recommendationsOf(meta, exported);
    if (related.length) {
      lines.push('## Related', '');
      for (const x of related) lines.push(`- ${x.target ? `[${x.target}](${x.target}.md): ` : ''}${esc(x.reason)}`);
      lines.push('');
    }
    const ex = kind === 'component' ? examplesFor(r.name, file, exported) : [];
    if (ex.length) {
      lines.push('## Examples', '');
      for (const e of ex) lines.push('```tsx', e, '```', '');
    }
    pages.set(r.name, `${lines.join('\n').trimEnd()}\n`);
  }
  return pages;
};

/**
 * Head of llms.txt: what the package is, imports and stylesheets, all from the package facts (the stylesheet-order
 * rule and the sections after it are hand-written behaviour, not paths or versions).
 */
const llmsHead = (facts) => {
  const keys = facts ? [...facts.exportKeys] : ['.'];
  const components = keys.filter((k) => /^\.\/[A-Z][A-Za-z0-9]*$/.test(k)).length;
  const common = keys.filter((k) => k.startsWith('./common/')).length;
  const groups = ['./hooks', './helpers', './config'].filter((k) => keys.includes(k)).map((k) => `\`${PKG}${k.slice(1)}\``);
  const flat = facts?.sheets?.flat;
  const layered = facts?.sheets?.layered;
  const lines = [
    `# ${PKG}`,
    '',
    `> React 19 component library${facts?.version ? `, version ${facts.version}` : ''}. ${GENERATED_MARKER}; this file, docs/components/*.md, docs/mcp/ and skills/vanguard/SKILL.md ship inside the package, so they match the installed version. Start with skills/vanguard/SKILL.md (install, stylesheet, provider, theming, Next.js, choosing a component).`,
    '',
    '## Imports',
    '',
    `- \`package.json\` \`exports\` is closed: only its keys resolve. Every public export is a named export of the root: \`import { Button, Text } from '${PKG}';\`.`,
    ...(components ? [`- ${components} component folders also have a subpath that re-exports the same objects: \`${facts.subpathOf?.('Button') ?? `${PKG}/<Folder>`}\`. Each page lists the import lines of its export.`] : []),
    ...(groups.length ? [`- Groups: ${groups.join(', ')}.`] : []),
    ...(common ? [`- ${common} subpaths \`${PKG}/common/<Name>\` export rankingCoach product blocks (tier \`common\`); those that are not also root exports have no page here.`] : []),
    ...(flat ? [`- Stylesheet: \`import '${flat.specifier}';\` once per app.${layered ? ` Hosts with their own cascade layers (Tailwind 4): \`import '${layered.specifier}';\` instead (see the skill).` : ''}`] : []),
    ...(facts?.wordpress ? ['- WordPress hosts use the single bundle in `dist-wordpress/` (its export list is a curated subset; each component page says "WordPress bundle: yes/no"); import from the root there.'] : []),
    '- Do not import any other path (no deep `dist/…` paths, no source files).',
    '',
  ];
  if (flat)
    lines.push(
      '## Stylesheet order (consumers get this wrong)',
      '',
      `Vanguard's CSS decides equal-specificity ties by position. Keep the head order: 1. the app's entry-chunk CSS, 2. \`${flat.specifier}\`, 3. route-chunk (lazy) CSS. Load the Vanguard stylesheet after the entry CSS and before any route chunk (e.g. a dynamic \`import('${flat.specifier}')\` right after the first render). Moving it into a route chunk or bundling it ahead of the app's entry CSS flips which rules win.`,
      '',
    );
  return lines.join('\n');
};

/** "Theme tokens": the design-language role tokens of the default look, from the knobs registry. */
const themeTokensSection = (theme) => {
  if (!theme?.roles?.length) return [];
  const sw = theme.switch;
  return [
    '## Theme tokens',
    '',
    `The default look's ${theme.roles.length} role tokens, declared on \`${sw.element}[${sw.attribute}]\` in \`@layer vanguard.defaults\`; a host overrides them on the same element in \`@layer vanguard.config\` (see the skill). Values of the default look, light and dark (empty: the same in both, or derived).`,
    '',
    '| Token | Light | Dark |',
    '|---|---|---|',
    ...theme.roles.map((r) => `| \`${r.var}\` | ${r.light ? `\`${esc(r.light)}\`` : ''} | ${r.dark ? `\`${esc(r.dark)}\`` : ''} |`),
    '',
  ];
};

const LLMS_REST = `## DOM contract: data-slot is the contract, Mui* classes are an alias

- Rebuilt components mark their parts with \`data-slot="<component>"\` / \`data-slot="<component>-<part>"\` (kebab-case) and expose state as attributes on the same element: booleans present-empty or absent (\`data-disabled\`, \`data-selected\`, \`data-open\`, \`data-pressed\`, \`data-checked\`, \`data-loading\`, ...), enums as values (\`data-size\`, \`data-variant\`, \`data-type\`, \`data-orientation\`). Style and test against these: \`[data-slot="switch"][data-checked]\`.
- \`Mui*\` class names still present on some elements are a compatibility alias kept during the rebuild; they will go away. Never introduce new selectors on them.
- Components whose page says "Internals pending rebuild" still render MUI internally and have no final slots yet.

## Compound parts

- Some components also expose their parts as static members (UI SDK anatomy): \`<Menu.Root><Menu.Trigger>Open</Menu.Trigger><Menu.Popup><Menu.Item>…</Menu.Item></Menu.Popup></Menu.Root>\`. The component itself is unchanged (same props, same DOM): use the parts only for a composition its props cannot express.
- Parts reuse the component's existing elements and \`data-slot\`s; a part name (\`Popup\`) and its slot (\`menu-popup\`) may differ. Some parts are plain aliases of existing exports (\`Modal.Header === ModalHeader\`): either name works.
- \`render\` prop (Menu.Trigger, Tooltip.Trigger): \`render={<a href="…" />}\` or \`render={(props, state) => …}\` renders the part as your element. Menu.Trigger merges its props, ref and data attributes into yours: classes joined (part first), style merged (yours last), your handlers run first and \`event.preventDefault()\` in yours skips the part's, the part's \`data-*\` attributes win, your other props win, both refs get the node; children are yours if given, else the part's. There is no \`asChild\`.
- Components with parts (each page has a Parts table): Autocomplete, Menu, Modal, ToggleButtonGroup, Tooltip (parts only, no \`<Tooltip>\` component; \`Popover\` stays the ready-made tooltip). The parts ship in the root entry; in the WordPress bundle \`Tooltip\` has them and \`Autocomplete\` has none.

## Forms

- New forms: \`const form = useFormStore<Values>({ initialValues, inputs, action })\`, render \`<Form config={form.formConfig} action={form.formAction}>\` and bind inputs by name with \`field="email"\` (any depth, no prop drilling; \`index\` for array fields). The action receives typed values; read pending with React's \`useFormStatus()\` in a child of the form; \`form.result\` holds the action's result. No Redux store or Provider needed.
- Legacy (supported, do not use for new code): \`useFormConfig\` + a Redux slice, inputs receive \`formconfig={...}\`. Existing forms keep working unchanged.

## Components, hooks and helpers
`;

/**
 * Root exports the props extractor yields no record for (a namespace re-export, a value declared in the entry file).
 * Each gets a hand-described page so every runtime export is documented; anything else missing is listed in
 * llms.txt under "No page" and warned about at build time.
 */
export const SPECIAL_PAGES = {
  lottieAnimation: {
    summary: "Deprecated placeholder (the empty string), kept only so existing imports compile; use LottieAnimationLoader.",
    page: (wp, facts) =>
      [
        generatedLine(facts),
        '',
        '# lottieAnimation',
        '',
        "Deprecated placeholder: its value is the empty string `''`. It exists only so existing imports keep compiling. It is not an animation and not an asset; passed as an image URL it draws nothing. For animations use `LottieAnimationLoader`.",
        '',
        '- Kind: value (deprecated)',
        ...factLines('lottieAnimation', facts),
        `- WordPress bundle: ${wp ? 'yes' : 'no'}`,
        '',
      ].join('\n'),
  },
};

export const buildLlms = (records, wordpress, special = [], noPage = [], facts = null, theme = null) => {
  const groups = { component: [], hook: [], helper: [] };
  for (const r of records) {
    const meta = loadMeta(r.name);
    const wp = wordpress.has(r.name) ? ' (WordPress)' : '';
    groups[kindOf(r) === 'parts' ? 'component' : kindOf(r)].push(`- [${r.name}](components/${r.name}.md)${wp}${meta?.summary ? `: ${esc(meta.summary)}` : ''}`);
  }
  for (const name of special) {
    const wp = wordpress.has(name) ? ' (WordPress)' : '';
    groups.helper.push(`- [${name}](components/${name}.md)${wp}: ${esc(SPECIAL_PAGES[name].summary)}`);
  }
  const out = [llmsHead(facts), LLMS_REST];
  for (const [title, key] of [['Components', 'component'], ['Hooks', 'hook'], ['Helpers and values', 'helper']]) {
    out.push(`### ${title}`, '', ...groups[key].sort((a, b) => a.localeCompare(b, 'en')), '');
  }
  if (noPage.length) out.push('### No page', '', ...noPage.sort().map((n) => `- \`${n}\`: exported, not documented yet`), '');
  out.push(...themeTokensSection(theme));
  return `${out.join('\n').trimEnd()}\n`;
};

/**
 * Writes llms.txt, the pages, the MCP data and the host theme template into `outDir` (replaced), and the skill to
 * `skillFile` when given.
 * `distDir`: the built dist the package facts are read from (default <root>/dist; missing → no build facts).
 */
/**
 * What a Next.js server component meets in the `'use client'` entries, for the skill: the enums those entries export
 * (members from the source, the component props typed with them), the components with parts, and the group entries
 * without the directive. Null when the build has no `'use client'` entry.
 */
const serverFacts = (records, facts) => {
  const withDirective = new Set(facts.useClient?.withDirective ?? []);
  if (!withDirective.size) return null;
  const keyOf = (name) => {
    const spec = facts.subpathOf(name);
    return spec ? `.${spec.slice(PKG.length)}` : null;
  };
  const enums = [];
  for (const r of records) {
    const key = keyOf(r.name);
    if (!key || !withDirective.has(key)) continue;
    const body = read(path.join(ROOT, r.from)).match(new RegExp(`export\\s+(?:const\\s+)?enum\\s+${r.name}\\s*\\{([^}]*)\\}`))?.[1];
    if (body === undefined) continue;
    const members = [...body.matchAll(/['"]?([A-Za-z_$][\w$]*)['"]?\s*=\s*(['"])([^'"]*)\2/g)].map((m) => [m[1], m[3]]);
    // Props typed with the enum, in components of the same entry first (one import line for the example).
    const usedBy = records
      .filter((c) => kindOf(c) === 'component')
      .flatMap((c) =>
        Object.entries(c.expandedProps ?? {})
          .filter(([, p]) => p?.type === r.name)
          .map(([prop]) => ({ component: c.name, prop, sameEntry: keyOf(c.name) === key })),
      )
      .sort((a, b) => Number(b.sameEntry) - Number(a.sameEntry));
    enums.push({ name: r.name, subpath: facts.subpathOf(r.name), members, usedBy });
  }
  // Most used first: the enums an agent meets most often.
  enums.sort((a, b) => b.usedBy.length - a.usedBy.length || a.name.localeCompare(b.name, 'en'));
  const parts = Object.keys(PARTS).filter((n) => withDirective.has(keyOf(n) ?? ''));
  const serverEntries = ['./config', './helpers', './hooks']
    .filter((k) => facts.exportKeys.has(k))
    .filter((k) => !withDirective.has(k))
    .map((k) => `${PKG}${k.slice(1)}`);
  return { enums, parts, serverEntries };
};

export const generate = (outDir, { distDir, skillFile = null } = {}) => {
  const { main } = require('./generate-exports-props.js');
  const all = [...parseEntryExports(path.join(ROOT, 'src', 'index.ts'))].sort();
  const special = all.filter((n) => Object.hasOwn(SPECIAL_PAGES, n));
  const names = all.filter((n) => !special.includes(n));
  const records = main({ write: false, quiet: true, names }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const r of records) r.statics = staticsOfSource(read(path.join(ROOT, r.from)), r.name);
  const lost = Object.keys(PARTS).filter((n) => !records.some((r) => r.name === n));
  if (lost.length) throw new Error(`[generate-agent-docs] PARTS documents ${lost.join(', ')}, which src/index.ts does not export`);
  const facts = packageFacts({ distDir });
  facts.subpathOf = (name) => exportFacts(name, facts).import.subpath ?? null;
  const theme = themeFacts();
  const wordpress = parseEntryExports(path.join(ROOT, 'src', 'index-wordpress.ts'));
  const pages = buildPages(records, wordpress, facts);
  for (const name of special) pages.set(name, SPECIAL_PAGES[name].page(wordpress.has(name), facts));
  const recorded = new Set(records.map((r) => r.name));
  const noPage = names.filter((n) => !recorded.has(n));
  if (noPage.length) console.warn(`[generate-agent-docs] exported without a page: ${noPage.join(', ')}`);
  const flatCss = facts.sheets.flat?.path && fs.existsSync(facts.sheets.flat.path) ? read(facts.sheets.flat.path) : null;
  const hostTheme = flatCss && theme ? buildHostTheme({ css: flatCss, theme, facts }) : null;
  if (hostTheme && !facts.hostTheme) facts.hostTheme = { file: HOST_THEME_FILE };
  const mcp = buildMcpData({ records, kindOf, loadMeta, facts });
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'components'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'mcp'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'llms.txt'), buildLlms(records, wordpress, special, noPage, facts, theme));
  for (const [name, md] of pages) fs.writeFileSync(path.join(outDir, 'components', `${name}.md`), md);
  fs.writeFileSync(path.join(outDir, 'mcp', MCP_DATA_FILE), `${JSON.stringify(mcp)}\n`);
  if (hostTheme) {
    fs.mkdirSync(path.join(outDir, path.basename(path.dirname(HOST_THEME_FILE))), { recursive: true });
    fs.writeFileSync(path.join(outDir, path.basename(path.dirname(HOST_THEME_FILE)), path.basename(HOST_THEME_FILE)), hostTheme);
  }
  let skill = null;
  if (skillFile) {
    const exported = new Set(all);
    const entries = [...mcp.components, ...mcp.hooks, ...mcp.helpers];
    skill = buildSkill({
      facts,
      theme,
      entries,
      exported,
      cssLightDark: (facts.sheets.flat?.lightDark ?? 0) > 0,
      server: serverFacts(records, facts),
    });
    fs.mkdirSync(path.dirname(skillFile), { recursive: true });
    fs.writeFileSync(skillFile, skill);
  }
  return {
    count: pages.size,
    sources: Object.fromEntries(records.map((r) => [r.name, r.from])),
    mcp: { components: mcp.components.length, hooks: mcp.hooks.length, helpers: mcp.helpers.length },
    themeTemplate: hostTheme !== null,
    skill,
    facts,
  };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (flag) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const positional = args.filter((a, i) => !a.startsWith('--') && !['--dist', '--skill'].includes(args[i - 1]));
  const outDir = path.resolve(ROOT, positional[0] || 'docs');
  const skillFile = args.includes('--no-skill')
    ? null
    : option('--skill')
      ? path.resolve(option('--skill'))
      : positional[0]
        ? null
        : path.join(ROOT, 'skills', 'vanguard', 'SKILL.md');
  const distDir = option('--dist') ? path.resolve(option('--dist')) : undefined;
  const { count, mcp, themeTemplate } = generate(outDir, { distDir, skillFile });
  console.log(
    `[generate-agent-docs] ${count} pages + llms.txt + MCP data (${mcp.components} components, ${mcp.hooks} hooks, ${mcp.helpers} helpers)${themeTemplate ? ' + theme template' : ''} → ${rel(outDir) || outDir}${skillFile ? `; skill → ${rel(skillFile)}` : ''}`,
  );
}
