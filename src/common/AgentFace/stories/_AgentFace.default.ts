import { StoryObj } from '@storybook/react';
import type { CSSProperties } from 'react';
import { AgentFace, AgentFaceMood } from '../AgentFace';

export type Story = StoryObj<typeof AgentFace>;

export const ALL_MOODS: AgentFaceMood[] = ['idle', 'happy', 'thinking', 'waiting', 'reading', 'success', 'voice'];

export const MOOD_DESCRIPTIONS: Record<AgentFaceMood, string> = {
  idle: 'Default state. Eye scans left → centre → right with a blink covering each expression swap; mouth softens into matching micro-smiles.',
  happy: 'Resting smile. Eye tracks the cursor (anywhere on the page).',
  thinking:
    'Body shrinks + blurs away, badge (9-bumped seal) blooms in its place and spins CCW; the mouth+arrow orbit the centre.',
  waiting:
    "Sine-wave mouth that travels left-to-right. Drive this while an input is focused — the wave is the 'I'm listening' affordance.",
  reading:
    'Eye steps across like a text cursor (12 jumps per 3.2s); mouth flattens into a reading line. Drive this while text is being read/processed.',
  success:
    "Body morphs into a green circle; the mouth pulls down-left, then the arrowhead 'draws' the ascending leg of a checkmark.",
  voice:
    'Ado speaking on a call: the eye shrinks into the middle, the smile fades and four sound-meter bars rise and fall at random, like a voice level.',
};

export const stageStyles: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  width: '100%',
  background: 'radial-gradient(circle at 50% 40%, #ffffff 0%, #f4f6f7 70%)',
  padding: '48px 24px',
  boxSizing: 'border-box',
};

export const moodLabel: CSSProperties = {
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: '.06em',
  textTransform: 'uppercase',
  color: '#00495D',
};

export const moodCaption: CSSProperties = {
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  fontSize: 12,
  lineHeight: 1.4,
  color: '#5a6b70',
  textAlign: 'center',
  maxWidth: 240,
};
