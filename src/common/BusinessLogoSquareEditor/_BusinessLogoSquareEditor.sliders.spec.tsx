import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useEffect } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { BusinessLogoSquareEditor } from './BusinessLogoSquareEditor';

// jsdom loads no image, so react-cropper never fires `ready` and the Zoom slider would stay disabled. The stage is
// replaced by one that hands the editor a minimal cropper and reports ready at once; the editor's own slider wiring
// is what these tests exercise.
const zoomTo = vi.fn();
vi.mock('./BusinessLogoSquareStage/BusinessLogoSquareStage', () => ({
  BusinessLogoSquareStage: ({
    isPaddingShorterSide,
    cropperImageRef,
    onCropperReady,
  }: {
    isPaddingShorterSide: boolean;
    cropperImageRef: { current: unknown };
    onCropperReady: () => void;
  }) => {
    useEffect(() => {
      if (isPaddingShorterSide) return;
      cropperImageRef.current = {
        cropper: {
          getImageData: () => ({ width: 800, naturalWidth: 1600 }),
          getContainerData: () => ({ width: 400, height: 400 }),
          getData: () => ({ x: 0, y: 0, width: 900, height: 900 }),
          zoomTo,
        },
      };
      onCropperReady();
    }, [isPaddingShorterSide]);
    return <div data-testid="businessLogoStageStub" />;
  },
}));

const renderEditor = () =>
  render(
    <BusinessLogoSquareEditor
      previewImageSrc="https://example.test/preview.png"
      hasExistingBusinessLogo={false}
      onConfirm={async () => {}}
      onCancel={() => {}}
      sourceWidth={1600}
      sourceHeight={900}
      sourceMimeType="image/png"
    />,
  );

describe('BusinessLogoSquareEditor sliders drive the editor state', () => {
  test('moving the Padding slider changes the padding the editor shows', async () => {
    const user = userEvent.setup();
    renderEditor();
    expect(await screen.findByText('5%')).toBeInTheDocument();

    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');

    expect(await screen.findByText('6%')).toBeInTheDocument();
    expect(screen.queryByText('5%')).toBeNull();
  });

  test('moving the Zoom slider changes the zoom the editor shows', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.click(await screen.findByText('Cropped to fill'));
    expect(await screen.findByText('Zoom')).toBeInTheDocument();
    const slider = screen.getByRole('slider');
    const before = slider.getAttribute('aria-valuenow');
    expect(screen.getByText(`${before}%`)).toBeInTheDocument();

    slider.focus();
    await user.keyboard('{ArrowRight}');

    const after = Number(before) + 5;
    expect(await screen.findByText(`${after}%`)).toBeInTheDocument();
    // …and the cropper is zoomed to match (cover ratio 0.5 × the new percent).
    expect(zoomTo).toHaveBeenLastCalledWith((0.5 * after) / 100, { x: 200, y: 200 });
  });
});
