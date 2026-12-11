import '@testing-library/jest-dom/vitest';
import { render, waitFor } from '@test-utils/test-utils';
import { IconNames, IconSize } from '@vanguard/Icon';
import { expect, it } from 'vitest';
import { IconBadge } from './IconBadge';

it('renders the default badge and loads its small icon', async () => {
  const { container } = render(<IconBadge iconName={IconNames.audioMicrophone} />);
  const badge = container.querySelector('div');
  expect(badge?.style.backgroundColor).toBe('red');
  expect(badge?.style.borderRadius).toBe('8px');
  await waitFor(() => {
    expect(badge?.querySelector('[data-slot="icon"]')).toHaveAttribute('data-size', IconSize.small);
  });
});

it('preserves the custom background, radius, and icon size', async () => {
  const { container } = render(
    <IconBadge iconName={IconNames.edit} iconSize={IconSize.large} backgroundColor="blue" borderRadius="20" />,
  );
  const badge = container.querySelector('div');
  expect(badge?.style.backgroundColor).toBe('blue');
  expect(badge?.style.borderRadius).toBe('20px');
  await waitFor(() => {
    expect(badge?.querySelector('[data-slot="icon"]')).toHaveAttribute('data-size', IconSize.large);
  });
});
