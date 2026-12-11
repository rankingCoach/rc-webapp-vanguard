import React from "react";
import { StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";
import { deviceService } from "@services/device.service";
import { EditModal } from "../CustomModals/EditModal/EditModal";
import { VanguardThemeProvider } from "../VanguardThemeProvider/VanguardThemeProvider";
import { AcceptModal } from "./AcceptModal/AcceptModal";
import { ConfirmModal } from "./ConfirmModal/ConfirmModal";
import { ErrorModal } from "./ErrorModal/ErrorModal";
import { SuccessModal } from "./SuccessModal/SuccessModal";

export default { title: "Vanguard/Standard modals/Presets", component: ConfirmModal };

export const StandardModalPreset: StoryObj<typeof ConfirmModal> = {
  args: { close: () => {} },
  parameters: {
    viewport: {
      options: { desktop: { name: "Desktop", styles: { width: "1280px", height: "900px" } } },
    },
  },
  globals: { viewport: { value: "desktop", isRotated: false } },
  beforeEach: () => {
    const previous = deviceService.clientWidth;
    deviceService.clientWidth = 1280;
    return () => { deviceService.clientWidth = previous; };
  },
  render: ({ close }) => (
    <>
      <ConfirmModal close={close} headerType="danger" title="Confirm" message="Confirm message" />
      <AcceptModal close={close} title="Accept" message="Accept message" />
      <SuccessModal
        fullscreen
        close={close}
        title="Success"
        message="Success message"
        ctaPositive={{ text: "Done", cta: () => {} }}
        testId="preset-success-dialog"
      />
      <ErrorModal
        fullscreen={false}
        close={close}
        title="Error"
        message="Error message"
        errorCodes={["EXAMPLE_CODE"]}
        ctaPositive={{ text: "Dismiss", cta: () => {} }}
        source="storybook"
        testId="preset-error-dialog"
      />
      <EditModal
        title="Edit"
        testId="preset-edit-dialog"
        close={close}
        savable
        savingInProgress={false}
        saveCallback={() => {}}
        cancelCallback={() => {}}
      >
        <div data-testid="preset-edit-fields">Edit fields</div>
      </EditModal>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const confirm = canvasElement.querySelector<HTMLElement>('[data-slot="confirm-modal"] .rc-modal')!;
    const accept = canvasElement.querySelector<HTMLElement>('[data-slot="accept-modal"] .rc-modal')!;
    const success = canvas.getByTestId("preset-success-dialog");
    const error = canvas.getByTestId("preset-error-dialog");
    const panelOf = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>(".modal-content")!;
    const errorGif = error.querySelector<HTMLImageElement>(".modal-body img")!;
    const confirmMessage = within(confirm).getByText("Confirm message");
    const acceptMessage = within(accept).getByText("Accept message");
    const errorMessage = within(error).getByText("Error message");
    const errorCodes = within(error).getByText("EXAMPLE_CODE");
    const dangerAction = within(confirm).getByRole("button", { name: "Yes" });
    const errorAction = within(error).getByRole("button", { name: "Dismiss" });
    const editFields = canvas.getByTestId("preset-edit-fields");
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);
    confirm.style.setProperty("--e500", "#9c0000");
    error.style.setProperty("--e500", "#9c0000");

    try {
      await expect(panelOf(confirm).offsetWidth).toBe(672);
      await expect(getComputedStyle(confirmMessage).textAlign).toBe("center");
      await expect(success).toHaveClass("modal-fullscreen");
      await expect(panelOf(error).offsetWidth).toBe(600);
      await expect(getComputedStyle(errorGif).display).not.toBe("none");
      await expect(getComputedStyle(errorMessage).fontWeight).toBe("500");
      await expect(getComputedStyle(editFields).padding).toBe("16px 32px");
      await expect(getComputedStyle(dangerAction).backgroundColor).not.toBe("rgb(156, 0, 0)");

      document.body.setAttribute(attribute, "");
      await waitFor(() => expect(panelOf(confirm).offsetWidth).toBe(480));
      await expect(panelOf(accept).offsetWidth).toBe(480);
      await expect(success).not.toHaveClass("modal-fullscreen");
      await expect(panelOf(success).offsetWidth).toBe(480);
      await expect(getComputedStyle(success).alignItems).toBe("center");
      await expect(getComputedStyle(success.querySelector<HTMLElement>(".modal-footer")!).position).toBe("static");
      await expect(getComputedStyle(confirmMessage).fontSize).toBe("14px");
      await expect(getComputedStyle(acceptMessage).textAlign).toBe("left");
      await waitFor(() => expect(getComputedStyle(dangerAction).backgroundColor).toBe("rgb(156, 0, 0)"));
      await expect(getComputedStyle(errorAction).backgroundColor).not.toBe("rgb(156, 0, 0)");
      await expect(panelOf(error).offsetWidth).toBe(480);
      await expect(getComputedStyle(errorGif).display).toBe("none");
      await expect(getComputedStyle(errorMessage).fontSize).toBe("14px");
      await expect(getComputedStyle(errorMessage).fontWeight).toBe("400");
      await expect(getComputedStyle(errorMessage).textAlign).toBe("left");
      await expect(getComputedStyle(errorCodes).fontSize).toBe("12px");
      await expect(getComputedStyle(errorCodes).marginTop).toBe("8px");
      await expect(getComputedStyle(editFields).padding).toBe("0px");
    } finally {
      confirm.style.removeProperty("--e500");
      error.style.removeProperty("--e500");
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};

export const ClassicDangerOptIn: StoryObj<typeof ConfirmModal> = {
  args: { close: () => {} },
  render: ({ close }) => (
    <VanguardThemeProvider config={{ preset: "classic", behaviour: { "confirmModal.dangerSolid": true } }}>
      <ConfirmModal close={close} headerType="danger" title="Confirm" message="Confirm a destructive action" />
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement }) => {
    const dialog = canvasElement.querySelector<HTMLElement>('[data-slot="confirm-modal"] .rc-modal')!;
    const action = within(dialog).getByRole("button", { name: "Yes" });
    dialog.style.setProperty("--e500", "initial");
    try {
      await expect(document.body).not.toHaveAttribute("data-design-language");
      await expect(getComputedStyle(action).backgroundColor).toBe("rgb(244, 64, 52)");
    } finally {
      dialog.style.removeProperty("--e500");
    }
  },
};
