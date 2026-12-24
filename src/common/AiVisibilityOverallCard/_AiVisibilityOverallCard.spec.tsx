import userEvent from "@testing-library/user-event";
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AiVisibilityOverallCard, type AiVisibilityOverallCardProps } from './AiVisibilityOverallCard';

const base: AiVisibilityOverallCardProps = {
  description: 'Summary',
  percentage: 42,
  totalSources: 0,
  totalMentions: 0,
  enginesCount: 2,
  areasCount: 4,
  singleModelName: '',
  auditState: { kind: 'available' },
  isAuditingWithExistingAudit: false,
  onInfoClick: vi.fn(),
  onRunAudit: vi.fn(),
};

test('shows no cooldown and forwards a manual audit exactly once when available', () => {
  const onRunAudit = vi.fn();
  render(<AiVisibilityOverallCard {...base} onRunAudit={onRunAudit} />);
  expect(screen.queryByText(/Next analysis available/)).not.toBeInTheDocument();
  const button = screen.getByRole('button', { name: 'Start analysis' });
  expect(button).toBeInTheDocument();
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(onRunAudit).toHaveBeenCalledOnce();
});

test('shows the next available date and suppresses the audit action in cooldown or while running', () => {
  const onRunAudit = vi.fn();
  const { rerender } = render(
    <AiVisibilityOverallCard
      {...base}
      onRunAudit={onRunAudit}
      auditState={{ kind: 'cooldown', nextAnalysis: { text: 'tomorrow', absoluteTitle: '1 February 2026' } }}
    />,
  );
  expect(screen.getByText('Next analysis available tomorrow')).toBeInTheDocument();
  const button = screen.getByRole('button', { name: 'Start analysis' });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(onRunAudit).not.toHaveBeenCalled();

  rerender(<AiVisibilityOverallCard {...base} isAuditingWithExistingAudit onRunAudit={onRunAudit} />);
  expect(screen.getByRole('button', { name: 'Start analysis' })).toBeDisabled();
  expect(screen.getByText('A new audit is currently being generated')).toBeVisible();
});

test('uses the supplied name for the keyboard-accessible info action', async () => {
  const onInfoClick = vi.fn();
  const user = userEvent.setup();
  render(<AiVisibilityOverallCard {...base} infoLabel="Über KI-Sichtbarkeit" onInfoClick={onInfoClick} />);
  const button = screen.getByRole('button', { name: 'Über KI-Sichtbarkeit' });
  await user.tab();
  expect(button).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(onInfoClick).toHaveBeenCalledOnce();
});
