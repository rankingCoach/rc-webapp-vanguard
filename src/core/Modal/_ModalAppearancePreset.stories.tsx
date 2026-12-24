import React from "react";
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { page as browserPage, userEvent as browserUserEvent } from '@test-utils/storybook-browser-events';
import { StoryObj } from "@storybook/react";
import { expect, fn, waitFor, within } from "storybook/test";
import { TextTypes } from "../Text/Text";
import { Modal } from "./Modal";
import { ModalFooter } from "./ModalFooter/ModalFooter";
import { ModalHeader } from "./Modalheader/ModalHeader";

export default { title: "Vanguard/Modal/Appearance preset", component: Modal };

export const AppearancePreset: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <Modal fullscreen={false} onClose={() => {}} testId="appearance-dialog">
      <ModalHeader
        type="danger"
        title="Remove item"
        titleTextType={TextTypes.heading2}
        closeFn={() => {}}
        hideCloseButtonOnMobile={false}
      />
      <ModalFooter negative={{ text: "Cancel", cta: () => {} }} positive={{ text: "Remove", cta: () => {} }} />
    </Modal>
  ),
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement).getByTestId("appearance-dialog");
    const title = within(dialog).getByRole("heading", { name: "Remove item" });
    const disc = dialog.querySelector<HTMLElement>('[data-slot="modal-header-icon"]')!;
    const managed = within(dialog).getByTestId("modal-close-cta_button");
    const negative = within(dialog).getByRole("button", { name: "Cancel" });
    const glyph = await waitFor(() => {
      const svg = disc.querySelector("svg");
      if (!svg) throw new Error("Modal header icon has not loaded");
      return svg;
    });
    const ring = glyph.closest<HTMLElement>('[data-slot="icon"]')!;
    await waitFor(() => expect(managed.querySelector("svg")).not.toBeNull());
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);

    try {
      // classic carries the design-language dialog since 5.0
      for (const look of [null, ""]) {
        if (look === null) document.body.removeAttribute(attribute);
        else document.body.setAttribute(attribute, look);
        await expect(getComputedStyle(title).fontSize).toBe("20px");
        await expect(getComputedStyle(title).lineHeight).toBe("28px");
        await expect(getComputedStyle(title).fontWeight).toBe("700");
        await expect(getComputedStyle(disc).display).toBe("grid");
        await expect(disc.offsetWidth).toBe(40);
        await waitFor(() => expect(getComputedStyle(ring).borderTopWidth).toBe("0px"));
        await expect(getComputedStyle(glyph).width).toBe("20px");
        dialog.style.setProperty("--e500", "#102030");
        await expect(getComputedStyle(glyph.querySelector("path")!).fill).toBe("rgb(16, 32, 48)");
        await expect(getComputedStyle(disc).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
        await waitFor(() => expect(managed.offsetWidth).toBe(32));
        await expect(getComputedStyle(managed.querySelector("svg")!).width).toBe("18px");

        dialog.style.setProperty("--button-default-background-color", "initial");
        const expectedTint = document.createElement("span");
        expectedTint.hidden = true;
        expectedTint.style.backgroundColor = "color-mix(in srgb, var(--n500, light-dark(#506586, #b9c5d8)) 8%, transparent)";
        dialog.append(expectedTint);
        try {
          await waitFor(() => expect(getComputedStyle(negative).backgroundColor).toBe(getComputedStyle(expectedTint).backgroundColor));
          dialog.style.setProperty("--button-default-background-color", "#123456");
          await waitFor(() => expect(getComputedStyle(negative).backgroundColor).toBe("rgb(18, 52, 86)"));
        } finally {
          expectedTint.remove();
          dialog.style.removeProperty("--button-default-background-color");
          dialog.style.removeProperty("--e500");
        }
      }

      const icon = await waitFor(() => {
        const svg = managed.querySelector('svg');
        expect(svg).not.toBeNull();
        return svg!;
      });
      const readCloseGlyphs = () => [...dialog.querySelectorAll('[data-icon="close"] svg')].flatMap((glyph) => {
        if (!glyph.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [];
        const { x, y, width, height } = glyph.getBoundingClientRect();
        return width > 0 && height > 0 ? [{ x, y, width, height }] : [];
      });
      const positive = within(dialog).getByRole('button', { name: 'Remove' });
      const panel = managed.closest<HTMLElement>('.modal-content')!;
      for (const [look, baseline] of [
        [null, { x: 185.9375, y: 23, width: 18, height: 18 }],
        ['', { x: 185.9375, y: 23, width: 18, height: 18 }],
      ] as const) {
        if (look === null) document.body.removeAttribute(attribute);
        else document.body.setAttribute(attribute, look);
        expect(readCloseGlyphs()).toHaveLength(1);
        if (look === '') {
          await Promise.allSettled(panel.getAnimations({ subtree: true }).map(animation => animation.finished));
        }
        const box = panel.getBoundingClientRect();
        const { x, y, width, height } = icon.getBoundingClientRect();
        expect({ x: x - box.x, y: y - box.y, width, height }).toEqual(baseline);
        expect(within(dialog).queryByTestId('modal-close-header-cta_button')).not.toBeInTheDocument();
        expect(within(dialog).getAllByRole('button')).toEqual([managed, negative, positive]);
        expect(managed).toHaveAccessibleName('Close');
        managed.focus();
        await browserUserEvent.tab();
        expect(negative).toHaveFocus();
      }

      const checkDefault = () => {
        const wrapper = managed.closest<HTMLElement>('.modal-close-btn')!;
        const panelBox = panel.getBoundingClientRect();
        const buttonBox = managed.getBoundingClientRect();
        const { top, right } = getComputedStyle(wrapper);
        expect(readCloseGlyphs()).toEqual([expect.objectContaining({ width: 16, height: 16 })]);
        const [icon] = readCloseGlyphs();
        expect(buttonBox.top - panelBox.top - panel.clientTop).toBeCloseTo(parseFloat(top), 0);
        expect(panelBox.left + panel.clientLeft + panel.clientWidth - buttonBox.right).toBeCloseTo(parseFloat(right), 0);
        expect(icon.x + icon.width / 2).toBeCloseTo(buttonBox.x + buttonBox.width / 2, 0);
        expect(icon.y + icon.height / 2).toBeCloseTo(buttonBox.y + buttonBox.height / 2, 0);
      };
      const measure = () => readPresetStyles(() => {
        if (document.body.getAttribute(attribute) === 'default') checkDefault();
      });
      measure();
      const restoreTheme = withoutStorybookTheme();
      try {
        measure();
      } finally {
        restoreTheme();
      }
      document.body.setAttribute(attribute, 'default');
      managed.focus();
      await browserUserEvent.tab();
      expect(negative).toHaveFocus();
      expect(within(dialog).getAllByRole('button')).toEqual([managed, negative, positive]);

    } finally {
      dialog.style.removeProperty("--e500");
      dialog.style.removeProperty("--button-default-background-color");
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};

const closeOpacity = (legacy: boolean): StoryObj<typeof Modal> => ({
  args: { children: null },
  render: () => (
    <Modal fullscreen={false} onClose={() => {}} showCloseButton={!legacy}>
      <ModalHeader title="Close button styles" closeFn={legacy ? () => {} : undefined} hideCloseButtonOnMobile={false}>
        <button type="button">Content action</button>
      </ModalHeader>
    </Modal>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const close = canvas.getByTestId(legacy ? 'modal-close-header-cta_button' : 'modal-close-cta_button');
    const action = canvas.getByRole('button', { name: 'Content action' });
    await browserUserEvent.hover(action);
    action.focus();
    close.style.transition = 'none';
    const read = () => getComputedStyle(close).opacity;
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: '1', designLanguageDark: '1', defaultLookLight: '0.7', defaultLookDark: '0.7',
    });
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    try {
      await browserUserEvent.hover(close);
      await waitFor(() => expect(read()).toBe('1'));
      if (legacy) {
        for (const look of [null, '']) {
          if (look === null) document.body.removeAttribute('data-design-language');
          else document.body.setAttribute('data-design-language', look);
          expect(close.offsetWidth).toBe(32);
          expect(getComputedStyle(close).borderTopWidth).toBe('0px');
        }
        await browserUserEvent.tab();
        close.focus();
        expect(close).toHaveFocus();
        expect(getComputedStyle(close).outlineStyle).toBe('solid');
        expect(getComputedStyle(close).boxShadow).not.toBe('none');
      }
    } finally {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    }
  },
});

export const PresetCloseOpacity = closeOpacity(false);
export const PresetLegacyCloseOpacity = closeOpacity(true);


export const PresetMobileCloseFallback: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <Modal fullscreen={false} onClose={() => {}} hideCloseButtonOnMobile testId="mobile-close-dialog">
      <ModalHeader title="Mobile dialog" closeFn={() => {}} hideCloseButtonOnMobile={false} />
    </Modal>
  ),
  play: async ({ canvasElement }) => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    const { innerWidth, innerHeight } = window;
    const dialog = within(canvasElement).getByTestId('mobile-close-dialog');
    document.body.setAttribute(attribute, 'default');
    try {
      await browserPage.viewport(600, 800);
      await waitFor(() => {
        const header = within(dialog).getByTestId('modal-close-header-cta_button');
        expect(header).toBeVisible();
        expect(within(dialog).queryByTestId('modal-close-cta_button')).not.toBeInTheDocument();
        expect(within(dialog).getAllByRole('button')).toEqual([header]);
      });
      await browserPage.viewport(1200, 800);
      await waitFor(() => {
        const managed = within(dialog).getByTestId('modal-close-cta_button');
        expect(managed).toBeVisible();
        expect(within(dialog).queryByTestId('modal-close-header-cta_button')).not.toBeInTheDocument();
        expect(within(dialog).getAllByRole('button')).toEqual([managed]);
      });
    } finally {
      await browserPage.viewport(innerWidth, innerHeight);
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};


const closeCustomChrome = fn();

export const PresetCustomChromeClose: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <>
      <style>{'.custom-close-chrome > .modal-close-btn { display: none; }'}</style>
      <Modal
        fullscreen={false}
        modalContentClassName="custom-close-chrome"
        testId="custom-close-dialog"
        onClose={closeCustomChrome}
        showCloseButton={false}
        closeOnEsc={false}
        closeOnOutsideClick={false}
      >
        <ModalHeader title="Custom chrome" closeFn={closeCustomChrome} hideCloseButtonOnMobile={false} />
        <ModalFooter negative={{ text: "Keep open", cta: () => {} }} />
      </Modal>
    </>
  ),
  play: async ({ canvasElement }) => {
    const { body } = document;
    const attribute = 'data-design-language';
    const previous = body.getAttribute(attribute);
    closeCustomChrome.mockClear();
    body.setAttribute(attribute, 'default');
    try {
      const dialog = within(canvasElement).getByTestId('custom-close-dialog');
      const header = within(dialog).getByTestId('modal-close-header-cta_button');
      const action = within(dialog).getByRole('button', { name: 'Keep open' });
      await expect(header).toBeVisible();
      expect(within(dialog).queryByTestId('modal-close-cta_button')).not.toBeInTheDocument();
      expect(within(dialog).getAllByRole('button')).toEqual([header, action]);
      action.focus();
      await browserUserEvent.tab({ shift: true });
      expect(header).toHaveFocus();
      await browserUserEvent.keyboard('{Enter}');
      expect(closeCustomChrome).toHaveBeenCalledTimes(1);
    } finally {
      if (previous === null) body.removeAttribute(attribute);
      else body.setAttribute(attribute, previous);
    }
  },
};

const closeCssHidden = fn();

export const CssHiddenManagedClose: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <>
      <style>{'.own-chrome > .modal-close-btn { display: none; }'}</style>
      <Modal
        fullscreen={false}
        modalContentClassName="own-chrome"
        testId="css-hidden-close-dialog"
        onClose={closeCssHidden}
        closeOnEsc={false}
        closeOnOutsideClick={false}
      >
        <ModalHeader title="Own chrome" closeFn={closeCssHidden} />
      </Modal>
    </>
  ),
  play: async ({ canvasElement }) => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    const dialog = within(canvasElement).getByTestId('css-hidden-close-dialog');
    const panel = dialog.querySelector('.modal-content')!;
    const controls = within(dialog);
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    closeCssHidden.mockClear();
    try {
      for (const [index, look] of [null, '', 'default'].entries()) {
        if (look === null) document.body.removeAttribute(attribute);
        else document.body.setAttribute(attribute, look);
        const header = await controls.findByRole('button', { name: 'Close' });
        expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([header]);
        expect(header).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
        const managed = controls.getByTestId('modal-close-cta_button');
        await expect(managed).not.toBeVisible();
        header.focus();
        await browserUserEvent.keyboard('{Enter}');
        expect(closeCssHidden).toHaveBeenCalledTimes(index + 1);

        panel.classList.remove('own-chrome');
        await waitFor(() => {
          expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([managed]);
        });
        panel.classList.add('own-chrome');
        await waitFor(() => {
          expect(controls.getByRole('button', { name: 'Close' })).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
        });
      }
      await browserPage.viewport(768, viewport.height);
      const mobileClose = await controls.findByRole('button', { name: 'Close' });
      await expect(mobileClose).toBeVisible();
      expect(mobileClose).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
    } finally {
      await browserPage.viewport(viewport.width, viewport.height);
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};

const closeLateCss = fn();

export const LateCssHiddenManagedClose: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <React.StrictMode>
      <style>{'.late-close-chrome > .modal-close-btn button { transition: none; }'}</style>
      <Modal
        fullscreen={false}
        modalContentClassName="late-close-chrome"
        testId="late-css-close-dialog"
        onClose={closeLateCss}
        closeOnEsc={false}
        closeOnOutsideClick={false}
      >
        <ModalHeader title="Late close chrome" closeFn={closeLateCss} />
        <button type="button">Panel action</button>
      </Modal>
    </React.StrictMode>
  ),
  play: async ({ canvasElement }) => {
    const controls = within(within(canvasElement).getByTestId('late-css-close-dialog'));
    const managed = controls.getByRole('button', { name: 'Close' });
    const panelAction = controls.getByRole('button', { name: 'Panel action' });
    closeLateCss.mockClear();
    await new Promise<void>(resolve => {
      const resize = new ResizeObserver(() => {
        resize.disconnect();
        resolve();
      });
      resize.observe(managed);
    });

    for (const [index, activate] of [
      () => panelAction.focus(),
      () => browserUserEvent.click(controls.getByText('Late close chrome')),
      () => browserUserEvent.keyboard('{ArrowRight}'),
    ].entries()) {
      if (index === 2) panelAction.focus();
      else panelAction.blur();
      const bounds = managed.getBoundingClientRect();
      const sheet = document.createElement('style');
      sheet.textContent = '.late-close-chrome > .modal-close-btn button { visibility: hidden; }';
      document.head.append(sheet);
      try {
        expect(getComputedStyle(managed).visibility).toBe('hidden');
        expect(managed.getBoundingClientRect().toJSON()).toEqual(bounds.toJSON());
        expect(controls.queryByRole('button', { name: 'Close' })).toBeNull();
        await activate();
        const header = await controls.findByRole('button', { name: 'Close' });
        expect(header).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
        expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([header]);
        header.focus();
        await browserUserEvent.keyboard('{Enter}');
        expect(closeLateCss).toHaveBeenCalledTimes(index + 1);
      } finally {
        sheet.remove();
      }
      panelAction.focus();
      await waitFor(() => {
        expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([managed]);
      });
    }

    for (const [event, css] of [
      ['transitionend', 'transition: visibility 40ms linear; visibility: hidden;'],
      ['animationend', 'animation: late-close-hide 40ms linear forwards;'],
    ] as const) {
      panelAction.blur();
      const ended = fn();
      managed.addEventListener(event, ended, { once: true });
      const sheet = document.createElement('style');
      sheet.textContent = `
        @keyframes late-close-hide { from { visibility: visible; } to { visibility: hidden; } }
        .late-close-chrome > .modal-close-btn button[data-slot="button"] { ${css} }
      `;
      document.head.append(sheet);
      try {
        await waitFor(() => expect(ended).toHaveBeenCalledOnce());
        const header = await controls.findByRole('button', { name: 'Close' });
        expect(header).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
        expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([header]);
      } finally {
        sheet.remove();
        managed.removeEventListener(event, ended);
      }
      panelAction.focus();
      await waitFor(() => {
        expect(controls.getAllByRole('button', { name: 'Close' })).toEqual([managed]);
      });
    }
  },
};
