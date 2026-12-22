#!/usr/bin/env node
/**
 * The one writer of everything an agent reads about Vanguard, run at the end of the library build so it ships in the
 * tarball and matches the installed version:
 *   docs/llms.txt                     index of every export, quick start, theme tokens
 *   docs/components/<Name>.md         one page per value export of src/index.ts
 *   docs/mcp/vanguard-mcp.json        the data `vanguard mcp` serves (scripts/agent-mcp-data.mjs, scripts/vanguard-mcp.mjs)
 *   docs/theme/host-theme.template.css  what a host copies to theme Vanguard (scripts/agent-theme.mjs)
 *   docs/theme/host-collisions.md     class names and root variables a host may share with Vanguard (scripts/agent-collisions.mjs)
 *   docs/theme/knobs.md               the component knobs (--vgk-*) with the default look's values (scripts/agent-knobs.mjs)
 *   docs/agent-surface.inputs.json    what all of it was generated from (scripts/agent-inputs.mjs)
 *   skills/vanguard/SKILL.md          the agent skill (scripts/agent-skill.mjs)
 * All of it is build output: gitignored, never committed, shipped through package.json `files`. A tracked copy would
 * change with every commit that changes what it describes, and a build in a clean worktree would modify it. Inputs, all in the repo: src/index.ts and src/index-wordpress.ts (export lists),
 * src/exports-meta/*.json (summaries), the shipped declarations read by a strict TypeScript program as a host sees
 * them (scripts/agent-typecheck.mjs: props, signatures, enum members, service members, the names each specifier
 * exports), each component's stories turned into stand-alone examples and compiled in that program
 * (scripts/agent-examples.mjs; only what compiles ships), data-slot literals in its source (DOM contract), and the
 * package facts of scripts/agent-surface.mjs (package.json `exports`, peers and scripts, src/tiers.json, the knobs
 * registry, dist/ as built: the stylesheets for the theme template and the collision lists). No import path,
 * dependency or version is written by hand: they come from those facts. The generator fails when a build fact is
 * missing or older than its sources, and records what it read in docs/agent-surface.inputs.json for the package gate
 * (scripts/agent-inputs.mjs). scripts/generate-exports-props.js still classifies the exports and supplies the props
 * interface text and dependent types of the MCP data.
 *
 * Deterministic: sorted, no timestamps, no absolute paths. Checked by scripts/_agent-docs.spec.ts,
 * scripts/_agent-surface.spec.ts, scripts/_agent-examples.spec.ts, scripts/_host-theme.spec.ts and
 * scripts/_package-contents.spec.ts.
 *
 * Usage: node scripts/generate-agent-docs.mjs [outDir] [--dist <dir>] [--skill <file> | --no-skill]
 *   outDir default docs; the skill is written to skills/vanguard/SKILL.md when outDir is the default, else only with
 *   --skill. --dist reads the build facts from another build: the dist/ directory of a package root, such as an
 *   extracted archive's package/dist (default: dist).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildMcpData, MCP_DATA_FILE } from './agent-mcp-data.mjs';
import { buildSkill, GENERATED_MARKER } from './agent-skill.mjs';
import { exportFacts, packageFacts, themeFacts } from './agent-surface.mjs';
import { COLLISION_SENTENCES, collisionLists, COLLISIONS_FILE } from './agent-collisions.mjs';
import { minimalExample, storySnippets } from './agent-examples.mjs';
import { inputsRecord, INPUTS_FILE, staleBuildProblem } from './agent-inputs.mjs';
import { buildHostTheme, HOST_THEME_FILE } from './agent-theme.mjs';
import { channelTokens, moduleFacts, serverRenderFacts, validationMessageKeys } from './agent-host-facts.mjs';
import { knobFacts, knobRows, knobsDoc, KNOBS_FILE, literalRadiusKnobs } from './agent-knobs.mjs';
import { libCheckFacts, checkSnippets, exportTypes, PKG as PACKAGE_NAME, propsDigest, publicIndex } from './agent-typecheck.mjs';
import { pickStories } from './vanguard-mcp.mjs';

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

/**
 * What a component's runtime files (its file and the same-folder files it imports, as scrapeSlots follows them) say
 * about MUI: a value import of `@mui/…` means it still renders MUI internally; a call of warnIgnoredMuiProps or
 * dropIgnoredMuiProps means props its type inherits from MUI and does not model are ignored with a development warning.
 */
const rendersMui = (texts) => texts.some((t) => /^\s*import\s+(?!type\b)[^;]*from\s+['"]@mui\//m.test(t));
const muiNote = (files) => {
  const texts = files.map(read);
  if (rendersMui(texts))
    return 'Internals pending rebuild: this component still renders MUI internally. Its DOM contract (data-slot parts) is not final yet; style it through the props and classes it documents.';
  if (texts.some((t) => /\b(?:warnIgnoredMuiProps|dropIgnoredMuiProps)\(/.test(t)))
    return 'Renders on its own core. Props its type still inherits from MUI that it does not model are ignored, with a warning in development: use the props this page lists as Vanguard\'s.';
  return null;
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

/** A sentence that names an MUI component (`MUI \`LinearProgress\``) or an `@mui/` module. */
const MUI_CLAIM = /\bMUI\s+`?[A-Z]\w+|@mui\//;

/**
 * exports-meta of one record, minus the recommendations that name an MUI component when the component's runtime files
 * (as scrapeSlots follows them) no longer import MUI: such a sentence sends an agent to an MUI API the code does not
 * have (src/exports-meta/ProgressBar.json says height and width "map to MUI `LinearProgress` sx styles"). The source
 * file keeps the sentence; it is reported by the CLI as dropped.
 */
export const metaOf = (r, dropped = []) => {
  const meta = loadMeta(r.name);
  if (!meta?.recommendations?.length || !['component', 'parts'].includes(kindOf(r))) return meta;
  if (rendersMui(scrapeSlots(path.join(ROOT, r.from)).files.map((f) => read(path.join(ROOT, f))))) return meta;
  const keep = meta.recommendations.filter((x) => !MUI_CLAIM.test(typeof x === 'string' ? x : (x?.reason ?? '')));
  if (keep.length !== meta.recommendations.length) dropped.push(r.name);
  return { ...meta, recommendations: keep };
};

const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n+/g, ' ');

const MAX_PAGE_TYPE = 160;
/** A type for a page table: as printed by the strict program, cut at MAX_PAGE_TYPE (the declaration has it whole). */
const pageType = (t) => (t.length <= MAX_PAGE_TYPE ? t : `${t.slice(0, MAX_PAGE_TYPE).trimEnd()} …`);
const code = (t) => `\`${esc(t).replace(/`/g, "'")}\``;

/** Rows of a props table from strict prop facts (agent-typecheck propsDigest). */
const propRows = (listed) => {
  const rows = ['| Prop | Type | Required | Description |', '|---|---|---|---|'];
  for (const p of listed) {
    const req = p.only ? `${p.required ? 'yes' : 'no'}, only with ${p.only.map((v) => code(v)).join(' or ')}` : p.requiredIn ? `with ${p.requiredIn.map((v) => code(v)).join(' or ')}` : p.required ? 'yes' : 'no';
    const notes = [
      ...(p.deprecated ? ['Deprecated.'] : []),
      ...(p.untyped
        ? [`Typed \`any\` in the declarations: \`${p.untyped.alias}\` includes ${p.untyped.anyFrom.map((a) => `\`${a}\``).join(', ')}, which is \`any\`. Values its declaration names: ${p.untyped.values.map((v) => `\`'${v}'\``).join(', ')}.`]
        : []),
      ...(p.description ? [p.description] : []),
    ].join(' ');
    rows.push(`| \`${p.name}\` | ${code(pageType(p.type))} | ${req} | ${esc(notes)} |`);
  }
  return rows;
};

/** "Props": every prop a strict consumer can pass, from the shipped declarations (agent-typecheck). */
const propsSection = (pf) => {
  const { listed, summarised } = propsDigest(pf);
  const lines = ['## Props', ''];
  if (pf.propsType) lines.push(`Props type: ${code(pageType(pf.propsType))}, as declared in \`${pf.declaredIn}\`. Types as a strict consumer sees them (strictNullChecks); types longer than ${MAX_PAGE_TYPE} characters are cut (…).`, '');
  if (pf.variants)
    lines.push(
      `The props are a union of ${pf.variants.length} variants: ${pf.variants.map((v) => code(v)).join('; ')}. A prop marked "only with" exists in that variant alone; passing it otherwise does not compile.`,
      '',
    );
  if (listed.length) lines.push(...propRows(listed));
  else lines.push('No props.');
  for (const g of summarised)
    lines.push('', `Also accepts ${g.count} optional ${g.kind} declared in \`${g.file}\`${g.count <= 12 ? `: ${g.names.map((n) => `\`${n}\``).join(', ')}` : ''}.`);
  return lines;
};

/** Declarations of the package types a page's props or signature name (TabProps, SnackBarServiceProps, …). */
const typesSection = (types) => {
  if (!types?.length) return [];
  const lines = ['## Types used here', ''];
  for (const t of types) {
    const text = t.text.length > 2500 ? `${t.text.slice(0, 2500)}\n// … cut; the whole declaration is in ${t.declaredIn}` : t.text;
    lines.push(`\`${t.name}\` (\`${t.declaredIn}\`):`, '', '```ts', text, '```', '');
  }
  return lines;
};

/** Enum members: name = value; a long enum whose names equal their values in a compact list. */
const membersSection = (members) => {
  if (!members?.length) return [];
  const same = members.every((m) => m.value === m.name);
  if (members.length > 40)
    return ['## Members', '', `${members.length} members${same ? '' : ' (name = value)'}:`, '', members.map((m) => (same || m.value === undefined ? m.name : `${m.name} = ${JSON.stringify(m.value)}`)).join(', '), ''];
  return ['## Members', '', '| Member | Value |', '|---|---|', ...members.map((m) => `| \`${m.name}\` | ${m.value === undefined ? '' : `\`${JSON.stringify(m.value)}\``} |`), ''];
};

/** Signature (and options object) of a function export, as declared. */
const signatureSection = (tf) => {
  const lines = ['## Signature', '', ...tf.signatures.map((x) => `\`${esc(x)}\``), ''];
  if (tf.options) lines.push('Options:', '', ...propRows(propsDigest(tf.options).listed), '');
  return lines;
};

/** Members of an object value (a service): methods with their signatures. */
const apiSection = (members) => {
  if (!members?.length) return [];
  return [
    '## API',
    '',
    '| Member | Signature | Description |',
    '|---|---|---|',
    ...members.map((m) => `| \`${m.name}\` | ${(m.signatures ?? [m.type]).map((x) => code(pageType(x))).join('<br>')} | ${esc([m.deprecated ? 'Deprecated.' : '', m.description ?? ''].filter(Boolean).join(' '))} |`),
    '',
  ];
};

/** Examples of a component page: the MCP default answer (compiled stories), else the minimal example, else why none. */
const examplesSection = (mcpComponent, storyTotal) => {
  const picked = mcpComponent ? pickStories(mcpComponent) : [];
  const lines = ['## Examples', ''];
  if (picked.length) {
    lines.push(`Stand-alone, compiled against the shipped declarations (strict). From its stories; \`get_component_examples\` of the MCP server lists the others.`, '');
    for (const p of picked) lines.push(`### ${p.story.name}`, '', '```tsx', p.code.trimEnd(), '```', '');
  } else if (mcpComponent?.minimalExample) {
    lines.push(`None of its ${storyTotal} stories compiles stand-alone against the shipped declarations; this minimal example sets its required props with placeholder values (compiled, strict):`, '', '```tsx', mcpComponent.minimalExample.trimEnd(), '```', '');
  } else lines.push(`No example: none of its ${storyTotal} stories compiles stand-alone against the shipped declarations, and its required props have no placeholder value. Use the Props table.`, '');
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

export const buildPages = (records, wordpress, facts = null, { typeFacts = new Map(), mcpByName = new Map(), storyTotals = new Map(), knobsByPage = null } = {}) => {
  const pages = new Map();
  const exported = new Set(records.map((r) => r.name));
  for (const r of records) {
    const file = path.join(ROOT, r.from);
    const meta = metaOf(r);
    const kind = kindOf(r);
    const tf = typeFacts.get(r.name) ?? null;
    const lines = [generatedLine(facts), '', `# ${r.name}`, ''];
    if (meta?.summary) lines.push(meta.summary, '');
    const parts = partsRows(r.name, r.statics ?? null);
    // A parts-only export says what it is before anything else (e.g. Tooltip: no <Tooltip>, Popover is the ready one).
    if (kind === 'parts' && parts?.after?.length) lines.push(...parts.after.flatMap((x) => [x, '']));
    lines.push(`- Kind: ${tf?.kind === 'enum' ? 'enum' : kind}`, ...factLines(r.name, facts));
    const wpParts = parts && wordpress.has(r.name) && !wordpressStatics(r.name) ? ' (without the parts)' : '';
    lines.push(`- WordPress bundle: ${wordpress.has(r.name) ? `yes${wpParts}` : 'no'}`);
    // Measured with renderToString (scripts/_agent-dark-wrapper.spec.ts): Tabs keeps its own index until `value` is set.
    if (r.name === 'Tabs')
      lines.push('- Uncontrolled start: without `value`, Tabs selects index 0, which matches a tab only when the tabs have no `value`; with string `value`s no tab is selected. Pass `value` (and `onValueChange`) with string values.');
    // Measured in Chromium (scripts/_agent-forms.spec.ts); the declaration comments below still say otherwise (src/).
    if (r.name === 'Form' || r.name === 'useFormStore')
      lines.push('- Pending: `useFormStatus().pending` inside `<Form action={form.formAction}>` stays `false` while the action runs (measured), although the comments below say to read it there. Set a `useOptimistic` flag inside the action instead (the skill, "Forms").');
    const serverOnly = facts?.ssr?.serverOnly?.find((x) => x.name === r.name);
    if (serverOnly)
      lines.push(`- Server rendering: does not render on a server (\`${serverOnly.error}\`); in Next.js load it with \`next/dynamic\` and \`{ ssr: false }\` from a \`'use client'\` file, or mount it after hydration.`);
    if (meta?.keywords?.length) lines.push(`- Keywords: ${meta.keywords.join(', ')}`);
    lines.push('');
    if (kind === 'component' || kind === 'parts') {
      const { slots, states, files } = scrapeSlots(file);
      const note = muiNote(files.map((f) => path.join(ROOT, f)));
      if (note) lines.push(`> ${note}`, '');
      lines.push('## DOM contract', '');
      if (slots.length) {
        lines.push(`Slots: ${slots.map((s) => `\`[data-slot="${s}"]\``).join(', ')}`);
        if (states.length) lines.push('', `State / variant attributes: ${states.map((s) => `\`${s}\``).join(', ')}`);
      } else lines.push('No slots yet.');
      lines.push('');
      if (parts) lines.push(...partsSection(r.name, kind === 'parts' ? { ...parts, after: [] } : parts));
      if (kind === 'component' && tf?.kind === 'component') lines.push(...propsSection(tf), '');
      lines.push(...typesSection(tf?.types));
      const knobs = knobsByPage?.get(r.name);
      if (knobs) lines.push('## Knobs', '', `${knobs.length} custom properties, default look (all knobs: \`${KNOBS_FILE}\`):`, '', ...knobRows(knobs), '');
      else if (facts?.knobs) lines.push('## Knobs', '', `None of its own in the registry; the knobs of the components it renders are in \`${KNOBS_FILE}\`.`, '');
    } else if (tf?.kind === 'function') {
      lines.push(...signatureSection(tf), ...typesSection(tf.types));
    } else if (tf?.kind === 'enum') {
      lines.push(...membersSection(tf.members));
    } else if (tf?.kind === 'value') {
      lines.push(...(tf.members ? apiSection(tf.members) : [`Type: ${code(pageType(tf.type))}`, '']), ...typesSection(tf.types));
    }
    const related = recommendationsOf(meta, exported);
    if (related.length) {
      lines.push('## Related', '');
      for (const x of related) lines.push(`- ${x.target ? `[${x.target}](${x.target}.md): ` : ''}${esc(x.reason)}`);
      lines.push('');
    }
    if (kind === 'component' || kind === 'parts') lines.push(...examplesSection(mcpByName.get(r.name), storyTotals.get(r.name) ?? 0));
    pages.set(r.name, `${lines.join('\n').trimEnd()}\n`);
  }
  return pages;
};

/**
 * Head of llms.txt: what the package is, imports and stylesheets, all from the package facts (the stylesheet-order
 * rule and the sections after it are hand-written behaviour, not paths or versions).
 */
/** What the common-only exports count: the distinct names, the default exports, and a named one to show. */
export const commonOnlyCounts = (list = []) => {
  const named = list.filter((x) => x.name !== 'default');
  return { names: new Set(named.map((x) => x.name)).size, defaults: list.length - named.length, example: named[0] ?? null };
};

/** `import Portal from '<pkg>/common/Portal';`: how a default export of a common subpath is imported. */
const defaultImportLine = (specifier) => `import ${specifier.split('/').pop().replace(/[^A-Za-z0-9_$]/g, '')} from '${specifier}';`;

const llmsHead = (facts) => {
  const keys = facts ? [...facts.exportKeys] : ['.'];
  const components = keys.filter((k) => /^\.\/[A-Z][A-Za-z0-9]*$/.test(k)).length;
  // The entries under ./common/ (their style files are keys too, and are not entries), by the tier of their folder.
  const commonKeys = keys.filter((k) => /^\.\/common\/[^.]+$/.test(k));
  const common = commonKeys.length;
  const otherTiers = new Map();
  for (const k of commonKeys) {
    const tier = facts?.tiers?.folders?.[k.slice(2)]?.tier;
    if (tier && tier !== 'common') otherTiers.set(tier, (otherTiers.get(tier) ?? 0) + 1);
  }
  const tierNote = otherTiers.size
    ? `most are rankingCoach product blocks, tier \`common\`; ${[...otherTiers].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([tier, n]) => `${n} are tier \`${tier}\``).join(', ')}`
    : 'rankingCoach product blocks, tier `common`';
  const only = commonOnlyCounts(facts?.commonOnly);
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
    `- \`package.json\` \`exports\` is closed: only its keys resolve. The root exports the components, hooks and helpers this file indexes (${facts?.rootExports ? `${facts.rootExports} names, values and types` : 'the names below'}): \`import { Button, Text } from '${PKG}';\`.${only.example ? ` It does not export the ${only.names} names${only.defaults ? ` and ${only.defaults} default exports` : ''} that exist only under \`${PKG}/common/<Name>\` (listed in "Only under common subpaths" below): \`import { ${only.example.name} } from '${only.example.specifier}';\`.` : ''}`,
    ...(components ? [`- ${components} component folders also have a subpath that re-exports the same objects: \`${facts.subpathOf?.('Button') ?? `${PKG}/<Folder>`}\`. Each page lists the import lines of its export.`] : []),
    ...(groups.length ? [`- Groups: ${groups.join(', ')}.`] : []),
    ...(common ? [`- ${common} subpaths \`${PKG}/common/<Name>\` export the blocks of the library's \`common\` folder (${tierNote}); those that are not also root exports have no page here and must be imported from their subpath.`] : []),
    ...(flat ? [`- Stylesheet: \`import '${flat.specifier}';\` once per app.${layered ? ` Hosts with their own cascade layers (Tailwind 4): \`import '${layered.specifier}';\` instead (see the skill).` : ''}`] : []),
    ...(facts?.wordpress ? ['- WordPress hosts use the single bundle in `dist-wordpress/` (its export list is a curated subset; each component page says "WordPress bundle: yes/no"); import from the root there.'] : []),
    '- Do not import any other path (no deep `dist/…` paths, no source files).',
    ...(facts?.moduleResolution?.importOnly?.length ? [`- ES modules only: ${facts.moduleResolution.importOnly.length} entries resolve under the \`import\` condition only (\`require.resolve\` of a subpath throws \`ERR_PACKAGE_PATH_NOT_EXPORTED\`; use \`import.meta.resolve\`).`] : []),
    ...(facts?.knobs ? [`- Component knobs (\`--vgk-*\`, ${facts.knobs.count}): \`${facts.knobs.file.replace(/^docs\//, '')}\`, per component with the default look's values.`] : []),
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

- New forms: \`const form = useFormStore<Values>({ initialValues, inputs, action })\`, render \`<Form config={form.formConfig} action={form.formAction}>\` and bind inputs by name with \`field="email"\` (any depth, no prop drilling; \`index\` for array fields). The action receives typed values; for a pending state set a \`useOptimistic\` flag inside the action (\`useFormStatus().pending\` stays false there, measured; see the skill, "Forms"); \`form.result\` holds the action's result. Validation errors are translation keys (e.g. \`validation_required\`): map them in \`window.TranslationsData\` (the skill lists them). No Redux store or Provider needed.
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
  if (facts?.commonOnly?.length) {
    const bySpec = new Map();
    for (const { name, specifier } of facts.commonOnly) bySpec.set(specifier, [...(bySpec.get(specifier) ?? []), name]);
    const only = commonOnlyCounts(facts.commonOnly);
    out.push(
      '### Only under common subpaths',
      '',
      `Value exports the root does not have; import them from the subpath shown (\`import { X } from '<subpath>';\`${only.defaults ? ', a default export by the line given' : ''}). ${only.names} names${only.defaults ? `, ${only.defaults} default exports` : ''}.`,
      '',
      ...[...bySpec].map(([spec, list]) => {
        const serverOnly = (facts.ssr?.serverOnly ?? []).filter((x) => `${PKG}/${x.forwarder}` === spec).map((x) => (x.export === 'default' ? 'the default export' : `\`${x.export}\``));
        const shown = list.map((n) => (n === 'default' ? `the default export (\`${defaultImportLine(spec)}\`)` : `\`${n}\``));
        return `- \`${spec}\`: ${shown.join(', ')}${serverOnly.length ? ` (${serverOnly.join(', ')} does not render on a server: see the skill, "Next.js")` : ''}`;
      }),
      '',
    );
  }
  out.push(...themeTokensSection(theme));
  return `${out.join('\n').trimEnd()}\n`;
};

/**
 * Writes llms.txt, the pages, the MCP data and the host theme template into `outDir` (replaced), and the skill to
 * `skillFile` when given.
 * `distDir`: the built dist the package facts are read from: the dist/ of a package root (default <root>/dist). A
 * missing or incomplete build, and a directory that is not such a dist/, stop the generation.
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

/** TSX code blocks of a markdown text (the skill's examples). */
export const tsxBlocks = (md) => [...md.matchAll(/```tsx\n([\s\S]*?)\n```/g)].map((m) => m[1]);

/**
 * Stories, stand-alone examples and minimal examples of the components, compiled in one strict program against the
 * shipped declarations. Returns { examples: Map name → { stories, minimal }, report: { perComponent, dropped } }.
 */
const compiledExamples = (records, typeFacts, index, specOf, pkgRoot) => {
  const candidates = new Map();
  const perName = new Map();
  const enumMembers = (enumName) => enumFirst.get(enumName) ?? null;
  const enumFirst = new Map([...typeFacts].filter(([, f]) => f?.kind === 'enum' && f.members.length).map(([n, f]) => [n, f.members[0].name]));
  for (const r of records) {
    const kind = kindOf(r);
    if (kind !== 'component' && kind !== 'parts') continue;
    const prefer = specOf(r.name);
    const stories = storySnippets(r.name, path.join(ROOT, r.from), { index, prefer });
    for (const st of stories) if (st.snippet) candidates.set(`${r.name}/story/${st.id}`, st.snippet);
    const tf = typeFacts.get(r.name);
    const minimal = kind === 'component' && tf?.kind === 'component' ? minimalExample(r.name, tf, { index, prefer, enumMembers }) : null;
    if (minimal) candidates.set(`${r.name}/minimal`, minimal);
    perName.set(r.name, { stories, minimal });
  }
  const diagnostics = checkSnippets(candidates, { root: pkgRoot });
  const dropped = {};
  const drop = (reason) => (dropped[reason] = (dropped[reason] ?? 0) + 1);
  const examples = new Map();
  const perComponent = {};
  for (const [name, { stories, minimal }] of perName) {
    const out = stories.map((st) => {
      const source = { name: st.name, id: st.id, ...(st.code ? { code: st.code, ...(st.playRange ? { playRange: st.playRange } : {}) } : {}) };
      if (!st.snippet) {
        drop(st.why.replace(/^uses \S+ from \S+, which/, 'uses a name from a module').replace(/^renders \S+, which/, 'renders a component').replace(/named \S+/, 'named …').replace(/arg \S+/, 'an arg'));
        return source;
      }
      const d = diagnostics.get(`${name}/story/${st.id}`);
      if (d.length) {
        drop(`does not compile (TS${d[0].code})`);
        return source;
      }
      return { ...source, example: st.snippet };
    });
    const kept = out.filter((x) => x.example).length;
    const minimalOk = minimal && !diagnostics.get(`${name}/minimal`).length ? minimal : null;
    const offered = out.filter((x) => x.code || x.example).length;
    if (out.length > offered) dropped['story not offered: no shippable source, no example'] = (dropped['story not offered: no shippable source, no example'] ?? 0) + out.length - offered;
    examples.set(name, { stories: out, ...(kept ? {} : minimalOk ? { minimal: minimalOk } : {}) });
    perComponent[name] = { stories: out.length, offered, examples: kept, minimal: !kept && Boolean(minimalOk) };
  }
  return { examples, report: { perComponent, dropped } };
};

/**
 * Functions (not hooks, not components) that only `'use client'` entries export: a server component gets a client
 * reference for them. Common subpaths first (they have no other entry), then by name.
 */
const clientFunctions = (index, decl, facts) => {
  const withDirective = new Set(facts.useClient?.withDirective ?? []);
  const keyOf = (spec) => (spec === PACKAGE_NAME ? '.' : `.${spec.slice(PACKAGE_NAME.length)}`);
  const out = [];
  for (const [name, hits] of index) {
    if (!/^[a-z]/.test(name) || /^use[A-Z]/.test(name) || !hits.some((h) => h.value)) continue;
    const subs = hits.filter((h) => h.specifier !== PACKAGE_NAME);
    if (!subs.length || !subs.every((h) => withDirective.has(keyOf(h.specifier)))) continue;
    if (decl.of(subs[0].specifier, name)?.kind !== 'function') continue;
    out.push({ name, specifier: subs[0].specifier });
  }
  const common = (x) => Number(!x.specifier.includes('/common/'));
  return out.sort((a, b) => common(a) - common(b) || a.name.localeCompare(b.name, 'en'));
};

/**
 * Value exports that exist only under `<pkg>/common/<Name>` (not in the root): one entry per specifier that exports
 * the name, so a name several subpaths export (`default` above all) is listed under each of them.
 */
export const commonOnly = (index) =>
  [...index]
    .filter(([, hits]) => hits.length && hits.every((h) => h.specifier.startsWith(`${PACKAGE_NAME}/common/`)) && hits.some((h) => h.value))
    .flatMap(([name, hits]) => hits.filter((h) => h.value).map((h) => ({ name, specifier: h.specifier })))
    .sort((a, b) => a.specifier.localeCompare(b.specifier, 'en') || a.name.localeCompare(b.name, 'en'));

/**
 * Why `outDir` cannot be the output directory, or null. generate() removes that directory before it writes, so it must
 * be absent, empty or an earlier output of this generator (it holds llms.txt or INPUTS_FILE, or nothing but the
 * generator's own directories), and never the repository or a directory that holds it: a mistyped argument (`.`,
 * `..`, `src`) would otherwise delete what it names.
 */
export const outputDirProblem = (outDir, root = ROOT) => {
  const dir = path.resolve(outDir);
  const toRoot = path.relative(dir, root);
  if (toRoot === '' || (toRoot !== '..' && !toRoot.startsWith(`..${path.sep}`) && !path.isAbsolute(toRoot)))
    return `refusing ${dir} as the output directory: it is removed before the files are written, and it holds the repository.`;
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    return `refusing ${dir} as the output directory: ${e.code === 'ENOTDIR' ? 'it is a file' : e.message}.`;
  }
  // An earlier output names itself; one that stopped before its first file holds only the generator's own directories.
  const own = ['components', 'mcp', path.basename(path.dirname(HOST_THEME_FILE))];
  if (entries.includes('llms.txt') || entries.includes(INPUTS_FILE) || entries.every((e) => own.includes(e))) return null;
  return `refusing ${dir} as the output directory: it is removed before the files are written, and it holds files this generator did not write (no llms.txt, no ${INPUTS_FILE}). Name an empty or a new directory.`;
};

export const generate = (outDir, { distDir, skillFile = null } = {}) => {
  const refused = outputDirProblem(outDir);
  if (refused) throw new Error(`[generate-agent-docs] ${refused}`);
  const { main } = require('./generate-exports-props.js');
  const all = [...parseEntryExports(path.join(ROOT, 'src', 'index.ts'))].sort();
  const special = all.filter((n) => Object.hasOwn(SPECIAL_PAGES, n));
  const names = all.filter((n) => !special.includes(n));
  const facts = packageFacts({ distDir });
  // The build facts must exist and be newer than their sources: no section is written from a missing or stale build.
  // facts.distDir is null when the build has no index.js: nothing below can be read from it.
  if (!facts.distDir) throw new Error(`[generate-agent-docs] no build in ${path.resolve(distDir ?? path.join(ROOT, 'dist'))} (index.js is missing): build the library first (pnpm run build-lib).`);
  const pkgRoot = path.dirname(facts.distDir);
  // The declarations, the sheets and package.json are read beside the build, by their paths in package.json: another
  // build stands in only as the dist/ of a package root (an extracted archive's package/dist).
  if (path.basename(facts.distDir) !== 'dist' || !fs.existsSync(path.join(pkgRoot, 'package.json')))
    throw new Error(`[generate-agent-docs] ${facts.distDir} cannot stand in for the build: give the dist/ directory of a package root (a directory named dist beside its package.json).`);
  const stale = staleBuildProblem({ root: ROOT, pkgRoot });
  if (stale) throw new Error(`[generate-agent-docs] ${stale}`);
  const records = main({ write: false, quiet: true, names }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const r of records) r.statics = staticsOfSource(read(path.join(ROOT, r.from)), r.name);
  const lost = Object.keys(PARTS).filter((n) => !records.some((r) => r.name === n));
  if (lost.length) throw new Error(`[generate-agent-docs] PARTS documents ${lost.join(', ')}, which src/index.ts does not export`);
  facts.subpathOf = (name) => exportFacts(name, facts).import.subpath ?? null;
  // The package as a strict consumer sees it: prop facts, signatures, enum members, the public names per specifier.
  const decl = exportTypes(null, { root: pkgRoot });
  const index = publicIndex(decl);
  const specOf = (name) => facts.subpathOf(name) ?? PACKAGE_NAME;
  const typeFacts = new Map();
  const unresolved = [];
  for (const r of records) {
    const tf = decl.of(specOf(r.name), r.name) ?? decl.of(PACKAGE_NAME, r.name);
    if (!tf) unresolved.push(r.name);
    typeFacts.set(r.name, tf);
  }
  if (unresolved.length) throw new Error(`[generate-agent-docs] not found in the shipped declarations: ${unresolved.join(', ')}`);
  const { examples, report } = compiledExamples(records, typeFacts, index, specOf, pkgRoot);
  const theme = themeFacts();
  const wordpress = parseEntryExports(path.join(ROOT, 'src', 'index-wordpress.ts'));
  const staleMui = [];
  const byName = new Map(records.map((r) => [r.name, r]));
  const mcp = buildMcpData({ records, kindOf, loadMeta: (n) => metaOf(byName.get(n), staleMui), facts, typeFacts, examples });
  const mcpByName = new Map(mcp.components.map((c) => [c.name, c]));
  const storyTotals = new Map([...examples].map(([n, e]) => [n, e.stories.length]));
  // Host facts from the build: what renders on a server (ssr-probe), the knobs, the channel tokens, module resolution.
  const flatCss = facts.sheets.flat?.path && fs.existsSync(facts.sheets.flat.path) ? read(facts.sheets.flat.path) : null;
  facts.ssr = serverRenderFacts(facts.distDir);
  facts.moduleResolution = moduleFacts(JSON.parse(read(path.join(pkgRoot, 'package.json'))));
  // What the declarations need beyond the package's dependencies: the root and the entries of the skill's setup.
  facts.libCheck = libCheckFacts({ root: pkgRoot, specifiers: [PACKAGE_NAME, ...['Button', 'Switch', 'VanguardThemeProvider', 'defineVanguardConfig'].map((n) => facts.subpathOf(n)).filter(Boolean)] });
  const knobs = knobFacts(ROOT, flatCss);
  if (knobs) facts.knobs = { file: KNOBS_FILE, count: knobs.count, onSwitch: knobs.onSwitch ?? knobs.count };
  if (knobs) facts.radiusKnobs = literalRadiusKnobs(knobs, flatCss ?? '');
  if (flatCss && theme?.scheme?.attribute) facts.channels = channelTokens(flatCss, theme.scheme.attribute);
  const knobsByPage = knobs ? new Map(knobs.components.filter((c) => records.some((r) => r.name === c.name)).map((c) => [c.name, c.knobs])) : null;
  const pages = buildPages(records, wordpress, facts, { typeFacts, mcpByName, storyTotals, knobsByPage });
  for (const name of special) pages.set(name, SPECIAL_PAGES[name].page(wordpress.has(name), facts));
  const recorded = new Set(records.map((r) => r.name));
  const noPage = names.filter((n) => !recorded.has(n));
  if (noPage.length) console.warn(`[generate-agent-docs] exported without a page: ${noPage.join(', ')}`);
  const layeredCss = facts.sheets.layered?.path && fs.existsSync(facts.sheets.layered.path) ? read(facts.sheets.layered.path) : null;
  const collisions = flatCss ? collisionLists({ css: flatCss, layeredCss, facts }) : null;
  if (collisions) facts.collisions = { file: COLLISIONS_FILE, counts: collisions.counts, sentences: COLLISION_SENTENCES };
  // A built sheet and no template is an error, not a missing section (buildHostTheme throws with the reason).
  const hostTheme = flatCss ? buildHostTheme({ css: flatCss, theme, facts }) : null;
  if (hostTheme && !facts.hostTheme) facts.hostTheme = { file: HOST_THEME_FILE };
  const common = commonOnly(index);
  facts.rootExports = decl.exportsOf(PACKAGE_NAME).length;
  facts.commonOnly = common;
  // The skill is built on every run, also when it is not written (no `skillFile`): the fingerprint below records the
  // skill of this generation, so docs written without it never vouch for a skill file from another one.
  const skill = buildSkill({
    facts,
    theme,
    entries: [...mcp.components, ...mcp.hooks, ...mcp.helpers],
    exported: new Set(all),
    cssLightDark: (facts.sheets.flat?.lightDark ?? 0) > 0,
    server: serverFacts(records, facts) && { ...serverFacts(records, facts), functions: clientFunctions(index, decl, facts) },
    messageKeys: validationMessageKeys(pkgRoot),
  });
  {
    // The skill's own examples are hand-written: they must compile, or the build fails.
    const blocks = new Map(tsxBlocks(skill).map((b, i) => [`skill/${i}`, b]));
    const failed = [...checkSnippets(blocks, { root: pkgRoot })].filter(([, d]) => d.length);
    if (failed.length)
      throw new Error(`[generate-agent-docs] skill examples do not compile: ${failed.map(([id, d]) => `${id}: ${d.map((x) => `TS${x.code} line ${x.line} ${x.message}`).join('; ')}`).join(' | ')}`);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'components'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'mcp'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'llms.txt'), buildLlms(records, wordpress, special, noPage, facts, theme));
  for (const [name, md] of pages) fs.writeFileSync(path.join(outDir, 'components', `${name}.md`), md);
  fs.writeFileSync(path.join(outDir, 'mcp', MCP_DATA_FILE), `${JSON.stringify(mcp)}\n`);
  const themeDir = path.join(outDir, path.basename(path.dirname(HOST_THEME_FILE)));
  if (hostTheme || collisions) fs.mkdirSync(themeDir, { recursive: true });
  if (hostTheme) fs.writeFileSync(path.join(themeDir, path.basename(HOST_THEME_FILE)), hostTheme);
  if (collisions) fs.writeFileSync(path.join(themeDir, path.basename(COLLISIONS_FILE)), collisions.text);
  if (knobs) {
    fs.mkdirSync(themeDir, { recursive: true });
    fs.writeFileSync(path.join(themeDir, path.basename(KNOBS_FILE)), knobsDoc(knobs, { marker: `${GENERATED_MARKER} from ${PKG}${facts.version ? ` ${facts.version}` : ''}`, pages: new Set(pages.keys()) }));
  }
  if (skillFile) {
    fs.mkdirSync(path.dirname(skillFile), { recursive: true });
    fs.writeFileSync(skillFile, skill);
  }
  // What these files were generated from (scripts/agent-inputs.mjs), for the package gate.
  fs.writeFileSync(path.join(outDir, INPUTS_FILE), `${JSON.stringify(inputsRecord({ root: ROOT, pkgRoot, skill }), null, 2)}\n`);
  return {
    count: pages.size,
    sources: Object.fromEntries(records.map((r) => [r.name, r.from])),
    mcp: { components: mcp.components.length, hooks: mcp.hooks.length, helpers: mcp.helpers.length },
    themeTemplate: hostTheme !== null,
    collisions: collisions?.counts ?? null,
    knobs: knobs ? { count: knobs.count, groups: knobs.components.length, onPages: knobsByPage?.size ?? 0 } : null,
    ssr: facts.ssr,
    examples: report,
    staleMui,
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
  const { count, mcp, themeTemplate, examples, staleMui } = generate(outDir, { distDir, skillFile });
  const per = Object.values(examples.perComponent);
  const kept = per.reduce((n, c) => n + c.examples, 0);
  console.log(
    `[generate-agent-docs] ${count} pages + llms.txt + MCP data (${mcp.components} components, ${mcp.hooks} hooks, ${mcp.helpers} helpers)${themeTemplate ? ' + theme template' : ''} → ${rel(outDir) || outDir}${skillFile ? `; skill → ${rel(skillFile)}` : ''}`,
  );
  console.log(
    `[generate-agent-docs] examples: ${kept} stand-alone story examples compile (${per.filter((c) => c.examples).length} components), ${per.filter((c) => c.minimal).length} minimal, ${per.filter((c) => !c.examples && !c.minimal).length} components without; dropped: ${Object.entries(examples.dropped).map(([k, v]) => `${v} ${k}`).join(', ')}`,
  );
  if (staleMui.length) console.log(`[generate-agent-docs] recommendations naming MUI internals left out (the runtime no longer imports MUI; fix src/exports-meta): ${staleMui.join(', ')}`);
}
