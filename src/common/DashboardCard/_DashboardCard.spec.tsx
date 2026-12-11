import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { DashboardCard } from './DashboardCard';

describe('DashboardCard', () => {
  it('renders TitleRight next to the title and applies padding', () => {
    const { container, getByText } = render(
      <DashboardCard title={'Title'} padding={12} slots={{ TitleRight: <span>Right</span> }}>
        <div>Content</div>
      </DashboardCard>,
    );
    const title = container.querySelector('[data-slot="dashboard-card-title"]');
    expect(title?.contains(getByText('Right'))).toBe(true);
    expect((container.querySelector('[data-slot="dashboard-card"]') as HTMLElement).style.padding).toBe('12px');
  });

  it('hides the info icon when it has neither title nor message', () => {
    const { container } = render(
      <DashboardCard title={'Title'} infoIconProps={{}}>
        <div>Content</div>
      </DashboardCard>,
    );
    expect(container.querySelector('[data-slot="dashboard-card-info"]')).toBeNull();
  });

  it('adds a class when flat', () => {
    const plain = render(<DashboardCard>x</DashboardCard>).container.querySelector('[data-slot="dashboard-card"]');
    const flat = render(<DashboardCard flat={true}>x</DashboardCard>).container.querySelector(
      '[data-slot="dashboard-card"]',
    );
    expect(flat?.classList.length).toBe((plain?.classList.length ?? 0) + 1);
  });
});
