import { render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { QrCodeSvg } from './QrCodeSvg';
import { buildQrCodeModuleRows } from './qr-code-module-rows';
import { APP_STORE_QR_CODE_MODULE_ROWS, APP_STORE_URL as MOBILE_APP_APP_STORE_URL } from './qr-code-spec-fixture';

/** The module rows a rendered path draws, read back from its `M x y h1v1h-1z` squares. */
const readModuleRowsFromPath = (modulesPath: string, moduleCount: number): string[] => {
  const moduleRows = Array.from({ length: moduleCount }, () => Array<string>(moduleCount).fill('0'));
  for (const [, column, row] of modulesPath.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    moduleRows[Number(row)][Number(column)] = '1';
  }
  return moduleRows.map((moduleRow) => moduleRow.join(''));
};

describe('buildQrCodeModuleRows', () => {
  it('encodes the App Store URL exactly like the committed, Apple-verified matrix (same mask pattern)', () => {
    // The committed matrix came from BaconQrCode, which picked mask 3; uqr's own penalty pick (mask 2) is an equally
    // valid code. Forcing the mask isolates what matters: version, error correction, data and format bits.
    expect(buildQrCodeModuleRows(MOBILE_APP_APP_STORE_URL, { maskPattern: 3 })).toEqual([
      ...APP_STORE_QR_CODE_MODULE_ROWS,
    ]);
  });

  it('returns square rows without a border (version 3 for the App Store URL)', () => {
    const moduleRows = buildQrCodeModuleRows(MOBILE_APP_APP_STORE_URL);

    expect(moduleRows).toHaveLength(29);
    expect(moduleRows.every((moduleRow) => /^[01]{29}$/.test(moduleRow))).toBe(true);
    // A finder pattern in the top-left corner, starting at module 0: the encoder added no border.
    expect(moduleRows[0].slice(0, 7)).toBe('1111111');
  });
});

describe('QrCodeSvg', () => {
  it('draws exactly the given modules, with one module of quiet zone', () => {
    const { container } = render(<QrCodeSvg moduleRows={APP_STORE_QR_CODE_MODULE_ROWS} ariaLabel={'QR code'} />);
    const svg = container.querySelector('svg');
    const modulesPath = container.querySelector('path')?.getAttribute('d') ?? '';

    expect(svg?.getAttribute('viewBox')).toBe('-1 -1 31 31');
    expect(svg?.getAttribute('aria-label')).toBe('QR code');
    expect(readModuleRowsFromPath(modulesPath, 29)).toEqual([...APP_STORE_QR_CODE_MODULE_ROWS]);
  });

  // rc-webapp's MobileAppStoreQrCode renders exactly this; its own wiring check stays with the widget in rc-webapp.
  it('keeps MobileAppStoreQrCode drawing the committed App Store matrix', () => {
    const { container } = render(
      <QrCodeSvg moduleRows={APP_STORE_QR_CODE_MODULE_ROWS} ariaLabel={'QR code to get the Ado app'} />,
    );
    const modulesPath = container.querySelector('path')?.getAttribute('d') ?? '';

    expect(container.querySelector('svg')?.getAttribute('role')).toBe('img');
    expect(readModuleRowsFromPath(modulesPath, 29)).toEqual([...APP_STORE_QR_CODE_MODULE_ROWS]);
  });
});
