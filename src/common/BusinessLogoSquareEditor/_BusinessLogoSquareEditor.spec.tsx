import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { getByTestId, queryByTestId, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { BusinessLogoSquareEditor, BusinessLogoSquareEditorProps } from './BusinessLogoSquareEditor';

const PREVIEW_IMAGE_SRC = 'https://example.test/app/api/client/common/mediaManager/preview/token?size=LARGE';

/** A 16:9 wordmark — the source the centre crop silently mutilates today. */
const WIDE_WORDMARK_SOURCE = { sourceWidth: 1600, sourceHeight: 900, sourceMimeType: 'image/png' };

const renderEditor = (props: Partial<BusinessLogoSquareEditorProps> = {}) =>
  render(
    <BusinessLogoSquareEditor
      previewImageSrc={PREVIEW_IMAGE_SRC}
      hasExistingBusinessLogo={false}
      onConfirm={async () => {}}
      onCancel={() => {}}
      {...WIDE_WORDMARK_SOURCE}
      {...props}
    />,
  );

describe('BusinessLogoSquareEditor', () => {
  test('opens on the whole logo for a source that is wider than it is tall', () => {
    const { container } = renderEditor();

    expect(getByTestId(container, 'businessLogoPadStage')).toBeInTheDocument();
    expect(queryByTestId(container, 'businessLogoCropStage')).not.toBeInTheDocument();
  });

  test('opens on the whole logo for an already square source too — the inset is what a crop cannot give', () => {
    const { container } = renderEditor({ sourceWidth: 800, sourceHeight: 800 });

    expect(getByTestId(container, 'businessLogoPadStage')).toBeInTheDocument();
    expect(queryByTestId(container, 'businessLogoCropStage')).not.toBeInTheDocument();
  });

  test('opens with the logo inset, so the default square survives a round profile mask', async () => {
    renderEditor();

    expect(await screen.findByText('Padding')).toBeInTheDocument();
    expect(await screen.findByText('5%')).toBeInTheDocument();
  });

  test('hands the padding geometry to onConfirm, with no crop rectangle', async () => {
    const user = userEvent.setup();
    let confirmedWith: unknown = null;
    const { container } = renderEditor({
      onConfirm: async (transformation) => {
        confirmedWith = transformation;
      },
    });

    await user.click(getByTestId(container, 'confirmBusinessLogo'));

    expect(confirmedWith).toEqual({
      aspectRatioAdjustment: 'padShorterSide',
      padBackgroundColor: '#FFFFFF',
      padPercent: 5,
    });
  });

  test('names the consequence when a business logo is already set', async () => {
    renderEditor({ hasExistingBusinessLogo: true });

    expect(await screen.findByText('Replace business logo')).toBeInTheDocument();
    expect(
      await screen.findByText('Your current logo will be removed from connected directories.'),
    ).toBeInTheDocument();
  });

  test('offers to use the image as the logo when there is none yet', async () => {
    renderEditor();

    expect(await screen.findByText('Use as business logo')).toBeInTheDocument();
    expect(screen.queryByText('Your current logo will be removed from connected directories.')).toBeNull();
  });

  test('offers Transparent only for a source whose bytes can carry an alpha channel', () => {
    const { unmount } = renderEditor({ sourceMimeType: 'image/png' });
    expect(screen.getByLabelText('Transparent')).toBeInTheDocument();
    unmount();

    renderEditor({ sourceMimeType: 'image/jpeg' });
    expect(screen.queryByLabelText('Transparent')).toBeNull();
  });

  test('offers a square regeneration only for a source that is not square', () => {
    const { container, unmount } = renderEditor({ onGenerateSquareVersion: () => {} });
    expect(getByTestId(container, 'generateSquareVersion')).toBeInTheDocument();
    unmount();

    const squareSource = renderEditor({
      sourceWidth: 800,
      sourceHeight: 800,
      onGenerateSquareVersion: () => {},
    });
    expect(queryByTestId(squareSource.container, 'generateSquareVersion')).not.toBeInTheDocument();
  });

  test('switching to Cropped to fill puts the cropper on the stage in place of the padded square', async () => {
    const user = userEvent.setup();
    let wasConfirmed = false;
    const { container } = renderEditor({
      onConfirm: async () => {
        wasConfirmed = true;
      },
    });

    await user.click(await screen.findByText('Cropped to fill'));

    expect(getByTestId(container, 'businessLogoCropStage')).toBeInTheDocument();
    expect(queryByTestId(container, 'businessLogoPadStage')).not.toBeInTheDocument();

    // There is no rectangle to read before the cropper reports ready, and sending a crop without one
    // would land a centre crop the customer never saw — so confirming stays blocked until it does.
    await user.click(getByTestId(container, 'confirmBusinessLogo'));
    expect(wasConfirmed).toBe(false);
  });

  test('each mode explains its own interaction under the toggle', async () => {
    const user = userEvent.setup();
    renderEditor();

    // Fit: the background is the customer's decision.
    expect(
      await screen.findByText('Your whole logo stays visible. The space around it takes the background color.'),
    ).toBeInTheDocument();

    // Cropping: the image is the thing to drag, and Zoom replaces Padding under the stage.
    await user.click(await screen.findByText('Cropped to fill'));
    expect(
      await screen.findByText('Your logo covers the whole square. Drag it to choose what stays visible.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Zoom')).toBeInTheDocument();
    expect(screen.queryByText('Padding')).toBeNull();
  });

  test('keeps the chosen background swatch marked as selected', async () => {
    const user = userEvent.setup();
    renderEditor();

    // By ROLE, not by label text: each swatch sits inside a Popover whose wrapper span carries the same
    // accessible name, so a label query matches the wrapper as well as the button it wraps.
    const swatchLabelled = (labelText: string) => screen.getAllByRole('button', { name: labelText })[0];

    // White is the opening choice, and it has to READ as chosen — the row showing nothing selected is
    // what a case-sensitive hex comparison produced once the picker normalised #FFFFFF to lowercase.
    expect(swatchLabelled('White')).toHaveAttribute('aria-pressed', 'true');

    await user.click(swatchLabelled('Black'));
    expect(swatchLabelled('Black')).toHaveAttribute('aria-pressed', 'true');
    expect(swatchLabelled('White')).toHaveAttribute('aria-pressed', 'false');
  });

  test('both outcomes are offered as picture tiles rendering the logo itself', () => {
    renderEditor();

    expect(screen.getByText('Whole logo')).toBeInTheDocument();
    expect(screen.getByText('Cropped to fill')).toBeInTheDocument();
    // Each tile draws the customer's own logo, so the choice is visible before it is made: the source
    // appears once on the stage and once per tile.
    const renderedLogoImages = document.querySelectorAll(`img[src="${PREVIEW_IMAGE_SRC}"]`);
    expect(renderedLogoImages.length).toBeGreaterThanOrEqual(3);
  });
});
