import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { normalizePath, type Plugin } from 'vite';

// Recheck the distribution files on upgrade from lottie-web 5.9.6, apexcharts 3.35.3, or react-apexcharts 1.4.0.
const vendors = [
  {
    name: 'lottie-web',
    version: '5.9.6',
    file: 'build/player/lottie_light.js',
    edits: [
      [
        '(typeof navigator !== "undefined") && (function (global, factory) {',
        '(typeof document !== "undefined" && typeof navigator !== "undefined") && (function (global, factory) {',
      ],
    ],
  },
  {
    name: 'apexcharts',
    version: '3.35.3',
    file: 'dist/apexcharts.common.js',
    edits: [
      // The factory writes window.TreemapSquared during module evaluation. React ApexCharts only constructs a chart
      // after mounting, so the CommonJS module's empty exports are sufficient on the server.
      [
        'window.TreemapSquared={},window.TreemapSquared.generate=function(){',
        'window.TreemapSquared={},window.TreemapSquared.generate=function(){',
      ],
      ['"use strict";function t(t,e){', '"use strict";if(typeof window==="undefined")return;function t(t,e){'],
    ],
  },
  {
    name: 'react-apexcharts',
    version: '1.4.0',
    file: 'dist/react-apexcharts.min.js',
    edits: [
      ['window.ApexCharts=_apexcharts2.default;', 'if(typeof window!=="undefined")window.ApexCharts=_apexcharts2.default;'],
    ],
  },
] as const;

type Vendor = (typeof vendors)[number];

const guard = (code: string, vendor: Vendor) => {
  for (const [before, after] of vendor.edits) {
    const first = code.indexOf(before);
    if (first === -1 || first !== code.lastIndexOf(before)) {
      throw new Error(
        `[browser-vendor-guards] Expected exactly one ${vendor.name}@${vendor.version} initialization in ${vendor.file}: ${before}`,
      );
    }
    code = code.replace(before, after);
  }
  return code;
};

/** Preserve the browser initialization while letting the built root load without browser globals. */
export const browserVendorGuards = (root: string, bundle: 'library' | 'wordpress' = 'library'): Plugin => {
  const require = createRequire(resolve(root, 'package.json'));
  const vendorById = new Map<string, Vendor>();
  const applied = new Map<Vendor, number>();
  const vendorForId = (id: string) => vendorById.get(normalizePath(id.split(/[?#]/, 1)[0]));

  return {
    name: 'browser-vendor-guards',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      vendorById.clear();
      applied.clear();
      for (const vendor of vendors) {
        const manifest = require.resolve(`${vendor.name}/package.json`);
        const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
        if (version !== vendor.version) {
          throw new Error(
            `[browser-vendor-guards] Expected ${vendor.name}@${vendor.version}, found ${version}. Review its browser initialization before updating the guard.`,
          );
        }
        const id = normalizePath(resolve(dirname(manifest), vendor.file));
        // Check the pinned files even if a particular bundle does not reach every vendor.
        guard(readFileSync(id, 'utf8'), vendor);
        vendorById.set(id, vendor);
      }
    },
    shouldTransformCachedModule({ id }) {
      // Reapply only the pinned vendor guards so each build counts its own patches.
      return vendorForId(id) ? true : null;
    },
    transform(code, id) {
      const vendor = vendorForId(id);
      if (!vendor) return null;
      const patched = guard(code, vendor);
      applied.set(vendor, (applied.get(vendor) ?? 0) + 1);
      return { code: patched, map: null };
    },
    buildEnd(error) {
      if (error) return;
      for (const vendor of vendors) {
        const count = applied.get(vendor) ?? 0;
        // The WordPress entry reaches Lottie and has no ApexCharts consumers.
        const expected = bundle === 'library' || vendor.name === 'lottie-web';
        if (count > 1 || (expected && count !== 1)) {
          throw new Error(`[browser-vendor-guards] ${vendor.name}@${vendor.version}: expected 1 patch, applied ${count}`);
        }
      }
    },
  };
};
