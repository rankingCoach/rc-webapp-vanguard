import type { TopTask, TopTasksLabels } from './TopTasks';

const meta = {
  id: 'T10',
  title: 'Connect your social channels',
  detail: "Your Facebook page and Instagram account aren't connected yet.",
  action: { kind: 'connect', label: 'Connect Facebook & Instagram' },
  unlocks: ['Publish your profile to Facebook'],
  isRecommended: true,
};

const google = {
  id: 'T02',
  title: 'Connect your Google Business Profile',
  detail: "You're on Google with 4.8 stars from 57 reviews. Connecting is free on every plan.",
  action: { kind: 'connect', label: 'Connect Google' },
  unlocks: ['Make Google match your details', 'Reply to your reviews', 'Ask for new reviews', 'Start posting'],
};

const photos = { id: 'T04', title: 'Add your logo and photos', action: { kind: 'profilePhotos', label: 'Upload' } };
export const nextTask = { id: 'T05', title: 'Add your opening hours', action: { kind: 'openingHours', label: 'Add hours' } };
export const dayOne: TopTask[] = [meta, google, photos];
export const withoutFirst: TopTask[] = [{ ...google, isRecommended: true }, photos, nextTask];
export const afterMeta: TopTask[] = [
  { id: 'T11', title: 'Publish your profile to Facebook', isRecommended: true, action: { kind: 'publish', label: 'Publish' } },
  google,
  photos,
];

export const labels: TopTasksLabels = {
  recommends: 'Recommends',
  notNow: 'Not now',
  unlocks: (tasks) => `Unlocks: ${tasks.join(', ')}`,
};
