import React from "react";
import { StoryObj } from "@storybook/react";
import { expect, within } from "storybook/test";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { Text } from "@vanguard/Text/Text";
import { Modal } from "../Modal";
import { ModalHeader } from "./ModalHeader";

export default {
  ...SbDecorator({ title: "Vanguard/Modal/ModalHeader presets", component: ModalHeader }),
  title: "Vanguard/Modal/ModalHeader presets",
  component: ModalHeader,
};

export const HeaderPresetSpacing: StoryObj<typeof ModalHeader> = {
  parameters: {
    viewport: {
      options: { phone: { name: "Phone", styles: { width: "375px", height: "812px" } } },
    },
  },
  globals: { viewport: { value: "phone", isRotated: false } },
  render: () => (
    <>
      <Modal fullscreen={false} testId="legacy-close-modal">
        <ModalHeader type="danger" title="Warning" closeFn={() => {}} hideCloseButtonOnMobile={false} />
      </Modal>
      <Modal fullscreen={false} testId="managed-close-modal" outerContent={<span />} onClose={() => {}} hideCloseButtonOnMobile={false}>
        <ModalHeader>
          <Text>Custom title</Text>
        </ModalHeader>
      </Modal>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const legacy = canvas.getByTestId("legacy-close-modal");
    const managed = canvas.getByTestId("managed-close-modal");
    const legacyHeader = legacy.querySelector<HTMLElement>(".modal-header")!;
    const managedHeader = managed.querySelector<HTMLElement>(".modal-header")!;
    const emptyTitle = managedHeader.querySelector<HTMLElement>(".modal-header-title-container > .rc-text:empty")!;
    const wrappedPanel = managed.querySelector<HTMLElement>(".modal-content-wrapper")!;
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);

    try {
      await expect(getComputedStyle(legacyHeader).borderTopWidth).toBe("2px");
      await expect(getComputedStyle(legacyHeader).textAlign).toBe("center");
      await expect(getComputedStyle(managedHeader).paddingRight).toBe("18px");
      await expect(getComputedStyle(emptyTitle).display).toBe("block");
      await expect(getComputedStyle(managed).padding).toBe("100px 16px");

      document.body.setAttribute(attribute, "");
      await expect(getComputedStyle(legacyHeader).borderTopWidth).toBe("0px");
      await expect(getComputedStyle(legacyHeader).textAlign).toBe("left");
      await expect(getComputedStyle(legacyHeader).paddingRight).toBe("64px");
      await expect(getComputedStyle(managedHeader).paddingRight).toBe("64px");
      await expect(getComputedStyle(emptyTitle).display).toBe("none");
      await expect(getComputedStyle(managed).padding).toBe("16px");
      await expect(wrappedPanel.getBoundingClientRect().width).toBe(managed.clientWidth - 32);
    } finally {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};
