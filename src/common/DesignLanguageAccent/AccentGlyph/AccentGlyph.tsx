/** The two glyphs of the accent parts: ADO's sparkle and ADO's mark (board GST-33, `ICONS` of gen_design_language.py). */
export type AccentGlyphName = 'sparkles' | 'ado-mark';

export interface AccentGlyphProps {
  name: AccentGlyphName;
  /** Width and height in px. */
  size: number;
  /** The board draws the sparkle in the 16 px disc with a heavier stroke (2.4) than the icons (2). */
  strokeWidth?: number;
  className?: string;
}

/**
 * An outlined 24 × 24 glyph in the current text colour, always decorative (the part or the label beside it carries
 * the meaning). The paths are the boards' own, so a part looks like its board.
 */
export const AccentGlyph = (props: AccentGlyphProps) => {
  const { name, size, strokeWidth = 2, className } = props;

  return (
    <svg
      data-slot="accent-glyph"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'sparkles' ? (
        <>
          <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
          <path d="M20 3v4" />
          <path d="M22 5h-4" />
        </>
      ) : (
        <>
          <path d="M12 2.16C12.25 2.16 12.51 2.22 12.74 2.33C12.97 2.44 13.18 2.6 13.33 2.8C17.52 8.04 19.26 11.07 21.76 17.28C22 17.9 22.06 18.57 21.92 19.22C21.78 19.87 21.44 20.46 20.96 20.92C20.47 21.38 19.86 21.69 19.2 21.8C18.54 21.92 17.86 21.83 17.25 21.56L12.7 19.55C12.23 19.34 11.76 19.34 11.3 19.55L6.74 21.56C6.13 21.83 5.45 21.92 4.79 21.8C4.13 21.69 3.52 21.38 3.04 20.92C2.55 20.46 2.22 19.87 2.08 19.22C1.93 18.57 1.99 17.9 2.24 17.28C4.73 11.07 6.48 8.04 10.66 2.8C10.82 2.6 11.02 2.44 11.25 2.33C11.49 2.22 11.74 2.16 12 2.16Z" />
          <path d="M7.9 12.52h.01" />
          <path d="M9.78 15.41C10.17 15.57 11.43 16.3 12.16 16.37C12.89 16.43 13.56 16.22 14.14 15.81C14.72 15.4 15.4 14.22 15.65 13.9" />
        </>
      )}
    </svg>
  );
};
