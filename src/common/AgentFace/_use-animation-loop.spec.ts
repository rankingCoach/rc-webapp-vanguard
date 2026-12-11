import './agent-face-spec-env';
import { describe, expect, it } from 'vitest';
import { cubicBezierAt, interpolateTangent } from './useAnimationLoop';

const MOUTH_D_EASING: [number, number, number, number] = [0.34, 1.56, 0.64, 1];

describe('the idle arrowhead follows the mouth morph without a live path read', () => {
  it('evaluates the CSS cubic-bezier: ends fixed, overshoot in the middle', () => {
    expect(cubicBezierAt(MOUTH_D_EASING, 0)).toBeCloseTo(0, 5);
    expect(cubicBezierAt(MOUTH_D_EASING, 1)).toBeCloseTo(1, 5);
    expect(cubicBezierAt([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 3);
    const peak = Math.max(...Array.from({ length: 21 }, (_, index) => cubicBezierAt(MOUTH_D_EASING, index / 20)));
    expect(peak).toBeGreaterThan(1);
  });

  it("interpolates the tangent's point linearly and its angle the short way round", () => {
    const from = { x: 0, y: 0, ang: Math.PI - 0.1 };
    const to = { x: 10, y: -4, ang: -Math.PI + 0.1 };
    const half = interpolateTangent(from, to, 0.5);
    expect(half.x).toBeCloseTo(5);
    expect(half.y).toBeCloseTo(-2);
    expect(Math.abs(Math.cos(half.ang) + 1)).toBeLessThan(1e-6);
    expect(interpolateTangent(from, to, 1).x).toBeCloseTo(10);
  });
});
