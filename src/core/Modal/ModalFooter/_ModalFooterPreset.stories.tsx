import React from "react";
import { StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";
import { Modal } from "../Modal";
import { ModalFooter } from "./ModalFooter";

export default { title: "Vanguard/Modal/ModalFooter presets", component: ModalFooter };

const FooterPreset: StoryObj<typeof ModalFooter> = {
  render: () => (
    <>
      <Modal fullscreen={false} outerContent={<span />} testId="preset-footer-dialog">
        <ModalFooter
          showTopBorder
          buttonsPosition="between"
          negative={{ text: "Cancel", cta: () => {} }}
          positive={{ text: "Continue", cta: () => {} }}
        />
      </Modal>
      <Modal fullscreen={false} testId="custom-inset-dialog">
        <ModalFooter padding={12}>Custom footer</ModalFooter>
      </Modal>
      <div className="modal-fullscreen" data-testid="fullscreen-footer">
        <ModalFooter>Fullscreen footer</ModalFooter>
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dialog = canvas.getByTestId("preset-footer-dialog");
    const footer = dialog.querySelector<HTMLElement>(".modal-footer")!;
    const row = footer.querySelector<HTMLElement>(".modal-footer-buttons")!;
    const group = footer.querySelector<HTMLElement>(".modal-footer-group")!;
    const customFooter = canvas.getByTestId("custom-inset-dialog").querySelector<HTMLElement>(".modal-footer")!;
    const fullscreenFooter = canvas.getByTestId("fullscreen-footer").querySelector<HTMLElement>(".modal-footer")!;
    const buttons = Array.from(row.querySelectorAll("button"));
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    const phone = window.innerWidth <= 767;
    document.body.removeAttribute(attribute);

    try {
      await expect(getComputedStyle(footer).padding).toBe("16px 32px 32px");
      await expect(getComputedStyle(footer).borderTopWidth).toBe("1px");
      await expect(getComputedStyle(row).justifyContent).toBe("space-between");
      await expect(getComputedStyle(group).gap).toBe("16px");
      await expect(getComputedStyle(fullscreenFooter).boxShadow).not.toBe("none");
      await expect(buttons.map((button) => button.offsetHeight)).toEqual(phone ? [40, 40] : [48, 48]);

      document.body.setAttribute(attribute, "");
      await expect(getComputedStyle(footer).padding).toBe("8px 24px 24px");
      await expect(getComputedStyle(customFooter).padding).toBe("12px");
      await expect(getComputedStyle(footer).borderTopWidth).toBe("0px");
      await expect(getComputedStyle(fullscreenFooter).boxShadow).toBe("none");
      await expect(getComputedStyle(row).justifyContent).toBe("flex-end");
      await expect(getComputedStyle(row).gap).toBe("8px");
      await expect(getComputedStyle(group).gap).toBe("8px");
      await waitFor(() => expect(buttons.map((button) => button.offsetHeight)).toEqual(phone ? [48, 48] : [40, 40]));

      if (phone) {
        await expect(getComputedStyle(group).flexDirection).toBe("column-reverse");
        await expect(buttons.map((button) => button.offsetWidth)).toEqual([row.clientWidth, row.clientWidth]);
      }
    } finally {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};

export const FooterPresetDesktop: StoryObj<typeof ModalFooter> = FooterPreset;
export const FooterPresetPhone: StoryObj<typeof ModalFooter> = {
  ...FooterPreset,
  parameters: {
    viewport: {
      options: { phone: { name: "Phone", styles: { width: "375px", height: "812px" } } },
    },
  },
  globals: { viewport: { value: "phone", isRotated: false } },
};
