import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditWebsiteForm } from './EditWebsiteForm';

const website = {
  websiteUrl: 'https://example.test',
  cmsOptions: ['WordPress', 'Wix'],
  selectedCms: 'WordPress',
};

test('keeps the website URL locked and delegates CMS changes', async () => {
  const onCmsChange = vi.fn();
  const user = userEvent.setup();
  render(<EditWebsiteForm {...website} onCmsChange={onCmsChange} />);

  const url = screen.getByRole('textbox', { name: /^Business website/ });
  expect(url).toBeDisabled();
  expect(url).toHaveValue('https://example.test');

  const cms = screen.getByRole('combobox');
  expect(cms).toHaveTextContent('WordPress');
  await user.click(cms);
  await user.click(await screen.findByRole('option', { name: 'Wix' }));
  expect(onCmsChange).toHaveBeenCalledExactlyOnceWith('Wix');
});

test('gates domain-change guidance and delegates Manage Projects navigation', async () => {
  const navigate = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(<EditWebsiteForm {...website} allowDomainChange={false} onManageProjects={navigate} />);
  expect(screen.queryByText('How to change your domain')).not.toBeInTheDocument();

  rerender(<EditWebsiteForm {...website} allowDomainChange onManageProjects={navigate} />);
  await user.click(screen.getByRole('button', { name: 'How to change your domain' }));
  await user.click(screen.getByRole('link', { name: 'Manage Projects' }));
  expect(navigate).toHaveBeenCalledOnce();
  expect(screen.getByText(/one-to-one change of the domain/)).toBeVisible();
});

test('leaves the footer and pending state under host control', async () => {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(<EditWebsiteForm {...website} showFooterButtons={false} />);
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();

  rerender(<EditWebsiteForm {...website} savable savingInProgress onSave={onSave} onCancel={onCancel} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();

  rerender(<EditWebsiteForm {...website} savable onSave={onSave} onCancel={onCancel} />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledOnce();
});
