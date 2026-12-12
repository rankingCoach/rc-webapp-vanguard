import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ScheduleDetailDrawer } from './ScheduleDetailDrawer';

const props = {
  status: { tone: 'neutral', label: 'Scheduled' } as const,
  kindLabel: 'Recurring task',
  task: 'Send a performance report',
  facts: [
    { id: 'schedule', label: 'Schedule', value: 'Monday' },
    { id: 'next', label: 'Next run', value: <span>Tomorrow</span> },
  ],
  runHistory: <p>Run history</p>,
};

test('shows the task, ordered fact rows and history without action or provenance slots', () => {
  render(<ScheduleDetailDrawer {...props} />);
  expect(screen.getByText('Scheduled')).toBeInTheDocument();
  expect(screen.getByText('Recurring task')).toBeInTheDocument();
  expect(screen.getByText(props.task)).toBeInTheDocument();
  expect(screen.getByText('Schedule').compareDocumentPosition(screen.getByText('Next run'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.getByText('Tomorrow')).toBeInTheDocument();
  expect(screen.getByText('Run history')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('exposes an enabled action, a blocked run and keyboard access to provenance', () => {
  const edit = vi.fn();
  const run = vi.fn();
  const open = vi.fn();
  render(
    <ScheduleDetailDrawer
      {...props}
      actions={[
        { id: 'edit', label: 'Edit', onClick: edit },
        { id: 'run', label: 'Run now', onClick: run, disabled: true, blockedHint: 'Try again in an hour' },
      ]}
      alert={<p>Last run failed</p>}
      provenance={{ label: 'Created in the chat of', date: 'May 11', onOpen: open }}
    />,
  );
  expect(screen.getByText('Last run failed')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Run now' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(edit).toHaveBeenCalledOnce();
  expect(run).not.toHaveBeenCalled();
  const provenance = screen.getByRole('button', { name: 'Created in the chat of May 11' });
  expect(within(provenance).getByText('May 11')).toBeInTheDocument();
  fireEvent.keyDown(provenance, { key: 'Enter' });
  expect(open).toHaveBeenCalledOnce();
});
