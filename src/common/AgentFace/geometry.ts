// Pure geometry helpers for AgentFace — no React, no DOM access.

import type { AgentFaceWaveTuning } from './AgentFace';

export type Pt = [number, number];

export const MOUTH_X = [98, 123, 147, 172]; // canonical x for the wave (0, 1/3, 2/3, 1)

export const PTS: Record<'happy' | 'thinking', Pt[]> = {
  happy: [
    [98, 167],
    [128, 179],
    [153, 172],
    [172, 148],
  ],
  thinking: [
    [126, 186],
    [146, 180],
    [161, 167],
    [172, 148],
  ],
};

// The point of the arrowhead that stays glued to the mouth line's end point.
export const ARROW_ANCHOR: Pt = [172, 148];

export const DEFAULT_WAVE: AgentFaceWaveTuning = { midY: 170, amp: 7, period: 2.8, lag: Math.PI / 2 };

// Reading: static flat mouth + stepped eye cursor sweep
// Mouth: centered on the shape (shape centre ≈ x126); width ~117 SVG units
export const READING_MOUTH_PTS: Pt[] = [
  [68, 170],
  [107, 170],
  [146, 170],
  [185, 170],
];

// Success: left (descending) leg of the checkmark — 4 collinear points produce a straight stroke.
// The right (ascending) leg is the separate `mouthCheckmark` path; the arrowhead rides its
// drawing tip up to the checkmark point so it never decouples from the visible mouth.
export const SUCCESS_MOUTH_PTS: Pt[] = [
  [98, 160],
  [104, 167],
  [112, 174],
  [119, 180],
];

export const SUCCESS_MORPH_DUR = 0.275; // seconds: morph the curve into the descending leg
export const SUCCESS_DRAW_DUR = 0.225; // seconds: draw the ascending leg (arrowhead rides the tip)

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const READING_EYE_RANGE = 100; // SVG units: how far the cursor travels
export const READING_EYE_STEPS = 12; // discrete jumps per sweep (typing cadence)
export const READING_EYE_CYCLE = 3.2; // seconds for one full sweep before snap-back

// Idle: "looking around" — eye + mouth drift up-left, back to happy, up-right, repeat.
// Each side expression = the happy smile, smaller and pulled toward the shifted eye.
export const HAPPY_CENTROID: Pt = [137.75, 166.5];

export const exprMouth = (scale: number, tx: number, ty: number): Pt[] =>
  PTS.happy.map(
    ([x, y]) =>
      [
        (x - HAPPY_CENTROID[0]) * scale + HAPPY_CENTROID[0] + tx,
        (y - HAPPY_CENTROID[1]) * scale + HAPPY_CENTROID[1] + ty,
      ] as Pt,
  );

export const IDLE: Record<'center' | 'left' | 'right', { pts: Pt[]; eye: Pt }> = {
  center: { pts: PTS.happy, eye: [0, 0] },
  left: { pts: exprMouth(0.78, -24, -16), eye: [-6, -15] },
  right: { pts: exprMouth(0.78, 18, -12), eye: [26, -9] },
};

export const IDLE_SEQ = ['left', 'center', 'right', 'center'] as const;

// Dwell duration per expression after the morph (.65s) completes:
// center (expr 2) dwells longer; left/right (expr 1 & 3) are shorter.
export const IDLE_STEP_MS: Record<(typeof IDLE_SEQ)[number], number> = {
  left: 1050, // 1500 × 0.70
  center: 2625, // 1500 × 1.75
  right: 1050,
};

export const SQ = 9; // draggable point square size

// Extract the 4 segment endpoints from a mouthPath() d-string.
// Format: M x0 y0  C _ _ _ _ x1 y1  C _ _ _ _ x2 y2  C _ _ _ _ x3 y3
// We parse all numbers and pick indices [0,1], [6,7], [12,13], [18,19].
export function parseMouthPts(d: string): Pt[] {
  const n = (d.match(/-?\d+\.?\d*/g) ?? []).map(Number);
  if (n.length < 20) return PTS.happy.map((p) => [...p] as Pt);
  return [
    [n[0], n[1]],
    [n[6], n[7]],
    [n[12], n[13]],
    [n[18], n[19]],
  ];
}

// Smooth N-bumped badge/seal — Catmull-Rom closed loop through 2N alternating outer/inner points.
export function badgePath(cx: number, cy: number, rOuter: number, rInner: number, N: number): string {
  const pts: Pt[] = [];
  for (let i = 0; i < N * 2; i++) {
    const angle = (i / (N * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  const n = pts.length;
  const f = (a: number, b: number) => `${a.toFixed(2)},${b.toFixed(2)}`;
  let d = `M${f(pts[0][0], pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n],
      p1 = pts[i];
    const p2 = pts[(i + 1) % n],
      p3 = pts[(i + 2) % n];
    const cp1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const cp2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(cp1[0], cp1[1])} ${f(cp2[0], cp2[1])} ${f(p2[0], p2[1])}`;
  }
  return d + 'Z';
}

// Catmull-Rom through the points -> cubic Beziers. Always "M .. C .. C .. C .."
// (one M + three C) for 4 points, so the structure is identical across moods
// and CSS `transition: d` can morph between them.
export function mouthPath(pts: Pt[]): string {
  const f = (a: number, b: number) => `${a.toFixed(1)} ${b.toFixed(1)}`;
  let d = `M${f(pts[0][0], pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[0],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[i + 2] || pts[pts.length - 1];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0], c1[1])} ${f(c2[0], c2[1])} ${f(p2[0], p2[1])}`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// Module-level precomputed static paths (no DOM, just string generation).
// These are the paths that never change between renders.
// ---------------------------------------------------------------------------

export const BADGE_PATH = badgePath(126, 140, 130, 119, 9);
export const MOUTH_PATH_HAPPY = mouthPath(PTS.happy);
export const MOUTH_PATH_THINKING = mouthPath(PTS.thinking);
export const MOUTH_PATH_READING = mouthPath(READING_MOUTH_PTS);
export const MOUTH_PATH_SUCCESS_DESC = mouthPath(SUCCESS_MOUTH_PTS);
