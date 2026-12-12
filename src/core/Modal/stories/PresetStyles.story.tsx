import React from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { Modal } from "../Modal";
import { ModalBody } from "../ModalBody/ModalBody";
import { ModalHeader } from "../Modalheader/ModalHeader";
import { ModalService } from "../ModalService";
import { Story, closeAllModals } from "./_Modal.default";

export const PresetStyles: Story = {
  args: {},
  render: () => {
    const open = (bottom: boolean, wrapped: boolean, headerOnly = false) => {
      ModalService.open(
        <Modal
          fullscreen={false}
          modalPosition={bottom ? "bottom" : "center"}
          outerContent={wrapped ? <span /> : undefined}
          onClose={() => {}}
          showCloseButton={!headerOnly}
          hideCloseButtonOnMobile={false}
          testId={bottom ? (wrapped ? "preset-wrapped-bottom-modal" : "preset-bottom-modal") : "preset-modal"}
        >
          <ModalHeader title="Dialog title" closeFn={() => {}} hideCloseButtonOnMobile={false} />
          <ModalBody>Dialog body</ModalBody>
        </Modal>,
      );
    };

    return (
      <>
        <button onClick={() => open(false, true)}>Open wrapped dialog</button>
        <button onClick={() => open(false, true, true)}>Open header-only dialog</button>
        <button onClick={() => open(true, false)}>Open bottom dialog</button>
        <button onClick={() => open(true, true)}>Open wrapped bottom dialog</button>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);

    try {
      await userEvent.click(canvas.getByRole("button", { name: "Open wrapped dialog" }));
      const modal = await screen.findByTestId("preset-modal");
      const panel = modal.querySelector<HTMLElement>(".modal-content")!;
      const veil = modal.closest<HTMLElement>(".modalRoot")!;
      const header = within(modal);
      const headerStyle = () => getComputedStyle(panel.querySelector<HTMLElement>(".modal-header")!);
      const bodyStyle = () => getComputedStyle(panel.querySelector<HTMLElement>(".modal-body")!);
      const titleStyle = () => getComputedStyle(panel.querySelector<HTMLElement>(".modal-header-title-container")!);
      const managedClose = getComputedStyle(header.getByTestId("modal-close-cta").closest(".modal-close-btn")!);
      const classicVeil = getComputedStyle(veil).backgroundColor;
      const classicShadow = getComputedStyle(panel).boxShadow;

      await expect(getComputedStyle(panel).borderRadius).toBe("8px");
      await expect(headerStyle().padding).toBe("32px 18px 0px");
      await expect(bodyStyle().padding).toBe("0px 32px");
      await expect(titleStyle().gap).toBe("16px");
      await expect([managedClose.top, managedClose.right]).toEqual([
        "8px", "8px",
      ]);

      document.body.setAttribute(attribute, "");
      await expect(getComputedStyle(panel).borderRadius).toBe("24px");
      await expect(getComputedStyle(panel).borderWidth).toBe("0px");
      await expect(getComputedStyle(panel).boxShadow).not.toBe(classicShadow);
      const expectedVeil = document.createElement("span");
      expectedVeil.hidden = true;
      expectedVeil.style.backgroundColor = "color-mix(in srgb, var(--fn-shadow) 38%, transparent)";
      veil.append(expectedVeil);
      try {
        await expect(getComputedStyle(veil).backgroundColor).toBe(getComputedStyle(expectedVeil).backgroundColor);
        veil.style.setProperty("--fn-shadow", "#102030");
        await expect(getComputedStyle(veil).backgroundColor).toBe(getComputedStyle(expectedVeil).backgroundColor);
        veil.style.setProperty("--fn-shadow", "initial");
        expectedVeil.style.backgroundColor = "color-mix(in srgb, #263349 38%, transparent)";
        await expect(getComputedStyle(veil).backgroundColor).toBe(getComputedStyle(expectedVeil).backgroundColor);
      } finally {
        veil.style.removeProperty("--fn-shadow");
        expectedVeil.remove();
      }
      await expect(getComputedStyle(veil).backgroundColor).not.toBe(classicVeil);
      await expect(headerStyle().padding).toBe("24px 64px 0px 24px");
      await expect(bodyStyle().padding).toBe("0px 24px");
      await expect(titleStyle().alignItems).toBe("flex-start");
      await expect(titleStyle().gap).toBe("12px");
      await waitFor(() =>
        expect([managedClose.top, managedClose.right]).toEqual([
          "16px", "16px",
        ]),
      );

      await closeAllModals();
      document.body.removeAttribute(attribute);
      await userEvent.click(canvas.getByRole('button', { name: 'Open header-only dialog' }));
      const headerOnly = within(await screen.findByTestId('preset-modal'));
      const headerClose = getComputedStyle(headerOnly.getByTestId('modal-close-header-cta_button'));
      expect([headerClose.top, headerClose.right]).toEqual(['8px', '8px']);
      document.body.setAttribute(attribute, '');
      await waitFor(() => expect([headerClose.top, headerClose.right]).toEqual(['16px', '16px']));

      await closeAllModals();
      await userEvent.click(canvas.getByRole("button", { name: "Open bottom dialog" }));
      const bottomModal = await screen.findByTestId("preset-bottom-modal");
      const bottomPanel = bottomModal.querySelector<HTMLElement>(".modal-content")!;
      await expect(getComputedStyle(bottomPanel).borderRadius).toBe("24px 24px 0px 0px");

      await closeAllModals();
      document.body.removeAttribute(attribute);
      await userEvent.click(canvas.getByRole("button", { name: "Open wrapped bottom dialog" }));
      const wrappedBottomModal = await screen.findByTestId("preset-wrapped-bottom-modal");
      const wrappedPanel = wrappedBottomModal.querySelector<HTMLElement>(".modal-content-wrapper > .modal-content")!;
      await expect(getComputedStyle(wrappedPanel).borderRadius).toBe("8px 8px 0px 0px");
      document.body.setAttribute(attribute, "");
      await expect(getComputedStyle(wrappedPanel).borderRadius).toBe("24px 24px 0px 0px");
    } finally {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
      await closeAllModals();
    }
  },
};
