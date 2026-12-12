import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { EditDetailsForm } from './EditDetailsForm';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((complete, fail) => {
    resolve = complete;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function HostSaveFixture({ save, onSaved }: { save: () => Promise<void>; onSaved: () => void }) {
  const [savingInProgress, setSavingInProgress] = useState(false);

  return (
    <EditDetailsForm
      companyName="Bakery"
      email=""
      savable
      showFooterButtons
      savingInProgress={savingInProgress}
      onSave={async () => {
        setSavingInProgress(true);
        try {
          await save();
          onSaved();
        } catch {
          // The host handles a failed save without closing the editor.
        } finally {
          setSavingInProgress(false);
        }
      }}
    />
  );
}

const saveButton = () => screen.getByRole('button', { name: 'Save' });
const cancelButton = () => screen.getByRole('button', { name: 'Cancel' });
const saveSpinner = () => saveButton().querySelector('[class*="loaderSpinner"]');

test('stays loading until the whole host save settles, then calls the completion callback', async () => {
  const pending = deferred();
  const save = vi.fn(() => pending.promise);
  const onSaved = vi.fn();
  render(<HostSaveFixture save={save} onSaved={onSaved} />);

  fireEvent.click(saveButton());
  await waitFor(() => expect(saveSpinner()).toBeInTheDocument());
  expect(cancelButton()).toBeDisabled();
  expect(onSaved).not.toHaveBeenCalled();
  fireEvent.click(saveButton());
  expect(save).toHaveBeenCalledOnce();

  await act(async () => pending.resolve());
  expect(onSaved).toHaveBeenCalledOnce();
  expect(saveSpinner()).not.toBeInTheDocument();
});

test('a failed host save stops loading and re-enables cancel without calling completion', async () => {
  const pending = deferred();
  const onSaved = vi.fn();
  render(<HostSaveFixture save={() => pending.promise} onSaved={onSaved} />);

  fireEvent.click(saveButton());
  await act(async () => pending.reject(new Error('sync failed')));

  expect(onSaved).not.toHaveBeenCalled();
  expect(saveSpinner()).not.toBeInTheDocument();
  expect(cancelButton()).toBeEnabled();
});

test('renders host-provided values and forwards edits without requiring a footer', async () => {
  const onEmailChange = vi.fn();
  render(<EditDetailsForm companyName="Bakery" email="" onEmailChange={onEmailChange} />);

  expect(screen.getByRole('textbox', { name: /^Business name(?:\s*Optional)?$/ })).toHaveValue('Bakery');
  await userEvent.type(screen.getByRole('textbox', { name: /^Business email(?:\s*Optional)?$/ }), 'a');
  expect(onEmailChange).toHaveBeenCalledExactlyOnceWith('a');
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
});
