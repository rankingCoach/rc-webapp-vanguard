import type { StorybookConfig } from "@storybook/react-vite";
import type { UserConfig } from "vite";
// import type { AddonOptionsVite } from "@storybook/addon-coverage";
// @ts-ignore
import path from "path";
import { fileURLToPath } from "node:url";
//import Inspect from "vite-plugin-inspect";

//Do not delete this mocks Router
// import * as Mock from "../src/__mocks__/function_mocks/@tanstack/RouterMock";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_BASE = path.resolve(__dirname, "../src");
// import { visualizer } from "rollup-plugin-visualizer";

import { indexableCommonStoryFiles } from "./common-stories.ts";
import { createMockAliases } from "./create-mock-alias.ts";
// import visualizer from "rollup-plugin-visualizer";
import { createMissingAssetsPlugin } from "./vite-plugin-missing-assets.ts";
import { tsgoChecker } from "./vite-plugin-tsgo-checker.ts";

// const coverageConfig: AddonOptionsVite = {
// istanbul: {
// include: ['**/stories/**'],
// exclude: ['**/exampleDirectory/**'],
// },
// };
const v8Coverage = process.env.VANGUARD_V8_COVERAGE === "1";
// Instrumentation is opt-in, including normal production/static builds.
const istanbulCoverage = process.env.VANGUARD_ISTANBUL_COVERAGE === "1" && !v8Coverage;

const ignoredFolders = ["__model_mocks__", "@stores"];

const mockAliases = createMockAliases(SRC_BASE, ignoredFolders);

const config: StorybookConfig = {
  stories: [
    "../src/core/**/_*.stories.@(js|jsx|mjs|ts|tsx)",
    // Hook stories (use-stepper); outside every glob since d1d7be0a, so vitest never collected them.
    "../src/custom-hooks/**/_*.stories.@(js|jsx|mjs|ts|tsx)",
    // Self-tests of browser-only test utils (contrast helper, host-theme runner).
    "../src/test-utils/**/_*.stories.@(js|jsx|mjs|ts|tsx)",
    // Every common story except the ones the CSF indexer rejects (see ./common-stories.ts); ported stories appear
    // without a config edit. Replaces the explicit list of 26527b31/022083c3.
    ...indexableCommonStoryFiles(path.resolve(__dirname, "..")).map((file) => `../${file}`),
  ],

  addons: [
    ...(istanbulCoverage ? ["@storybook/addon-coverage"] : []),
    "@storybook/addon-docs",
    "@storybook/addon-vitest"
  ],

  async viteFinal(config, { configType }) {
    // Merge custom configuration into the default config
    const { mergeConfig, loadConfigFromFile } = await import("vite");
    // Let Vite bundle the shared config, which also supports CommonJS build scripts.
    const loadedConfig = await loadConfigFromFile(
      { command: configType === "PRODUCTION" ? "build" : "serve", mode: configType === "PRODUCTION" ? "production" : "development" },
      path.resolve(__dirname, "../vite.config.lib.ts"),
    );
    if (!loadedConfig) throw new Error("Could not load the shared Vite configuration");
    const istanbul = istanbulCoverage ? (await import("vite-plugin-istanbul")).default : undefined;

    // Share only resolution, styling and transforms. Library output/declaration
    // settings and build-only plugins must not enter Storybook's application build.
    const shared = loadedConfig.config;
    const sharedPluginNames = new Set([
      "vite-tsconfig-paths",
      "ignore-dynamic-import-warning",
      ...(!v8Coverage ? ["vite:vue-jsx"] : []),
    ]);
    const storybookBaseConfig: UserConfig = {
      // Logging policy is safe to reuse; no library mode/output options are copied.
      ...(shared.build?.rollupOptions?.onwarn ? { build: { rollupOptions: { onwarn: shared.build.rollupOptions.onwarn } } } : {}),
      resolve: shared.resolve,
      css: shared.css,
      esbuild: shared.esbuild,
      optimizeDeps: shared.optimizeDeps,
      plugins: (shared.plugins ?? []).flat().filter(
        plugin => plugin && typeof plugin === "object" && "name" in plugin
          && typeof plugin.name === "string" && sharedPluginNames.has(plugin.name),
      ),
    };
    // theming.css references webapp-hosted fonts; bundle the local copies instead.
    // Must come before the generic "/vanguard" alias, which points into the webapp checkout.
    storybookBaseConfig.resolve = {
      ...storybookBaseConfig.resolve,
      alias: {
        "/vanguard/assets/fonts": path.resolve(__dirname, "../public/vanguard/assets/fonts"),
        ...storybookBaseConfig.resolve?.alias,
      },
    };

    const WithBaseConfig = mergeConfig(config, storybookBaseConfig);
    return mergeConfig(WithBaseConfig, {
      resolve: {
        alias: {
          ...mockAliases,
        },
      },
      define: {
        global: "globalThis",
        "process.env": {},
      },
      plugins: [
        // visualizer({
        //   open: true, // Automatically open the visualization in your browser
        //   filename: "bundle-analysis.html", // Output file name
        //   template: "treemap", // Visualization type ('treemap', 'sunburst', etc.)
        // }),
        ...(istanbul ? [istanbul({
          include: ["**/stories/**"],
          exclude: ["node_modules", "test/"],
          extension: [".ts", ".tsx"],
          requireEnv: false,
        })] : []),
        createMissingAssetsPlugin(),
        // Add TypeScript 7 (tsgo) type checking
        tsgoChecker({
          tsconfigPath: "../tsconfig.lib.json",
          root: path.resolve(__dirname, ".."),
          overlay: true,
        }),
      ],
      server: {
        fs: {
          allow: [".."],
        },
      },
      commonjsOptions: {
        transformMixedEsModules: true,
        strictRequires: true,
      },
    } as UserConfig);
  },

  framework: {
    name: "@storybook/react-vite",
    options: {},
  },

  staticDirs: [path.resolve(`${SRC_BASE}/custom-hooks/use-dynamic-import`)],
  docs: {},

  typescript: {
    check: true, // Enable TypeScript checking
    // reactDocgen: "react-docgen",
    reactDocgen: "react-docgen", // Use react-docgen
    skipCompiler: false, // Enable TypeScript compiler
    reactDocgenTypescriptOptions: {
      // exclude: ["*EngagementPlannerCalendar.tsx"],
      compilerOptions: {
        maxNodeModuleJsDepth: 1,
      },
      // Use tsgo for type checking
      tsconfigPath: path.resolve(__dirname, "../tsconfig.lib.json"),
    },
  },
};

export default config;
