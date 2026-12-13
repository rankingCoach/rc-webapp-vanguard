import { browserVendorGuards } from './config/browser-vendor-guards';
import { declaredModuleSideEffects } from './config/module-side-effects';
import { moduleGraph } from './config/module-graph';
import { muiCompatLast } from './config/mui-compat-last';
import { withBundledUseClientFilter } from './config/rollup-onwarn';
import { thirdPartyNotices } from './config/third-party-notices';
// @ts-expect-error plain ESM script, no declarations
import { commonEntries } from './scripts/common-subpaths.mjs';
import { defineConfig, build, Connect, Plugin, UserConfig, mergeConfig } from "vite";
import fs from "fs";
import react from "@vitejs/plugin-react";
import viteTsconfigPaths from "vite-tsconfig-paths";
import { esbuildCommonjs } from "@originjs/vite-plugin-commonjs";
// import { customConfigPlugin, onVIteBuildEnd } from "./scripts/rsync-config";
import { resolve } from "path";
import checker from "vite-plugin-checker";
import { tsgoChecker } from "./.storybook/vite-plugin-tsgo-checker";
// @ts-ignore
import path from "path";
//import cssInjectedByJsPlugin from "vite-plugin-css-injected-by-js";
import dts from "vite-plugin-dts";
import Aliases from "ts-alias";
// @ts-ignore
import vitePluginAssetAnalyzer from "./scripts/vite-plugin-asset-analyzer.js";
// @ts-ignore
const VanguardConfig = require("./scripts/vanguard-config.js");

const aliases = new Aliases();
const formattedAliases = {};
for (const key in aliases.typescript) {
  const formattedKey = key.replace("/*", "");
  formattedAliases[formattedKey] = path.resolve(__dirname, aliases.typescript[key][0]);
}

// Load Vanguard configuration to determine build options
const vanguardConfig = new VanguardConfig();
const userConfig = vanguardConfig.loadConfig();
const ROOT_CSS_ONLY = process.env.VANGUARD_ROOT_CSS_ONLY === '1';
const buildOptions = userConfig.buildOptions || {};

// TODO!!!: Uncomment TanStackRouter when working on React Single-app
// import { TanStackRouterVite } from "@tanstack/router-vite-plugin";

export const BaseViteConfig: UserConfig = {
  // depending on your application, base can also be "/"
  base: "",

  // test: {
  //   globals: true,
  //   include: ["**/_*.spec.?(m)[jt]s?(x)"], // Only include stories files
  // },
  plugins: [
    // cssInjectedByJsPlugin({topExecutionPriority: false}),
    // onVIteBuildEnd(),
    vitePluginAssetAnalyzer(),
    // D15: MUI-ported CSS appended last to vanguard.css (default and WordPress builds).
    muiCompatLast(),
    // Licence notices of every bundled npm package (the minifier drops legal comments).
    thirdPartyNotices(),
    // Chunk graph with source module ids for the eager-@mui gate (plan §36.2 B.3).
    moduleGraph(),
    // react(),
    viteTsconfigPaths(),
    // customConfigPlugin(),
    // Use TypeScript 7 (tsgo) for type checking instead of vite-plugin-checker
    tsgoChecker({
      tsconfigPath: "./tsconfig.lib.json",
      root: __dirname,
      overlay: true,
    }),
    dts({
      entryRoot: "src", // Where your types are located
      outDir: "dist/types", // Where to output .d.ts files
      insertTypesEntry: true, // Creates a `types` entry in package.json
      // tsconfig.dts.json widens tsconfig.lib.json to every module the public declarations import.
      tsconfigPath: resolve(__dirname, "./tsconfig.dts.json"),
      // The WordPress entry has its own declaration build (vite.config.wordpress.ts).
      exclude: ["src/index-wordpress.ts", "**/*.spec.ts", "**/*.spec.tsx", "**/*.stories.tsx", "**/*.story.tsx",
        "**/_spec-*.*",
        "**/*.mui-reference.ts", "**/*.mui-reference.tsx", "**/*.reference.ts", "**/*.reference.tsx", "**/stories/**",
        "src/custom-hooks/use-dynamic-import/assets/**"],
      // Note: vite-plugin-dts needs the TS JS compiler API, which TS 7 dropped -- it gets its own TS 5 copy via .pnpmfile.cjs
      // This is acceptable as .d.ts generation is separate from type checking
      compilerOptions: {
        declarationMap: false, // Disable .dts.map files
      },
    }),

    {
      name: "filter-dev-warnings",
      apply: "serve",
      configureServer(server) {
        const originalWarn = server.config.logger.warn;
        server.config.logger.warn = (warning, ...args) => {
          // Check if the warning is the one you want to ignore
          if (warning.includes("/src/custom-hooks/use-dynamic-import/use-dynamic-import")) {
            return;
          }
          // Otherwise, use the default warning behavior
          originalWarn.call(server.config.logger, warning, ...args);
        };
      },
    },
    {
      name: "ignore-dynamic-import-warning",
      enforce: "pre",
      load(id) {
        if (id.includes("/use-dynamic-import.webpack")) {
          return "export const useDynamicImportWebpack = () => ''"; // Return an empty module
        }
      },
    },
  ],
  css: {
    preprocessorOptions: {
      scss: {
        //additionalData: `@use "@/styles/general.module.scss";`, // Auto-import styles if needed globally
      },
    },
    modules: {
      localsConvention: "camelCase",
      generateScopedName: "[local]_[hash:base64:2]",
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      target: "es2020",
      plugins: [esbuildCommonjs(["redux-persist-expire"])],
    },
  },
  esbuild: {
    // applies to transforms and the esbuild minifier
    drop: ["console", "debugger"],
    pure: ["console.log"],
    legalComments: "none",
    keepNames: false,
  },
  build: {
    minify: buildOptions.minify !== false ? "esbuild" : false,
    sourcemap: false, // Disable sourcemap generation to prevent .js.map/.mjs.map files
    lib: {
      entry: "src/index.ts", // Path to your main export file
      name: "vanguard", // Your library name
      formats: ["es"],
      // fileName: () => 'index.js', // Use index.js for consistency
    },
    // watch: {},
    commonjsOptions: {
      transformMixedEsModules: false,
    },
    rollupOptions: {
      // input: getViteEntryFiles,
      // Byte-deterministic builds: one side-effects flag per module, whichever import resolves it first.
      treeshake: { moduleSideEffects: declaredModuleSideEffects(__dirname) },

      onwarn: withBundledUseClientFilter((warning, warn) => {
        // Check if the warning is the one you want to ignore and silence it
        if (warning.message.includes("use-dynamic-import")) {
          // You could include more specific conditions to target the exact warning
          return;
        }
        // Otherwise pass all other warnings to the default handler
        warn(warning);
      }),
      external: ["react", "react-dom", "react-redux", "@reduxjs/toolkit", "react-is", "react/jsx-runtime", "imask", "react-imask"],

      output: {
        // inlineDynamicImports: false,
        //
        entryFileNames: (chunkInfo) => {
          const name = chunkInfo.name;
          if (name && name.includes('/')) {
            const parts = name.split('/');
            const componentName = parts[parts.length - 1] === 'index' ? parts[parts.length - 2] : parts[parts.length - 1];
            if (chunkInfo.facadeModuleId) intendedName.set(chunkInfo.facadeModuleId, 'index-' + componentName + '.js');
            return 'index-' + componentName + '.js';
          }
          return '[name].js';
        },
        // assetFileNames: (info) => {
        //   if (info.name?.split(".")[1] === "css") {
        //     return "[name].[ext]";
        //   }
        //   return "assets/[name]-[hash][extname]";
        // },
        // Disable manual chunks to keep everything in main bundle for simple imports
        // This allows tree shaking to work with the main "vanguard" import
        manualChunks: undefined,
        preserveModules: true,
        preserveModulesRoot: "src",
        globals: {
          react: "React",
          "react-dom": "ReactDOM",
          "react-redux": "ReactRedux",
          "react-is": "ReactIs",
        },
        // dir: "dist",
        format: "es",
        compact: true,
      },
      onLog(level, log, handler) {
        // @ts-ignore
        if (log.cause && log.cause.message === `Can't resolve original location of error.`) {
          return;
        }
        handler(level, log);
      },
    },
  },
  publicDir: "src/custom-hooks/use-dynamic-import/assets",

  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
    "window.BUILD_SYSTEM": JSON.stringify("vite"),
  },

  resolve: {
    alias: {
      "/jump": resolve("../jump"),
      "/vanguard": resolve("../vanguard"),
      "@": path.resolve(__dirname, "./src"),
      "@config": path.resolve(__dirname, "./src/config"),
      src: path.resolve(__dirname, "./src"),
      "@styles": path.resolve(__dirname, "./src/styles"),
      ...formattedAliases,
    },
  },
  server: {
    // this ensures that the browser opens upon server start
    open: true,
    fs: {
      allow: [".."],
    },
    // this sets a default port to 3000
    port: 3000,
  },
};

/**
 * Lexical ships CJS wrappers that pick `X.dev.js` or `X.prod.js` from `process.env.NODE_ENV` at runtime, so
 * Rollup emitted both variants. Resolve the wrapper straight to its production sibling instead.
 */
export const lexicalProductionVariant = (): Plugin => ({
  name: "lexical-production-variant",
  enforce: "pre",
  async resolveId(source, importer, options) {
    if (!/^(lexical|@lexical\/)/.test(source)) return null;
    const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!resolved || resolved.external) return resolved;
    const production = resolved.id.replace(/\.js$/, ".prod.js");
    return production !== resolved.id && fs.existsSync(production) ? { ...resolved, id: production } : resolved;
  },
});

/** Library-only policy; the WordPress build (vite.config.wordpress.ts) reuses BaseViteConfig, not this. */
export const LibraryOnlyConfig: UserConfig = {
  // The asset folder is consumed through the import.meta.glob URL modules (use-dynamic-import); copying it as a
  // public dir shipped every image a second time as an unused raw file.
  publicDir: false,
  plugins: [browserVendorGuards(__dirname), lexicalProductionVariant(), deterministicChunkNumbering(), entryFileManifest()],
  build: {
    // 5.0 `./common/<Name>` subpaths: every src/common entry module is a lib entry too (most are not in the root
    // graph); scripts/build-subpaths.mjs writes the dist/subpaths/common forwarders from dist/.entry-files.json.
    // VANGUARD_ROOT_CSS_ONLY: the root entry alone into dist-root-css, whose vanguard.css is the byte-stable root part
    // of the shipped stylesheet (scripts/order-css.mjs appends the common CSS after it; watchdog, D7).
    lib: { entry: ROOT_CSS_ONLY ? { index: 'src/index.ts' } : { index: 'src/index.ts', ...commonEntries(__dirname) } },
    ...(ROOT_CSS_ONLY ? { outDir: 'dist-root-css' } : {}),
    rollupOptions: {
      // React subpaths (react-dom/server, react-dom/client, react/jsx-dev-runtime) come from the consumer's React.
      external: [/^react\//, /^react-dom\//],
    },
  },
};


// Deterministic numbering for chunks that share an entry name (preserveModules + `index-<basename>.js`): Rollup
// suffixes duplicates (Name2, Name3, ...) in processing order, which differs between builds. Re-number each such
// group by sorted module id after rendering and rewrite the relative import specifiers; every other name is untouched.
const intendedName = new Map<string, string>();
function deterministicChunkNumbering() {
  return {
    name: 'vanguard-deterministic-chunk-numbering',
    enforce: 'post' as const,
    generateBundle(_options: unknown, bundle: Record<string, { type: string; fileName: string; facadeModuleId?: string | null; code?: string }>) {
      const groups = new Map<string, { fileName: string; id: string }[]>();
      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk' || !item.facadeModuleId) continue;
        const base = intendedName.get(item.facadeModuleId);
        if (!base) continue;
        // Rollup de-duplicates names case-insensitively (index-Transition.js / index-transition2.js share a group).
        const key = base.toLowerCase();
        groups.set(key, [...(groups.get(key) ?? []), { fileName: item.fileName, id: item.facadeModuleId }]);
      }
      const rename = new Map<string, string>();
      for (const members of groups.values()) {
        if (members.length < 2) continue;
        // First-party modules first (they keep the unsuffixed name, as they mostly do today), then by id.
        const rank = (id: string) => (id.includes('/node_modules/') || id.startsWith('\0') ? 1 : 0);
        const wanted = [...members].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const targets = wanted.map((m, index) => {
          const base = intendedName.get(m.id)!;
          return index === 0 ? base : `${base.slice(0, -'.js'.length)}${index + 1}.js`;
        });
        const current = new Set(members.map((m) => m.fileName.toLowerCase()));
        if (targets.some((t) => !current.has(t.toLowerCase())) || new Set(targets.map((t) => t.toLowerCase())).size !== targets.length) {
          throw new Error(`deterministic numbering: ${targets.join(', ')} vs ${[...current].join(', ')}`);
        }
        wanted.forEach((m, index) => {
          if (m.fileName !== targets[index]) rename.set(m.fileName, targets[index]);
        });
      }
      if (rename.size === 0) return;
      const moved = Object.entries(bundle).filter(([fileName]) => rename.has(fileName));
      for (const [fileName] of moved) delete bundle[fileName];
      for (const [fileName, item] of moved) {
        item.fileName = rename.get(fileName)!;
        bundle[item.fileName] = item;
      }
      const specifier = /\.\/(index-[^"'`]+?\.js)(?=["'`])/g;
      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && item.code) {
          item.code = item.code.replace(specifier, (match, file: string) => (rename.has(file) ? `./${rename.get(file)}` : match));
        }
      }
    },
  };
}

// Entry module (path under src/) → emitted file, after every rename: what the subpath forwarders import.
function entryFileManifest() {
  return {
    name: 'vanguard-entry-file-manifest',
    writeBundle(options: { dir?: string }, bundle: Record<string, { type: string; fileName: string; isEntry?: boolean; facadeModuleId?: string | null }>) {
      const src = path.join(__dirname, 'src') + path.sep;
      const entries = Object.values(bundle)
        .filter((item) => item.type === 'chunk' && item.isEntry && item.facadeModuleId?.startsWith(src))
        .map((item) => [item.facadeModuleId!.slice(src.length).split(path.sep).join('/'), item.fileName])
        .sort(([a], [b]) => a.localeCompare(b, 'en'));
      fs.writeFileSync(path.join(options.dir ?? 'dist', '.entry-files.json'), `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`);
    },
  };
}

const libraryConfig = mergeConfig(BaseViteConfig, LibraryOnlyConfig);
// The root-CSS pass needs only the stylesheet: no declarations, no type check, no entry manifest.
const SKIPPED_IN_ROOT_CSS_PASS = new Set(['vite:dts', 'vanguard-entry-file-manifest']);
if (ROOT_CSS_ONLY) {
  libraryConfig.plugins = (libraryConfig.plugins ?? [])
    .flat(Number.POSITIVE_INFINITY)
    .filter((plugin: { name?: string } | null | false) => !(plugin && plugin.name && SKIPPED_IN_ROOT_CSS_PASS.has(plugin.name)));
}

export default defineConfig(libraryConfig);
