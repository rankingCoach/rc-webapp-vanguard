# Vanguard MCP (moved into the package)

The Vanguard MCP server now ships inside `@rankingcoach/vanguard` and starts with `vanguard mcp`
(`scripts/vanguard-mcp.mjs`, no dependency). Its data, `docs/mcp/vanguard-mcp.json`, is written by
`scripts/generate-agent-docs.mjs` at the end of every library build, so the server answers for the installed version.
Tools, names and result shapes are the ones this folder's TypeScript server had: `search_components`,
`get_component_details`, `get_component_examples`, `get_related_components`, `search_hooks`, `get_hook_details`,
`search_helpers`, `get_helper_details`; details also carry `tier` and `import`.

Start it:

- in a host that installed the package: `node node_modules/@rankingcoach/vanguard/scripts/vanguard-cli.js mcp`
  (MCP config: `{ "command": "node", "args": ["node_modules/@rankingcoach/vanguard/scripts/vanguard-cli.js", "mcp"] }`);
- from this checkout: `npm start --prefix vanguard-mcp` (runs `node ../scripts/vanguard-cli.js mcp`; needs
  `docs/mcp/` from `pnpm run build-lib` or `node scripts/generate-agent-docs.mjs`).

`src/`, `scripts/` and `start:legacy-ts` here are the earlier TypeScript server and its generator, kept until the
callers have moved; they are not shipped and not maintained.
