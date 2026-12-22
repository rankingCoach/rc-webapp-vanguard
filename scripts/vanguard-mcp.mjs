/**
 * Vanguard MCP server: `vanguard mcp` (scripts/vanguard-cli.js). Speaks MCP over stdio (JSON-RPC 2.0, one message per
 * line) with no dependency, and serves the data the library build wrote into this package (docs/mcp/vanguard-mcp.json,
 * scripts/agent-mcp-data.mjs), so its answers match the installed version.
 *
 * The eight tools and the shape of their results are the ones of the earlier `vanguard-mcp` server (rc-webapp's agents
 * call them by name): search_components, get_component_details, get_component_examples, get_related_components,
 * search_hooks, get_hook_details, search_helpers, get_helper_details. Details also carry `tier` and `import` where the
 * package has them. Details and examples are brief by default (a few chosen stories; `full: true` gives the earlier
 * server's complete answer), and answers are compact JSON.
 *
 * Usage: vanguard mcp [--data <file>]      (stdout is the protocol; logs go to stderr)
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_DATA = path.join(PACKAGE_ROOT, 'docs', 'mcp', 'vanguard-mcp.json');
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

export const loadData = (file = DEFAULT_DATA) => {
  if (!fs.existsSync(file)) {
    throw new Error(
      `Vanguard MCP data not found at ${file}. It is written by the library build (scripts/generate-agent-docs.mjs); in a checkout run \`node scripts/generate-agent-docs.mjs\` first.`,
    );
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const key of ['components', 'hooks', 'helpers']) if (!Array.isArray(data[key])) throw new Error(`Vanguard MCP data: "${key}" is missing`);
  return data;
};

const lower = (s) => String(s ?? '').toLowerCase();
const findByName = (items, name) => items.find((x) => x.name === name) ?? items.find((x) => lower(x.name) === lower(name));
/** A `limit` argument as a count: whole and at least 1 (a negative one would cut from the end of the list). */
const atMost = (limit) => Math.max(1, Math.floor(limit));

// ---- tools (pure functions of the data; the result objects keep the earlier server's shapes) -------------------------

export const searchComponents = (data, { query, searchMode = 'all', tags, category, limit = 20 }) => {
  const q = lower(query);
  const results = [];
  for (const item of data.components) {
    let score = 0;
    const reasons = [];
    if ((searchMode === 'name' || searchMode === 'all') && lower(item.name).includes(q)) {
      score += lower(item.name) === q ? 20 : 10;
      reasons.push(lower(item.name) === q ? 'Matched name exactly' : 'Matched name');
    }
    if (searchMode === 'keyword' || searchMode === 'semantic' || searchMode === 'all') {
      const hits = (item.keywords ?? []).filter((k) => lower(k).includes(q));
      if (hits.length) {
        score += 5 * hits.length;
        reasons.push(`Matched keywords: ${hits.join(', ')}`);
      }
    }
    if (searchMode === 'semantic' || searchMode === 'all') {
      const hits = (item.tags ?? []).filter((t) => lower(t).includes(q));
      if (hits.length) {
        score += 3 * hits.length;
        reasons.push(`Matched tags: ${hits.join(', ')}`);
      }
      if (lower(item.summary).includes(q)) {
        score += 2;
        reasons.push('Matched summary');
      }
    }
    if (category && lower(item.category) !== lower(category) && lower(item.tier) !== lower(category)) continue;
    if (tags?.length) {
      const own = (item.tags ?? []).map(lower);
      if (!tags.every((t) => own.some((o) => o.includes(lower(t))))) continue;
    }
    if (score > 0)
      results.push({
        score,
        name: item.name,
        kind: 'component',
        storyCount: item.storyCount ?? 0,
        componentPath: item.source?.path,
        summary: item.summary,
        keywords: item.keywords,
        tags: item.tags,
        category: item.category,
        matchReason: reasons.join('; '),
        relevanceScore: Math.min(score / 10, 1),
      });
  }
  // Sorted by the uncapped score (an exact name first), then by name; relevanceScore stays the earlier 0-1 value.
  results.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'en'));
  return results.slice(0, atMost(limit)).map(({ score: _score, ...r }) => r);
};

export const getRelatedComponents = (data, { componentName, relationshipType = 'all', limit = 10 }) => {
  const ref = data.components.find((c) => lower(c.name) === lower(componentName));
  if (!ref) return null;
  const refTags = (ref.tags ?? []).map(lower);
  const refKeywords = (ref.keywords ?? []).map(lower);
  const related = [];
  for (const c of data.components) {
    if (c.name === ref.name) continue;
    let score = 0;
    const reasons = [];
    // similar: shared keywords; same-tags: shared tags; all: both (as the tool's description says)
    const sharedTags = relationshipType === 'similar' ? [] : refTags.filter((t) => (c.tags ?? []).map(lower).includes(t));
    if (sharedTags.length) {
      score += 5 * sharedTags.length;
      reasons.push(`Shares ${sharedTags.length} tags: ${sharedTags.join(', ')}`);
    }
    if (relationshipType === 'similar' || relationshipType === 'all') {
      const sharedKeywords = refKeywords.filter((k) => (c.keywords ?? []).map(lower).includes(k));
      if (sharedKeywords.length) {
        score += 3 * sharedKeywords.length;
        reasons.push(`Shares ${sharedKeywords.length} keywords: ${sharedKeywords.join(', ')}`);
      }
    }
    if (score > 0) related.push({ score, name: c.name, summary: c.summary, relationshipReason: reasons.join('; '), similarityScore: Math.min(score / 10, 1) });
  }
  // Sorted by the uncapped score, as the search is: similarityScore is 1 for every score of 10 or more, and `limit`
  // would otherwise keep the first of those by name instead of the most related.
  related.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'en'));
  return { component: ref.name, related: related.slice(0, atMost(limit)).map(({ score: _score, ...r }) => r) };
};

// ---- examples: the brief default ----------------------------------------------------------------------------------------

export const EXAMPLES_DEFAULT_LIMIT = 3;
/** Story source longer than this (after the brief cut) is not picked by default; it stays reachable by name or `full`. */
export const EXAMPLE_PICK_MAX_CHARS = 2000;
export const EXAMPLE_PICK_MAX_LINES = 40;

/**
 * A story's source without its `play` member (interaction-test steps, not usage). `playRange` is where the generator
 * found that member in `code` (scripts/agent-examples.mjs playRangeOf, from the syntax tree); a story without one, or
 * a range that does not fit the source, leaves the source as it is.
 */
export const withoutPlay = (code, playRange) => {
  if (typeof code !== 'string' || !Array.isArray(playRange)) return code;
  const [start, end] = playRange;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > code.length) return code;
  return code.slice(0, start) + code.slice(end);
};

const DEPRECATED = /@deprecated|\bdeprecated\b/i;
/** The code sets `prop`: `prop: …`, `prop={…}`, `prop="…"`, or a bare JSX attribute (`<Button w100>`). */
const usesProp = (code, prop) => {
  const p = prop.replace(/[$]/g, '\\$');
  return new RegExp(`(?:^|[\\s{,(])${p}\\s*[:=]`).test(code) || new RegExp(`<[A-Z][\\w.]*\\b[^<>]*\\s${p}(?=\\s|/?>)`).test(code);
};

/**
 * The stories shown by default, chosen from the data: stories with a stand-alone `example` (compiled against the
 * shipped declarations by the generator), at most EXAMPLE_PICK_MAX_CHARS long and EXAMPLE_PICK_MAX_LINES lines, with no "deprecated"/"legacy" in the
 * name and no prop documented as deprecated. Among them, greedily: a story that shows a prop not shown yet, then one
 * whose story is not an interaction test (no `play`), then the most new props per square root of its length (short
 * examples that cover much), then the shorter. Returns [{ story, code }] with `code` = the example.
 */
export const pickStories = (component, limit = EXAMPLES_DEFAULT_LIMIT) => {
  const fields = component.props?.fields ?? [];
  const isDeprecated = (f) => f.deprecated || DEPRECATED.test(f.description ?? '');
  const props = fields.filter((f) => !isDeprecated(f)).map((f) => f.name);
  const deprecated = fields.filter(isDeprecated).map((f) => f.name);
  const candidates = (component.stories ?? [])
    .filter((s) => s.example && !/deprecat|legacy/i.test(`${s.name} ${s.id ?? ''}`))
    .map((s) => ({ story: s, code: s.example, test: Boolean(s.playRange) }))
    .filter((c) => c.code.length <= EXAMPLE_PICK_MAX_CHARS && c.code.trimEnd().split('\n').length <= EXAMPLE_PICK_MAX_LINES && !deprecated.some((p) => usesProp(c.code, p)))
    .map((c) => ({ ...c, shows: new Set(props.filter((p) => usesProp(c.code, p))) }));
  const picked = [];
  const shown = new Set();
  // Order of preference: shows a prop not shown yet; is not an interaction test (no `play`); props per sqrt(length);
  // shorter.
  const better = (a, b) => a.useful - b.useful || b.c.test - a.c.test || a.score - b.score || b.c.code.length - a.c.code.length;
  while (picked.length < limit && picked.length < candidates.length) {
    let best = null;
    for (const c of candidates) {
      if (picked.includes(c)) continue;
      const gain = [...c.shows].filter((p) => !shown.has(p)).length;
      const next = { c, useful: gain > 0 ? 1 : 0, score: gain / Math.sqrt(c.code.length + 64) };
      if (!best || better(next, best) > 0) best = next;
    }
    picked.push(best.c);
    for (const p of best.c.shows) shown.add(p);
  }
  return picked.map((c) => ({ story: c.story, code: c.code }));
};

/**
 * Details of a component. Brief by default: the fields an agent writes code from first (import lines, tier, props,
 * their types), then related components, then `storyCount` and the stories the examples tool shows by default.
 * `full: true` lists every story, as the earlier server did.
 */
export const getComponentDetails = (data, { componentName, includeRelated = true, full = false }) => {
  const c = findByName(data.components, componentName);
  if (!c) return null;
  const stories = full ? (c.stories ?? []) : pickStories(c).map((p) => p.story);
  const result = {
    name: c.name,
    metadata: { summary: c.summary, keywords: c.keywords, tags: c.tags, category: c.category },
    ...(c.tier ? { tier: c.tier } : {}),
    import: c.import,
    page: c.page,
    componentPath: c.source?.path,
    ...(c.props?.raw ? { propsInterface: c.props.raw } : {}),
    props: c.props?.fields ?? [],
    ...(c.props?.dependentTypes ? { dependentTypes: c.props.dependentTypes } : {}),
    ...(c.parts ? { parts: c.parts } : {}),
    recommendations: (c.recommendations ?? []).map(({ id, reason }) => (id ? { id, reason } : { reason })),
  };
  if (includeRelated) result.relatedComponents = getRelatedComponents(data, { componentName: c.name, relationshipType: 'all', limit: 5 })?.related ?? [];
  result.storyCount = c.storyCount ?? (c.stories ?? []).length;
  result.stories = stories.map((s) => ({ name: s.name, id: s.id }));
  return result;
};

/**
 * Examples of a component. Default: the stand-alone examples of the stories pickStories chooses (each compiled
 * against the shipped declarations), and the names of the others; when no story has one, the minimal example built
 * from the required props. `storyName` (alias `story`): the story with that name or id, else every story whose name
 * contains it (case-insensitive), as its stand-alone example when it has one, else its story source marked
 * `standalone: false`. `limit`: how many stories at most. `full: true`: complete story sources (and the stand-alone
 * example beside each that has one), every story unless `storyName` or `limit` narrows them.
 */
export const getComponentExamples = (data, { componentName, storyName, story, limit, full = false }) => {
  const c = findByName(data.components, componentName);
  if (!c) return null;
  const wanted = storyName ?? story;
  const all = c.stories ?? [];
  const cap = limit === undefined ? (full || wanted ? Infinity : EXAMPLES_DEFAULT_LIMIT) : atMost(limit);
  let chosen;
  if (wanted) {
    const exact = all.filter((s) => s.name === wanted || s.id === wanted);
    chosen = (exact.length ? exact : all.filter((s) => lower(s.name).includes(lower(wanted)))).slice(0, cap);
  } else chosen = full ? all.slice(0, cap) : pickStories(c, cap).map((p) => p.story);
  const stories = chosen.map((s) => {
    if (full) return { name: s.name, code: s.code ?? s.example, ...(s.code && s.example ? { example: s.example } : {}) };
    return s.example ? { name: s.name, code: s.example } : { name: s.name, code: withoutPlay(s.code, s.playRange), standalone: false };
  });
  const shown = new Set(chosen.map((x) => x.name));
  const others = all.filter((s) => !shown.has(s.name)).map((s) => s.name);
  const minimal = !wanted && !full && !stories.length && c.minimalExample ? { minimalExample: c.minimalExample } : {};
  return { componentName: c.name, storyCount: all.length, stories, ...minimal, ...(others.length ? { otherStories: others } : {}) };
};

const searchByName = (items, query) => items.filter((x) => lower(x.name).includes(lower(query))).map((x) => ({ name: x.name, filePath: x.source?.path }));
export const searchHooks = (data, { query }) => searchByName(data.hooks, query);
export const searchHelpers = (data, { query }) => searchByName(data.helpers, query);
export const getHookDetails = (data, { name }) => findByName(data.hooks, name) ?? null;
export const getHelperDetails = (data, { name }) => findByName(data.helpers, name) ?? null;

// ---- tool table: JSON Schemas (the earlier zod shapes), descriptions, handlers ----------------------------------------

const str = (description) => ({ type: 'string', description });
export const TOOLS = [
  {
    name: 'search_components',
    description:
      'Search for components with multiple modes: name (component name), keyword (metadata keywords), semantic (all text fields), or all (combined). Supports filtering by tags and category (core, common, or a tier: primitives, core, common), with relevance scoring.',
    inputSchema: {
      type: 'object',
      properties: {
        query: str('Search query to find components (case-insensitive)'),
        searchMode: { type: 'string', enum: ['name', 'keyword', 'semantic', 'all'], default: 'all', description: 'Search mode: name (component name), keyword (metadata keywords), semantic (all text fields), all (combined)' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Filter by tags (e.g., ["forms", "input"])' },
        category: str('Filter by category (e.g., "core", "common") or tier ("primitives")'),
        limit: { type: 'number', default: 20, description: 'Maximum number of results to return' },
      },
      required: ['query'],
    },
    run: (data, input) => {
      const results = searchComponents(data, input);
      return { results, totalMatches: results.length };
    },
  },
  {
    name: 'get_related_components',
    description: 'Discover components related to a reference component based on shared tags, keywords, or category. Helps find similar or alternative components.',
    inputSchema: {
      type: 'object',
      properties: {
        componentName: str('Name of the reference component'),
        relationshipType: { type: 'string', enum: ['similar', 'same-tags', 'all'], default: 'all', description: 'Type of relationship: similar (shared keywords), same-tags (shared tags only), all (combined)' },
        limit: { type: 'number', default: 10, description: 'Maximum number of related components to return' },
      },
      required: ['componentName'],
    },
    run: (data, input) => getRelatedComponents(data, input) ?? { error: `Component "${input.componentName}" not found` },
  },
  {
    name: 'get_component_details',
    description:
      'Get detailed information about a component: its import lines and tier, props interface, dependent types (enums, type aliases, etc.), metadata (summary, keywords, tags, category), related components, then its story count and the stories get_component_examples shows by default (full: true lists every story).',
    inputSchema: {
      type: 'object',
      properties: {
        componentName: str('Name of the component'),
        includeRelated: { type: 'boolean', default: true, description: 'Whether to include related components (default: true)' },
        full: { type: 'boolean', default: false, description: 'List every story instead of the ones shown by default (default: false)' },
      },
      required: ['componentName'],
    },
    run: (data, input) => getComponentDetails(data, input) ?? { error: `Component "${input.componentName}" not found` },
  },
  {
    name: 'get_component_examples',
    description:
      'Get code examples for a component, from its Storybook stories. By default: stand-alone examples (imports from the package and react only, compiled against the installed declarations) of the 3 stories that show the most props in the least code (no deprecated or legacy ones), and the names of the others; when no story compiles stand-alone, a minimal example from the required props. storyName (alias story) picks a story by name or id, or every story whose name contains it (its stand-alone example, else its story source with standalone: false); limit caps the count; full: true returns complete story sources (every story unless storyName or limit narrows them).',
    inputSchema: {
      type: 'object',
      properties: {
        componentName: str('Name of the component'),
        storyName: str('Optional: a story name or id, or part of a name (case-insensitive); without it the default stories are returned'),
        story: str('Alias of storyName'),
        limit: { type: 'number', description: 'Optional: at most this many stories (default 3; with full or storyName, no limit)' },
        full: { type: 'boolean', default: false, description: 'Complete story sources, every story unless storyName or limit narrows them (default: false)' },
      },
      required: ['componentName'],
    },
    run: (data, input) => getComponentExamples(data, input) ?? { error: `Component "${input.componentName}" not found` },
  },
  {
    name: 'search_hooks',
    description: 'Search for hooks by name',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    run: (data, input) => ({ results: searchHooks(data, input) }),
  },
  {
    name: 'get_hook_details',
    description: 'Get details for a hook (signature, dependent types)',
    inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    run: (data, input) => getHookDetails(data, input) ?? { error: `Hook "${input.name}" not found` },
  },
  {
    name: 'search_helpers',
    description: 'Search for helpers by name',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    run: (data, input) => ({ results: searchHelpers(data, input) }),
  },
  {
    name: 'get_helper_details',
    description: 'Get details for a helper (signature, dependent types)',
    inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    run: (data, input) => getHelperDetails(data, input) ?? { error: `Helper "${input.name}" not found` },
  },
];

/** Checks arguments against a tool's schema and fills defaults; returns { input } or { error }. */
export const validateArgs = (tool, args) => {
  const input = { ...(args && typeof args === 'object' ? args : {}) };
  const { properties, required = [] } = tool.inputSchema;
  for (const key of required) if (input[key] === undefined) return { error: `${tool.name}: "${key}" is required` };
  for (const [key, value] of Object.entries(input)) {
    const schema = properties[key];
    if (!schema) continue;
    const ok =
      schema.type === 'array'
        ? Array.isArray(value) && value.every((v) => typeof v === 'string')
        : schema.type === 'number'
          ? typeof value === 'number' && Number.isFinite(value)
          : typeof value === schema.type;
    if (!ok || (schema.enum && !schema.enum.includes(value))) return { error: `${tool.name}: "${key}" must be ${schema.enum ? `one of ${schema.enum.join(', ')}` : `a ${schema.type}`}` };
  }
  for (const [key, schema] of Object.entries(properties)) if (input[key] === undefined && schema.default !== undefined) input[key] = schema.default;
  return { input };
};

/** Runs one tool by name; returns the MCP `tools/call` result. Throws { code, message } for invalid params. */
export const callTool = (data, name, args) => {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw { code: -32602, message: `Unknown tool: ${name}` };
  const { input, error } = validateArgs(tool, args);
  if (error) throw { code: -32602, message: error };
  // Compact JSON: an agent pays for every character of the answer.
  return { content: [{ type: 'text', text: JSON.stringify(tool.run(data, input)) }] };
};

// ---- JSON-RPC over stdio ------------------------------------------------------------------------------------------------

const INVALID = (message = 'Invalid request') => ({ jsonrpc: '2.0', id: null, error: { code: -32600, message } });
const validId = (id) => typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));

/**
 * Answers one JSON-RPC 2.0 message; returns the response object, or null for a notification (a valid message without
 * an `id` member). Anything that is not a valid request object gets -32600 with `id: null` (JSON-RPC 2.0 §5: the id of
 * an invalid request is not trusted, even when it looks valid); ids are strings or numbers. An unknown method with an id gets -32601, a `notifications/*` one included.
 */
export const handleMessage = (data, msg) => {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return INVALID();
  const hasId = Object.hasOwn(msg, 'id');
  if (hasId && !validId(msg.id)) return INVALID('Invalid request: id must be a string or a number');
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return INVALID();
  if (msg.params !== undefined && (msg.params === null || typeof msg.params !== 'object')) return INVALID('Invalid request: params must be an object or an array');
  const id = hasId ? msg.id : null;
  if (!hasId) return null; // a notification: never answered, known or not
  const reply = (result) => ({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  switch (msg.method) {
    case 'initialize': {
      // MCP: `params` is an object whose protocolVersion is a string; a version this server does not speak is
      // answered with one it does, anything else is not a negotiation.
      const params = msg.params;
      const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
      if (!isObject(params) || typeof params.protocolVersion !== 'string') return fail(-32602, 'Invalid params: initialize needs params.protocolVersion (a string)');
      for (const key of ['capabilities', 'clientInfo']) if (params[key] !== undefined && !isObject(params[key])) return fail(-32602, `Invalid params: initialize params.${key} must be an object`);
      const asked = params.protocolVersion;
      return reply({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'vanguard-mcp', version: data.version ?? '0.0.0' },
        instructions: `Vanguard ${data.version ?? ''} components, hooks and helpers (${data.components.length}/${data.hooks.length}/${data.helpers.length}), generated from the installed package.`,
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    case 'tools/call':
      try {
        return reply(callTool(data, msg.params?.name, msg.params?.arguments));
      } catch (e) {
        return fail(e.code ?? -32603, e.message ?? String(e));
      }
    case 'resources/list':
      return reply({ resources: [] });
    case 'prompts/list':
      return reply({ prompts: [] });
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
};

export const serve = ({ dataFile = DEFAULT_DATA, input = process.stdin, output = process.stdout, log = (m) => process.stderr.write(`${m}\n`) } = {}) => {
  const data = loadData(dataFile);
  log(`vanguard-mcp ${data.version}: ${data.components.length} components, ${data.hooks.length} hooks, ${data.helpers.length} helpers`);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
      return;
    }
    // An empty batch is one invalid request; a batch answers each member that is not a notification.
    if (Array.isArray(msg) && msg.length === 0) {
      output.write(`${JSON.stringify(INVALID())}\n`);
      return;
    }
    const batch = Array.isArray(msg) ? msg : [msg];
    const replies = batch.map((m) => handleMessage(data, m)).filter(Boolean);
    if (replies.length) output.write(`${JSON.stringify(Array.isArray(msg) ? replies : replies[0])}\n`);
  });
  return new Promise((resolve) => rl.on('close', resolve));
};

export const main = async (argv = []) => {
  const i = argv.indexOf('--data');
  const dataFile = i >= 0 && argv[i + 1] ? path.resolve(argv[i + 1]) : DEFAULT_DATA;
  try {
    await serve({ dataFile });
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    process.exitCode = 1;
  }
};

// Run directly (`node …/vanguard-mcp.mjs`): real paths on both sides, since a package manager may link the package
// (compared as given, a linked path would start nothing and exit 0).
const runDirectly = () => {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (runDirectly()) main(process.argv.slice(2));
