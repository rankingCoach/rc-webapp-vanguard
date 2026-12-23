import React from "react";
import { StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";
import { Loader } from "../../Loader/Loader";
import { LoadingModal } from "./LoadingModal";

export default { title: "Vanguard/LoadingModal/Presets", component: LoadingModal };

export const LoadingPreset: StoryObj<typeof LoadingModal> = {
  args: { close: () => {} },
  render: ({ close }) => (
    <>
      <Loader loading testId="loading-overlay" />
      <LoadingModal close={close} fullscreen={false} testId="gif-dialog" title="Working" />
      <LoadingModal close={close} fullscreen={false} testId="orb-dialog" loadingAnimation="ai" maxWidth="320px" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const overlay = canvas.getByTestId("loading-overlay");
    const veil = overlay.querySelector<HTMLElement>('[data-slot="loader"]')!;
    const disc = veil.querySelector<HTMLElement>(".uil-ring-css")!;
    const overlayRing = disc.firstElementChild as HTMLElement;
    const dialog = canvas.getByTestId("gif-dialog");
    const panel = dialog.querySelector<HTMLElement>(".modal-content")!;
    const body = dialog.querySelector<HTMLElement>(".modal-body")!;
    const gif = dialog.querySelector("img")!;
    const dialogRing = gif.parentElement!;
    const title = within(dialog).getByText("Working");
    const message = within(dialog).getByText("Loading...");
    const ai = canvas.getByTestId("orb-dialog");
    const aiPanel = ai.querySelector<HTMLElement>(".modal-content")!;
    const orb = ai.querySelector<HTMLElement>('[data-slot="ai-orb"]')!;
    const attribute = "data-design-language";
    const previous = document.body.getAttribute(attribute);
    document.body.removeAttribute(attribute);
    // the full-screen loader has one look in classic and under the empty attribute
    const expectOverlay = async () => {
      await expect(getComputedStyle(disc).width).toBe("64px");
      await expect(getComputedStyle(overlayRing).width).toBe("28px");
      await expect(getComputedStyle(overlayRing).borderTopWidth).toBe("3px");
      await expect(getComputedStyle(veil).backdropFilter).toBe("blur(2px)");
      await expect(getComputedStyle(veil).animationDuration).toBe("0.2s");
      await expect(getComputedStyle(veil).animationDelay).toBe("0.15s");
      await expect(veil.getAnimations()).toHaveLength(1);
      await expect(getComputedStyle(veil).position).toBe("fixed");
      await expect(getComputedStyle(veil).pointerEvents).toBe("auto");
    };

    try {
      await expectOverlay();
      await expect(panel.style.maxWidth).toBe("");
      await expect(getComputedStyle(aiPanel).maxWidth).toBe("320px");
      await expect(getComputedStyle(gif).display).not.toBe("none");
      await expect(getComputedStyle(orb).display).not.toBe("none");

      document.body.setAttribute(attribute, "");
      await expectOverlay();
      // the dialog keeps its animated picture outside the default look
      await expect(getComputedStyle(gif).display).not.toBe("none");
      await expect(getComputedStyle(dialogRing).borderTopWidth).toBe("0px");
      await expect(panel.getBoundingClientRect().width).toBe(Math.min(672, window.innerWidth));

      await expect(aiPanel.getBoundingClientRect().width).toBe(320);

      document.body.setAttribute(attribute, "default");
      await waitFor(() => expect(getComputedStyle(panel).maxWidth).toBe("512px"));
      await expect(getComputedStyle(aiPanel).maxWidth).toBe("320px");
      await expect(getComputedStyle(body).padding).toBe("32px 24px");
      await expect(getComputedStyle(body).gap).toBe("12px");
      await expect(getComputedStyle(gif).display).toBe("none");
      await expect(getComputedStyle(dialogRing).width).toBe("40px");
      await expect(getComputedStyle(dialogRing).borderTopWidth).toBe("4px");
      await expect(getComputedStyle(dialogRing).animationDuration).toBe("1s");
      await expect(dialogRing.getAnimations()).toHaveLength(1);
      await expect(getComputedStyle(title).fontSize).toBe("18px");
      await expect(getComputedStyle(title).fontWeight).toBe("600");
      await expect(getComputedStyle(message).fontSize).toBe("14px");
      await expect(getComputedStyle(orb).display).not.toBe("none");
      await expect(getComputedStyle(orb.parentElement!).borderTopWidth).toBe("0px");
    } finally {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
};
