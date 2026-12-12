import { translationService } from '@services/translation.service';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { Website } from './Website';

const websiteCopy = {
  title: 'Business website',
  editLabel: 'Edit business website info',
  addLabel: 'Add a business website',
  showPreviewLabel: 'Show website preview',
  hidePreviewLabel: 'Hide website preview',
};

test('hides the empty summary and shows either an add action or a permission notice elsewhere', () => {
  const onAdd = vi.fn();
  const notice = <span>Ask an administrator</span>;
  const { rerender } = render(<Website {...websiteCopy} type="businessSummary" permissionNotice={notice} onAdd={onAdd} />);
  expect(screen.queryByText('Business website')).not.toBeInTheDocument();

  rerender(<Website {...websiteCopy} permissionNotice={notice} />);
  expect(screen.getByText('Ask an administrator')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();

  rerender(<Website {...websiteCopy} permissionNotice={notice} onAdd={onAdd} />);
  fireEvent.click(screen.getByRole('button', { name: websiteCopy.addLabel }));
  expect(onAdd).toHaveBeenCalledOnce();
});

test('swaps the desktop preview for domain details and moves security into the header on collapse', () => {
  const onEdit = vi.fn();
  render(
    <Website
      {...websiteCopy}
      type="businessSummary"
      domainName="example.org"
      cmsName="WordPress"
      generatedCmsLabel="Detected by us"
      onEdit={onEdit}
      securityBadge={<span>Secured</span>}
      renderScreenshot={(layout) => <span>{layout}</span>}
    />,
  );
  expect(screen.getByText('overlaidDetails')).toBeInTheDocument();
  expect(screen.queryByText('example.org')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: websiteCopy.hidePreviewLabel }));
  expect(screen.queryByText('overlaidDetails')).not.toBeInTheDocument();
  for (const text of ['example.org', 'WordPress', 'Secured', 'Detected by us']) {
    expect(screen.getByText(text)).toBeInTheDocument();
  }
  expect(screen.getByText('Secured').compareDocumentPosition(screen.getByText('example.org'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(onEdit).not.toHaveBeenCalled();  fireEvent.click(screen.getByTestId('cta'));
  expect(onEdit).toHaveBeenCalledOnce();
});

test('keeps domain details on mobile and shows a badge below the domain when its inline preview is closed', () => {
  render(
    <Website
      {...websiteCopy}
      type="businessSummary"
      isMobile
      domainName="example.org"
      securityBadge={<span>Secured</span>}
      renderScreenshot={(layout) => <span>{layout}</span>}
    />,
  );
  expect(screen.getByText('example.org')).toBeInTheDocument();
  expect(screen.getByText('badgeOnly')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: websiteCopy.hidePreviewLabel }));
  expect(screen.queryByText('badgeOnly')).not.toBeInTheDocument();
  expect(screen.getByText('example.org').compareDocumentPosition(screen.getByText('Secured'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test('uses the single translated preview label for both the accessible name and tooltip', async () => {
  const hide = 'Website-Vorschau ausblenden';
  const show = 'Website-Vorschau anzeigen';
  const translations: Record<string, string> = {
    [websiteCopy.hidePreviewLabel]: hide,
    [websiteCopy.showPreviewLabel]: show,
    [hide]: 'Incorrect second lookup for hide',
    [show]: 'Incorrect second lookup for show',
  };
  const originalGet = translationService.get.bind(translationService);
  const get = vi.spyOn(translationService, 'get').mockImplementation((key, ...args) => {
    if (!(key in translations)) return originalGet(key, ...args);
    return { value: translations[key], hasTranslationKey: true, wasTranslated: true };
  });

  try {
    render(
      <Website
        {...websiteCopy}
        type="businessSummary"
        domainName="example.org"
        renderScreenshot={() => <span>Preview</span>}
      />,
    );
    const hideButton = screen.getByRole('button', { name: hide });
    const trigger = hideButton.closest('[data-slot="popover-trigger"]')!;
    fireEvent.mouseEnter(trigger);
    expect(await screen.findByText(hide)).toBeInTheDocument();

    fireEvent.click(hideButton);
    expect(screen.getByRole('button', { name: show })).toBeVisible();
    expect(await screen.findByText(show)).toBeInTheDocument();
    const lookedUpKeys = get.mock.calls.map(([key]) => key);
    expect(lookedUpKeys).not.toContain(hide);
    expect(lookedUpKeys).not.toContain(show);
  } finally {
    get.mockRestore();
  }
});
