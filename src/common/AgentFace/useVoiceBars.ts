import { useEffect, useRef } from 'react';
import type { AgentFaceMood } from './AgentFace';

/** Centre line of the bars (SVG units), a little above the face's middle. */
const VOICE_Y = 142;
/** One bar per entry: `[x, least height, most height]` — the two in the middle reach taller, as a voice's level. */
export const VOICE_BARS: readonly (readonly [number, number, number])[] = [
  [87, 8, 40],
  [113, 20, 108],
  [139, 22, 116],
  [165, 8, 46],
];
/** How often each bar picks a new height (ms, random in the range) — the pace of speech. */
const VOICE_PICK_MS: readonly [number, number] = [70, 170];
/** How often the shared loudness drifts to a new level (ms, random in the range). */
const VOICE_LOUD_MS: readonly [number, number] = [190, 450];
/** How fast a bar eases to its picked height (per second). */
const VOICE_EASE = 18;

export const voiceBarPath = (x: number, height: number): string =>
  `M${x} ${(VOICE_Y - height / 2).toFixed(1)} V${(VOICE_Y + height / 2).toFixed(1)}`;

const randomBetween = (from: number, to: number): number => from + Math.random() * (to - from);

/**
 * The `voice` mood's sound meter: while Ado speaks, each of the four bars eases to a new random height at random
 * moments, scaled by a shared loudness that drifts at random — never a loop. Under reduced motion the bars hold at a
 * middle height. Ported from the ado-avatar playground (`ado-phone/src/components/Ado`, VOICE_*).
 */
export function useVoiceBars(mood: AgentFaceMood, reducedMotion: boolean) {
  const voiceBarRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    if (mood !== 'voice') return;
    const bars = voiceBarRefs.current;
    const setBarHeight = (barIndex: number, height: number) =>
      bars[barIndex]?.setAttribute('d', voiceBarPath(VOICE_BARS[barIndex][0], height));

    if (reducedMotion) {
      VOICE_BARS.forEach(([, least, most], barIndex) => setBarHeight(barIndex, (least + most) / 2));
      return;
    }

    const barStates = VOICE_BARS.map(([, least]) => ({ height: least, targetHeight: least, nextPickAt: 0 }));
    let loudness = 0.6;
    let targetLoudness = 0.6;
    let nextLoudnessAt = 0;
    let previousFrameAt = -1;
    let frameRequest = 0;

    const drawFrame = (now: number) => {
      frameRequest = requestAnimationFrame(drawFrame);
      const elapsedSeconds = previousFrameAt < 0 ? 0 : Math.min(0.05, (now - previousFrameAt) / 1000);
      previousFrameAt = now;
      if (now >= nextLoudnessAt) {
        targetLoudness = randomBetween(0.25, 1);
        nextLoudnessAt = now + randomBetween(...VOICE_LOUD_MS);
      }
      loudness += (targetLoudness - loudness) * Math.min(1, elapsedSeconds * 3);
      barStates.forEach((barState, barIndex) => {
        const [, least, most] = VOICE_BARS[barIndex];
        if (now >= barState.nextPickAt) {
          barState.targetHeight = least + (most - least) * Math.min(1, loudness * randomBetween(0.2, 1.3));
          barState.nextPickAt = now + randomBetween(...VOICE_PICK_MS);
        }
        barState.height += (barState.targetHeight - barState.height) * Math.min(1, elapsedSeconds * VOICE_EASE);
        setBarHeight(barIndex, Math.max(least * 0.6, barState.height));
      });
    };

    frameRequest = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(frameRequest);
  }, [mood, reducedMotion]);

  return voiceBarRefs;
}
