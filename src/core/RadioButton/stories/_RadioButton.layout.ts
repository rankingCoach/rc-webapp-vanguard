import { expect } from 'storybook/test';

/** Compare the visible label and dial with the old hidden input in the same fixture. */
export const expectClassicRadioLayout = async (control: HTMLElement) => {
  const input = control as HTMLInputElement;
  const label = input.closest('label')!;
  const text = label.querySelector('.RadioButton-label-text, .RadioButton-label-text-success')!;
  const measure = () => {
    const dial = getComputedStyle(text, '::before');
    return {
      rectangles: [label, text].map((element) => element.getBoundingClientRect().toJSON()),
      position: [dial.top, dial.left, dial.marginTop],
      size: [dial.width, dial.height],
      paint: [dial.backgroundColor, dial.border, dial.borderRadius, dial.outline, dial.boxShadow],
    };
  };

  await expect(document.body).not.toHaveAttribute('data-design-language');
  const current = measure();
  await expect(getComputedStyle(text, '::before').outlineStyle).toBe('none');
  const wasHidden = input.hidden;
  try {
    input.hidden = true;
    await expect(current).toEqual(measure());
  } finally {
    input.hidden = wasHidden;
  }
};
