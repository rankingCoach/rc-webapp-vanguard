import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditSocialMediaLinksForm, type EditSocialMediaLinksFormProps } from './EditSocialMediaLinksForm';

const base = { activeNetworks: [], urls: {} } satisfies EditSocialMediaLinksFormProps;

test('asks the host to add the first unused network and keeps the accepted rows controlled', async () => {
  const user = userEvent.setup();
  const onAddNetwork = vi.fn();
  const { rerender } = render(<EditSocialMediaLinksForm {...base} onAddNetwork={onAddNetwork} />);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Add your first social media link' }));
  expect(onAddNetwork).toHaveBeenLastCalledWith('facebook');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

  rerender(<EditSocialMediaLinksForm {...base} activeNetworks={['facebook']} onAddNetwork={onAddNetwork} />);
  expect(screen.getByRole('textbox', { name: 'Facebook URL' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add another' }));
  expect(onAddNetwork).toHaveBeenLastCalledWith('instagram');
});

test('excludes networks already in use and reports edits, swaps and removals to the host', async () => {
  const user = userEvent.setup();
  const onNetworkChange = vi.fn();
  const onUrlChange = vi.fn();
  const onRemoveNetwork = vi.fn();
  render(
    <EditSocialMediaLinksForm
      {...base}
      activeNetworks={['facebook', 'instagram']}
      onNetworkChange={onNetworkChange}
      onUrlChange={onUrlChange}
      onRemoveNetwork={onRemoveNetwork}
    />,
  );
  await user.click(screen.getByRole('combobox', { name: 'Facebook network' }));
  const options = within(await screen.findByRole('listbox'));
  expect(options.queryByRole('option', { name: 'Instagram' })).not.toBeInTheDocument();
  await user.click(options.getByRole('option', { name: 'LinkedIn' }));
  expect(onNetworkChange).toHaveBeenCalledExactlyOnceWith('facebook', 'linkedin');
  await user.keyboard('{Escape}');
  expect(await screen.findByRole('combobox', { name: 'Facebook network' })).toHaveTextContent('Facebook');
  await user.type(screen.getByRole('textbox', { name: 'Facebook URL' }), 'x');
  expect(onUrlChange).toHaveBeenCalledExactlyOnceWith('facebook', 'x');
  await user.click(screen.getByRole('button', { name: 'Remove Instagram' }));
  expect(onRemoveNetwork).toHaveBeenCalledExactlyOnceWith('instagram');
});

test('keeps the drawer footer gated by host validation and pending state', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const footer = { showFooterButtons: true, onSave, onCancel };
  const { rerender } = render(<EditSocialMediaLinksForm {...base} {...footer} savingInProgress savable />);
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

  rerender(<EditSocialMediaLinksForm {...base} {...footer} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

  rerender(<EditSocialMediaLinksForm {...base} {...footer} savable />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onSave).toHaveBeenCalledOnce();
  expect(onCancel).toHaveBeenCalledOnce();

  rerender(<EditSocialMediaLinksForm {...base} />);
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});
