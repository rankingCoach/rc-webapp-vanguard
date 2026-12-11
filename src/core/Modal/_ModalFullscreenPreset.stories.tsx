import React from "react";
import { StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";
import { Modal } from "./Modal";
import { ModalBody } from "./ModalBody/ModalBody";
import { ModalFooter } from "./ModalFooter/ModalFooter";
import { ModalHeader } from "./Modalheader/ModalHeader";

export default { title: "Vanguard/Modal/Fullscreen preset", component: Modal };

export const FullscreenPreset: StoryObj<typeof Modal> = {
  args: { children: null },
  render: () => (
    <>
      <Modal fullscreen testId="fullscreen-dialog" outerContent={<span />}>
        <ModalHeader title="Edit details" />
        <ModalBody padding="24px 24px">Fullscreen dialog body</ModalBody>
        <ModalFooter padding={28} positive={{ text: "Save", cta: () => {} }} negative={{ text: "Cancel", cta: () => {} }} />
      </Modal>
      <Modal fullscreen={false} testId="standard-dialog">
        <ModalBody padding={24}>Standard dialog body</ModalBody>
      </Modal>
      <Modal fullscreen={false} testId="custom-body-dialog">
        <ModalBody padding={12}>Custom body padding</ModalBody>
      </Modal>
      <div data-slot="confirm-modal">
        <Modal fullscreen testId="excluded-dialog">
          <ModalBody padding={24}>Confirmation dialog body</ModalBody>
        </Modal>
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fullscreen = canvas.getByTestId("fullscreen-dialog");
    const panel = fullscreen.querySelector<HTMLElement>(".modal-content")!;
    const header = fullscreen.querySelector<HTMLElement>(".modal-header")!;
    const body = fullscreen.querySelector<HTMLElement>(".modal-body")!;
    const footer = fullscreen.querySelector<HTMLElement>(".modal-footer")!;
    const actions = footer.querySelector<HTMLElement>(".modal-footer-buttons")!;
    const buttons = Array.from(actions.querySelectorAll("button"));
    const bodyOf = (id: string) => canvas.getByTestId(id).querySelector<HTMLElement>(".modal-body")!;
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);
    panel.style.setProperty("--fn-bg-surface", "initial");

    try {
      await expect(getComputedStyle(header).padding).toBe("32px 18px 0px");
      await expect(getComputedStyle(body).padding).toBe("24px");
      await expect(getComputedStyle(footer).padding).toBe("28px");
      await expect(getComputedStyle(footer).backdropFilter).toBe("blur(5px)");
      await expect(getComputedStyle(actions).flexDirection).toBe("row");
      await expect(getComputedStyle(bodyOf("standard-dialog")).padding).toBe("24px");

      document.body.setAttribute(attribute, "");
      await expect(getComputedStyle(header).padding).toBe("24px 16px 0px");
      await expect(getComputedStyle(body).padding).toBe("0px 16px 160px");
      await expect(getComputedStyle(footer).padding).toBe("12px 16px");
      await expect(getComputedStyle(footer).borderTopWidth).toBe("1px");
      await expect(getComputedStyle(footer).backdropFilter).toBe("none");
      await expect(getComputedStyle(panel).backgroundColor).toBe("rgb(255, 255, 255)");
      await expect(getComputedStyle(footer).backgroundColor).toBe("rgb(255, 255, 255)");
      panel.style.setProperty("--fn-bg-surface", "#add8e6");
      await expect(getComputedStyle(panel).backgroundColor).toBe("rgb(173, 216, 230)");
      await expect(getComputedStyle(footer).backgroundColor).toBe("rgb(173, 216, 230)");
      await expect(getComputedStyle(actions).flexDirection).toBe("column-reverse");
      await waitFor(() => {
        expect(buttons.map((button) => [button.offsetWidth, button.offsetHeight])).toEqual([
          [actions.clientWidth, 48], [actions.clientWidth, 48],
        ]);
      });
      await expect(getComputedStyle(bodyOf("standard-dialog")).padding).toBe("0px 24px");
      await expect(getComputedStyle(bodyOf("custom-body-dialog")).padding).toBe("12px");
      await expect(getComputedStyle(bodyOf("excluded-dialog")).padding).toBe("24px");
    } finally {
      panel.style.removeProperty("--fn-bg-surface");
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};
