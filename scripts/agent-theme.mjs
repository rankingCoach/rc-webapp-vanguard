/**
 * The host theme template (docs/theme/host-theme.template.css), written by scripts/generate-agent-docs.mjs: what a host
 * copies into its own CSS to give Vanguard its colours, radii and fonts.
 *
 * Everything in it comes from two sources, never from a hand-written list:
 * - the knobs registry (src/vanguard-config/knobs.registry.json): which variables are the design-language role tokens
 *   (`kind: token`, `--vgk-role-*`), the DOM switch that selects a look, the colour-scheme switch, the co-brand variables
 *   (`cobrandVar`) some knobs read first;
 * - the built sheet (dist/vanguard.css): the value of each role token in the default look, light and dark, exactly as
 *   the sheet declares it on the switch element, and which CSS properties read it.
 *
 * The template sets every role token on the switch element in `@layer vanguard.config` at the value the default look
 * already has, so the file unchanged paints nothing differently (scripts/_host-theme.spec.ts checks it).
 */

export const HOST_THEME_FILE = 'docs/theme/host-theme.template.css';

// ---------------------------------------------------------------------------------------------------------------
// A small CSS reader: enough for a built sheet (rules, at-rules with and without blocks, declarations, comments,
// strings, nesting). No dependency: the generator ships in the package and runs in builds that must not need one.

const skipString = (css, i) => {
  const q = css[i];
  for (let j = i + 1; j < css.length; j++) {
    if (css[j] === '\\') j++;
    else if (css[j] === q) return j;
  }
  return css.length - 1;
};

/** Parses a stylesheet into `{ type: 'root'|'rule'|'atrule', selector, name, params, decls, nodes }`. */
export const parseCss = (css) => {
  const root = { type: 'root', nodes: [], decls: [] };
  const stack = [root];
  let buf = '';
  let depth = 0; // parentheses / brackets in the current prelude or value
  const flushDecl = (node) => {
    const text = buf.trim();
    buf = '';
    if (!text) return;
    if (text.startsWith('@')) {
      const m = text.match(/^@([\w-]+)\s*([\s\S]*)$/);
      node.nodes.push({ type: 'atrule', name: m[1], params: m[2].trim(), nodes: null, decls: [], parent: node });
      return;
    }
    const colon = text.indexOf(':');
    if (colon < 1) return;
    let value = text.slice(colon + 1).trim();
    const important = /!\s*important$/i.test(value);
    if (important) value = value.replace(/\s*!\s*important$/i, '').trim();
    node.decls.push({ prop: text.slice(0, colon).trim(), value, important });
  };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = skipString(css, i);
      buf += css.slice(i, end + 1);
      i = end;
      continue;
    }
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth = Math.max(0, depth - 1);
    const node = stack[stack.length - 1];
    if (depth === 0 && c === '{') {
      const prelude = buf.trim();
      buf = '';
      const child = prelude.startsWith('@')
        ? (() => {
            const m = prelude.match(/^@([\w-]+)\s*([\s\S]*)$/);
            return { type: 'atrule', name: m[1], params: m[2].trim(), nodes: [], decls: [] };
          })()
        : { type: 'rule', selector: prelude.replace(/\s+/g, ' '), nodes: [], decls: [] };
      child.parent = node;
      node.nodes.push(child);
      stack.push(child);
    } else if (depth === 0 && c === ';') flushDecl(node);
    else if (depth === 0 && c === '}') {
      flushDecl(node);
      if (stack.length > 1) stack.pop();
    } else buf += c;
  }
  flushDecl(stack[stack.length - 1]);
  return root;
};

/** Calls `fn(node, ancestors)` for every rule; `ancestors` are the enclosing at-rules, outermost first. */
export const walkRules = (node, fn, ancestors = []) => {
  for (const child of node.nodes ?? []) {
    if (child.type === 'rule') fn(child, ancestors);
    if (child.nodes) walkRules(child, fn, child.type === 'atrule' ? [...ancestors, child] : ancestors);
  }
};

/** Top-level comma split (a comma inside `:is(…)` or `[…]` stays). */
export const splitSelectors = (selector) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const c of selector) {
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};

const unquote = (s) => s.replace(/=(["'])([^"']*)\1\]/g, '=$2]');

// ---------------------------------------------------------------------------------------------------------------

/**
 * The selectors of the switch element in the default look, as the sheet writes them: the bare switch (every
 * design-language look) and the default look's overlay value. `prefix` is a colour-scheme condition on the scheme
 * element (`:root[data-color-scheme=dark] `) or empty.
 */
const switchMatcher = (theme) => {
  const sw = theme.switch;
  const scheme = theme.scheme ?? {};
  const bare = `${sw.element}[${sw.attribute}]`;
  const overlay = theme.defaultValue ? `${sw.element}[${sw.attribute}=${theme.defaultValue}]` : null;
  const schemeEl = scheme.element === 'html' ? '(?::root|html)' : scheme.element;
  const prefix = scheme.attribute ? new RegExp(`^${schemeEl.replace(/[[\]]/g, '\\$&')}\\[${scheme.attribute}=([\\w-]+)\\] $`) : null;
  return {
    bare,
    overlay,
    /** `{ prefix, scheme }` when `selector` names the switch element of the default look, else null. */
    match(selector) {
      const s = unquote(selector);
      for (const target of [overlay, bare]) {
        if (!target || !s.endsWith(target)) continue;
        const pre = s.slice(0, s.length - target.length);
        if (pre === '') return { prefix: '', scheme: null, target };
        const m = prefix && pre.match(prefix);
        if (m) return { prefix: pre, scheme: m[1], target };
      }
      return null;
    },
  };
};

const atPrelude = (a) => `@${a.name}${a.params ? ` ${a.params}` : ''}`;

/**
 * Role-token declarations of the switch element in the default look, per context (colour-scheme prefix + enclosing
 * conditional at-rules), with the cascade applied: a later Vanguard layer wins over an earlier one, source order
 * decides inside a layer (bare switch and overlay have the same specificity). Throws when a role token is declared
 * on the switch outside the `vanguard.*` layers: a template in `vanguard.config` could not override it.
 */
export const roleDeclarations = (tree, theme, layerOrder) => {
  const roles = new Set(theme.roles.map((r) => r.var));
  const sw = switchMatcher(theme);
  const contexts = new Map();
  let order = 0;
  walkRules(tree, (rule, ancestors) => {
    const layers = ancestors.filter((a) => a.name === 'layer').map((a) => a.params);
    const conditions = ancestors.filter((a) => a.name !== 'layer').map(atPrelude);
    for (const selector of splitSelectors(rule.selector)) {
      const m = sw.match(selector);
      if (!m) continue;
      for (const d of rule.decls) {
        if (!roles.has(d.prop)) continue;
        const layer = layers.at(-1) ?? null;
        const rank = layer === null ? -1 : layerOrder.indexOf(layer);
        if (rank < 0)
          throw new Error(`[agent-theme] ${d.prop} is declared on ${selector} outside the layers ${layerOrder.join(', ')}`);
        const key = JSON.stringify([m.prefix, conditions]);
        if (!contexts.has(key)) contexts.set(key, { prefix: m.prefix, scheme: m.scheme, conditions, decls: new Map() });
        if (d.important) throw new Error(`[agent-theme] ${d.prop} is declared !important on ${selector}`);
        const slot = contexts.get(key).decls;
        const prev = slot.get(d.prop);
        // Same specificity everywhere here: the later layer wins, then the later declaration.
        if (!prev || rank >= prev.rank) slot.set(d.prop, { value: d.value, rank, order: order++, selector });
      }
    }
  });
  return [...contexts.values()].sort((a, b) => a.prefix.localeCompare(b.prefix, 'en') || a.conditions.length - b.conditions.length);
};

const varRefs = (value) => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);

const CATEGORY = [
  ['radius', /radius|corner-shape/],
  ['shadow', /shadow/],
  ['line', /^(border|outline|column-rule)/],
  ['fill', /^background/],
  ['text', /^(color|-webkit-text-fill-color|caret-color|text-decoration|fill|stroke)$/],
  ['font', /^font/],
];
const categoryOf = (prop) => CATEGORY.find(([, re]) => re.test(prop))?.[0] ?? 'other';

const GROUPS = [
  ['fill', 'Fills: backgrounds of the page, surfaces, controls and states'],
  ['text', 'Text and icon colours'],
  ['line', 'Lines: borders, dividers, field edges, outlines'],
  ['shadow', 'Shadows and focus rings'],
  ['radius', 'Corner radii'],
  ['font', 'Font'],
  ['other', 'Other properties'],
  ['none', 'Read by no rule of the default look (rankingCoach looks, other variables, or the host read them)'],
];

/**
 * What each role token paints in the default look, and what derives from it: from the switch declarations of the
 * light context (the variables of the switch element, role tokens and component knobs) and every rule of the sheet
 * that is not scoped to another look. `paints[var]` counts declarations by property group; `dependants[var]` counts
 * the variables of the switch element whose value reads it, directly or through another variable.
 */
export const roleUsage = (tree, theme) => {
  const sw = switchMatcher(theme);
  const other = new RegExp(`\\[${theme.switch.attribute}=(?!${theme.defaultValue ?? '\\b'}\\])|:not\\(\\[${theme.switch.attribute}`);
  const values = new Map();
  const uses = [];
  walkRules(tree, (rule, ancestors) => {
    const conditional = ancestors.some((a) => a.name !== 'layer');
    const selectors = splitSelectors(rule.selector);
    const onSwitch = selectors.every((s) => sw.match(s)?.prefix === '');
    if (onSwitch && !conditional) {
      for (const d of rule.decls) if (d.prop.startsWith('--')) values.set(d.prop, d.value);
      return;
    }
    if (selectors.every((s) => other.test(unquote(s)))) return;
    for (const d of rule.decls) if (!d.prop.startsWith('--') && d.value.includes('var(')) uses.push([d.prop, varRefs(d.value)]);
  });
  const graph = new Map([...values].map(([k, v]) => [k, varRefs(v)]));
  const memo = new Map();
  const closure = (v, seen = new Set()) => {
    if (memo.has(v)) return memo.get(v);
    if (seen.has(v)) return new Set([v]);
    seen.add(v);
    const out = new Set([v]);
    for (const r of graph.get(v) ?? []) for (const x of closure(r, seen)) out.add(x);
    memo.set(v, out);
    return out;
  };
  const roles = theme.roles.map((r) => r.var);
  const roleSet = new Set(roles);
  const paints = Object.fromEntries(roles.map((r) => [r, {}]));
  const otherProps = new Set();
  for (const [prop, refs] of uses) {
    const reach = new Set();
    for (const r of refs) for (const x of closure(r)) reach.add(x);
    const cat = categoryOf(prop);
    for (const x of reach) {
      if (!roleSet.has(x)) continue;
      paints[x][cat] = (paints[x][cat] ?? 0) + 1;
      if (cat === 'other') otherProps.add(prop);
    }
  }
  const dependants = Object.fromEntries(roles.map((r) => [r, 0]));
  for (const v of graph.keys()) for (const x of closure(v)) if (x !== v && roleSet.has(x)) dependants[x]++;
  const derivesFrom = Object.fromEntries(roles.map((r) => [r, (graph.get(r) ?? []).filter((x) => roleSet.has(x))]));
  return { paints, dependants, derivesFrom, otherProps: [...otherProps].sort() };
};

const primaryGroup = (counts) => {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return entries.length ? entries[0][0] : 'none';
};
const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

/** The role tokens a host sets first: no other role token in their value, and the most variables derive from them. */
export const FIRST_THRESHOLD = 10;
export const firstTokens = (usage) =>
  Object.entries(usage.dependants)
    .filter(([v, n]) => n >= FIRST_THRESHOLD && usage.derivesFrom[v].length === 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .map(([v, n]) => ({ var: v, dependants: n }));

/** Co-brand variables, wrapped: the role tokens that read one are named, knobs only counted. */
const cobrandLines = (cobrand, roleVars) => {
  if (!cobrand.length) return [];
  const items = cobrand.map((c) => {
    const roles = c.readers.filter((r) => roleVars.has(r));
    const knobs = c.readers.length - roles.length;
    return `${c.var} (${[...roles, ...(knobs ? [`${knobs} knob${knobs > 1 ? 's' : ''}`] : [])].join(', ')})`;
  });
  const lines = ['Co-brand variables: host theme variables some knobs read before their own value (registry cobrandVar).', 'Setting one changes what reads it; the role tokens below stay the way to theme:'];
  let cur = ' ';
  for (const item of items) {
    if (cur.length + item.length + 2 > 116) {
      lines.push(cur.trimEnd());
      cur = ' ';
    }
    cur += ` ${item};`;
  }
  lines.push(cur.trimEnd(), '');
  return lines;
};

const comment = (lines, indent = '') => [`${indent}/*`, ...lines.map((l) => `${indent} *${l ? ` ${l}` : ''}`), `${indent} */`];

/**
 * The template text. Throws with the reason when the registry or the sheet lacks what it needs (a built sheet with no
 * template is a build error, not a missing section). `css`: the built flat sheet; `theme`: themeFacts (roles, switch,
 * scheme, cobrand); `facts`: packageFacts (name, version, sheets, configEntry).
 */
export const buildHostTheme = ({ css, theme, facts }) => {
  const fail = (why) => {
    throw new Error(`[agent-theme] cannot build the host theme template: ${why}`);
  };
  if (!theme) fail('no knobs registry (themeFacts returned nothing)');
  if (!theme.switch?.element) fail('the knobs registry names no design-language switch element');
  if (!theme.defaultValue) fail('the knobs registry names no default value of the design-language switch');
  const tree = parseCss(css);
  const layerOrder = facts.sheets.layered?.layers ?? facts.sheets.flat?.layers ?? [];
  if (!layerOrder.includes('vanguard.config')) fail(`the sheet declares no layer vanguard.config (layers: ${layerOrder.join(', ') || 'none'})`);
  const contexts = roleDeclarations(tree, theme, layerOrder);
  const light = contexts.find((c) => c.prefix === '' && c.conditions.length === 0);
  if (!light) fail(`no unconditioned rule on ${theme.switch.element}[${theme.switch.attribute}] declares the role tokens`);
  const missing = theme.roles.filter((r) => !light.decls.has(r.var)).map((r) => r.var);
  if (missing.length) throw new Error(`[agent-theme] role tokens not declared on the switch element: ${missing.join(', ')}`);
  const usage = roleUsage(tree, theme);
  const first = firstTokens(usage);
  const sw = theme.switch;
  const bare = `${sw.element}[${sw.attribute}]`;
  const overlay = `${sw.element}[${sw.attribute}=${theme.defaultValue}]`;
  const lightDark = [...light.decls.values()].filter((d) => d.value.includes('light-dark(')).length;
  const sheetLightDark = facts.sheets.flat?.lightDark ?? 0;
  const fontRule = facts.sheets.flat?.hostRules?.find((r) => r.startsWith(':where(html'));
  const fontVar = css.match(/:where\(html:has\(>body\[[^\]]+\]\)\)\{font-family:var\((--[\w-]+)/)?.[1] ?? null;
  const differs = theme.roles.filter((r) => {
    const d = light.decls.get(r.var);
    return d && d.selector !== bare;
  }).length;
  const scheme = theme.scheme ?? {};

  const head = comment([
    `Host theme template for ${facts.name} ${facts.version}.`,
    `Generated by scripts/generate-agent-docs.mjs from the knobs registry and the built sheet. Do not edit it in the package:`,
    `copy it into the host's own CSS and change the values there.`,
    '',
    `What it is: the ${theme.roles.length} design-language tokens (--vgk-role-* and --vgk-ground-*) of the default look, set on the switch element`,
    `${bare} in @layer vanguard.config, which wins over the layers Vanguard declares them in. Every value is the`,
    `one the default look (${overlay}, defineVanguardConfig({ preset: 'default' })) already has, so this file`,
    `unchanged paints nothing differently. ${differs} of the values are the default look's own; under a look other than`,
    `'${theme.defaultValue}' they would change it, so use the file with the default look only.`,
    '',
    `Set these first. The most variables of the switch element derive from them (role tokens and component knobs,`,
    `counted in the default look; each has no other role token in its value):`,
    ...first.map((f) => `  ${f.var} (${f.dependants})`),
    `Then the surfaces (--vgk-role-background, --vgk-role-surface, --vgk-role-surface-variant), the font (--vgk-role-font-sans) and the radii.`,
    `Each token below says what it paints: declarations of the sheet that read it, by property, in the default look.`,
    '',
    'Two notes:',
    ...(sheetLightDark
      ? [
          `1. Dark mode. ${lightDark} values here and ${sheetLightDark} in the sheet use light-dark(light, dark): they follow the CSS`,
          `   color-scheme of the element. A bundler that compiles CSS with Lightning CSS (Next.js) rewrites light-dark() into`,
          `   variables that only a color-scheme declaration it compiles itself defines; next-themes sets color-scheme inline,`,
          `   so every such colour is invalid (a primary button without fill). Add one compiled rule to the host's CSS:`,
          `     :root { color-scheme: light; }  .dark { color-scheme: dark; }   (the host's own dark selector)`,
          ...(scheme.attribute
            ? [
                `   The channel tokens (--vgk-role-*-rgb) switch on ${scheme.element}[${scheme.attribute}=${scheme.dark}] instead (rules at the end of this file);`,
                `   a host that switches with a class sets that attribute too (next-themes: attribute={['class', '${scheme.attribute}']}).`,
              ]
            : []),
        ]
      : [`1. Dark mode: the values here carry their dark variant as the sheet declares it.`]),
    ...(fontRule && fontVar
      ? [
          `2. The font. Components read --vgk-role-font-sans (below). The default look also sets font-family on the host's own <html>`,
          `   (${fontRule}) from var(${fontVar}, var(--vgk-role-font-sans, …)): that rule reads ${fontVar} on <html>, not`,
          `   on ${sw.element}, so a host that defines ${fontVar} defines it on <html>.${facts.sheets.layered && !facts.sheets.layered.hostRules.some((r) => r.startsWith(':where(html')) ? ` ${facts.sheets.layered.specifier} leaves that rule out.` : ''}`,
        ]
      : []),
    '',
    ...cobrandLines(theme.cobrand ?? [], new Set(theme.roles.map((r) => r.var))),
    facts.knobs
      ? `Component knobs (--vgk-*) go into the same block; ${facts.knobs.file} (beside this file) lists all ${facts.knobs.count} per component with the default look's values.`
      : `Component knobs (--vgk-*) go into the same block; their names are VANGUARD_TOKEN_KNOBS of ${facts.configEntry ?? facts.name}.`,
    'No !important: the layer order decides.',
    ...(facts.collisions
      ? [
          '',
          `Names to avoid in the host: ${facts.collisions.file} (beside this file) lists the ${facts.collisions.counts.bare + facts.collisions.counts.other} class names`,
          `Vanguard styles without an anchor of its own and the ${facts.collisions.counts.rootVars} custom properties it declares on the root.`,
        ]
      : []),
  ]);

  const groups = new Map(GROUPS.map(([k]) => [k, []]));
  for (const r of theme.roles) {
    const counts = usage.paints[r.var];
    groups.get(primaryGroup(counts)).push(r.var);
  }
  const label = { fill: 'fill', text: 'text', line: 'line', shadow: 'shadow', radius: 'radius', font: 'font', other: 'other' };
  const note = (v) => {
    const counts = Object.entries(usage.paints[v]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'));
    const parts = [];
    if (counts.length) parts.push(counts.map(([c, n]) => `${label[c]} ${n}`).join(', '));
    if (usage.dependants[v]) parts.push(`${usage.dependants[v]} ${usage.dependants[v] === 1 ? 'derives' : 'derive'} from it`);
    if (usage.derivesFrom[v].length) parts.push(`follows ${usage.derivesFrom[v].join(', ')}`);
    return parts.length ? ` /* ${parts.join('; ')} */` : '';
  };
  const body = [];
  for (const [key, title] of GROUPS) {
    const vars = groups.get(key);
    if (!vars.length) continue;
    vars.sort((a, b) => total(usage.paints[b]) - total(usage.paints[a]) || a.localeCompare(b, 'en'));
    body.push('', `    /* ${title}${key === 'other' && usage.otherProps.length ? ` (${usage.otherProps.join(', ')})` : ''} */`);
    for (const v of vars) body.push(`    ${v}: ${light.decls.get(v).value};${note(v)}`);
    // Controls that do not follow these tokens: their radius knob holds a literal (agent-knobs.mjs literalRadiusKnobs).
    if (key === 'radius' && facts.radiusKnobs?.length) {
      body.push(`    /* Not following the tokens above: ${facts.radiusKnobs.length} radius knobs hold a literal in the default look. Set the knob here:`);
      for (const k of facts.radiusKnobs)
        body.push(`     *   ${k.var}: ${k.value} (${k.component}${k.cobrandFirst ? `; reads ${k.cobrandVar} first, so that variable, which other controls read too, also changes it` : ''})`);
      body.push('     */');
    }
  }

  const extra = [];
  for (const ctx of contexts) {
    if (ctx === light) continue;
    const decls = theme.roles.filter((r) => ctx.decls.has(r.var));
    if (!decls.length) continue;
    const inner = [`${ctx.prefix}${bare} {`, ...decls.map((r) => `  ${r.var}: ${ctx.decls.get(r.var).value};`), '}'];
    let block = inner;
    for (const cond of [...ctx.conditions].reverse()) block = [`${cond} {`, ...block.map((l) => `  ${l}`), '}'];
    extra.push('', ...block.map((l) => `  ${l}`));
  }

  const lines = [
    ...head,
    `@layer ${layerOrder.join(', ')};`,
    '',
    '@layer vanguard.config {',
    `  ${bare} {`,
    ...body.slice(1),
    '  }',
    ...(extra.length
      ? ['', `  /* Dark values the sheet declares with a selector instead of light-dark() (${scheme.element}[${scheme.attribute}]). */`, ...extra.slice(1)]
      : []),
    '}',
  ];
  return `${lines.join('\n')}\n`;
};
