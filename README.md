# Vanguard Component Library

A comprehensive React component library optimized for performance and flexibility.

## Using the package

Install it with its peer dependencies, at the versions `peerDependencies` in this `package.json` names (`imask` and
`react-imask` are pinned to one version; the skill prints the exact command for each release):

```bash
pnpm add @rankingcoach/vanguard imask@<version> react react-dom react-imask@<version>
```

pnpm 12 stops that install with `ERR_PNPM_IGNORED_BUILDS` for this package's `postinstall` script and for
`core-js-pure` (pulled in by `imask`). Decide both in `pnpm-workspace.yaml` under `allowBuilds`; the skill below shows
the lines and why denying them loses nothing without a `.vanguardrc`.

How to install it, which stylesheet to load, the provider and look, theming, Next.js notes, import lines and how to
choose a component: `skills/vanguard/SKILL.md` and `docs/llms.txt` in the installed package. Both are generated from
the code of the version they ship with (`scripts/generate-agent-docs.mjs`), as are the component pages
(`docs/components/<Name>.md`) and the MCP server data (`npx vanguard mcp`). `npx vanguard link-skills` copies the skill
into a repository's `.claude/skills/`.

## 🛠️ CLI Commands

### Configuration Management
```bash
# Show current status and configuration
npx vanguard status

# List all available components and assets
npx vanguard list

# Configure build options (treeshaking, minify, sourcemap)
npx vanguard build

# Force rebuild the library (same as postinstall build)
npx vanguard rebuild
```

## 🎯 Asset Categories

Available asset types in the library:

| Category | Description | Typical Size |
|----------|-------------|--------------|
| `icons` | UI icons and symbols | ~800KB |
| `logos` | Company and brand logos | ~400KB |
| `flags` | Country and region flags | ~200KB |
| `photos` | Stock photos and images | ~1.2MB |
| `gifs` | Animated GIF files | ~600KB |
| `avatarIcons` | Avatar and profile icons | ~300KB |
| `decorations` | Decorative elements | ~150KB |
| `placeholders` | Placeholder images | ~100KB |

## ⚙️ Build Options

Configure build optimization settings:

- **`treeshaking`**: Remove unused code (recommended: `true`)
- **`minify`**: Compress output files (recommended: `true` for production)
- **`sourcemap`**: Generate source maps for debugging (recommended: `true` for development)

### Custom Build Scripts

Add to your `package.json`:
```json
{
  "scripts": {
    "vanguard:build": "npm run build-lib",
    "vanguard:status": "npx vanguard status",
    "vanguard:rebuild": "npx vanguard rebuild"
  }
}
```

## 📊 Performance Information

| Configuration | Components | Assets | Bundle Size | Load Time | Use Case |
|---------------|------------|--------|-------------|-----------|-----------|
| Full Mode | All (~50) | All | ~2.5MB | ~800ms | All use cases |

## 🚨 Troubleshooting

### Common Issues

**Build fails during installation**:
```bash
# Check dependencies
npm ls vite typescript

# Force rebuild using CLI
npx vanguard rebuild

# Manual build
npm run build-lib

# Check configuration
npx vanguard status
```

**Assets not loading**:
```bash
# Check configuration
npx vanguard status

# Force rebuild using CLI
npx vanguard rebuild

# Rebuild library
npm run build-lib
```

**Build options not applied**:
```bash
# Check build configuration
npx vanguard status

# Reconfigure build options
npx vanguard build

# Verify in build output
npm run build-lib
```

### Debug Mode

Enable verbose logging:
```bash
DEBUG=vanguard:* npm run build-lib
```

## 📋 Important Notes

### Automatic Build Process
The package ships prebuilt (`dist/`, `dist-wordpress/`). Its `postinstall` only runs `scripts/clean-assets-based-on-vanguardrc.js`: it removes asset categories excluded by the consumer's `.vanguardrc` and, in `"mode": "wordpress"`, replaces `dist` with `dist-wordpress`. It does not build.

### Backward Compatibility
- All existing code continues to work without changes
- Original `useDynamicImport` hook remains fully functional
- `useSelectiveDynamicImport` provides enhanced functionality with backward compatibility

## 🤝 Contributing

When adding new components or assets:
1. Ensure proper export in `src/index.ts`
2. Test functionality thoroughly
3. Update documentation as needed

Linting, formatting and import sorting run through **Biome** (`biome.json`) — see
[BIOME-EDITOR-SETUP.md](BIOME-EDITOR-SETUP.md) for editor setup and the CLI.

## 🆘 Support

- **Issues**: Report problems with installation or configuration
- **Examples**: Check `src/examples/` for usage patterns
- **CLI Help**: Run `npx vanguard` for command help
- **Status Check**: Run `npx vanguard status` for current configuration

## Testing individual components
vitest run --project storybook src/core/Component/_Component.stories.tsx

## Storybook host themes (rc-webapp)
The **Host theme** toolbar offers rc-webapp's co-brand themes from `.storybook/rc-themes/` (list: `rc-themes.json`; the stock Storybook theme stays the default). Refresh them from an rc-webapp checkout with `node scripts/refresh-rc-themes.mjs <rc-webapp>/html/theming` (needs Dart Sass ≥ 1.79: rc-webapp's own `node_modules/sass`, or `RC_THEMES_SASS=<sass package dir>`).
