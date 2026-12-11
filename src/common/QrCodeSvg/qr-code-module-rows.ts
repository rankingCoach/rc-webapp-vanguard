import { encode } from 'uqr';

export interface QrCodeModuleRowsOptions {
  /** Forces one of the eight mask patterns (0–7); by default the encoder picks the one with the lowest penalty. */
  maskPattern?: number;
}

/**
 * The QR code of $text as module rows for {@link QrCodeSvg} — `1` = a dark module, row by row from the top, without
 * the quiet zone (`QrCodeSvg` draws it). Error correction M, like the precomputed App Store code
 * (`app-store-qr-code-matrix.ts`); the encoder picks the smallest version that fits.
 */
export const buildQrCodeModuleRows = (text: string, options: QrCodeModuleRowsOptions = {}): string[] => {
  const { maskPattern } = options;
  const qrCode = encode(text, { ecc: 'M', border: 0, maskPattern });
  return qrCode.data.map((moduleRow) => moduleRow.map((isDarkModule) => (isDarkModule ? '1' : '0')).join(''));
};
