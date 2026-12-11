export type VisibilityStatus = 'Excellent' | 'Good' | 'Stable' | 'Unstable' | 'Bad';

export const getStatusByPercentage = (value: number): VisibilityStatus => {
  const normalized = Math.min(100, Math.max(0, value));

  if (normalized <= 40) return 'Bad';
  if (normalized <= 60) return 'Unstable';
  if (normalized <= 70) return 'Stable';
  if (normalized <= 88) return 'Good';
  return 'Excellent';
};
