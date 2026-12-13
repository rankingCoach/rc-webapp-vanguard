import React from "react";
import { act, render as rtlRender, RenderOptions, RenderResult, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EnhancedStore } from "@reduxjs/toolkit";
import { expect, vi } from "vitest";
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from "../src/helpers/is-design-language";
import { MODAL_CLOSE_TIMEOUT } from "../src/test-utils/timings";
import { GlobalTestWrapper } from "../src/test-utils/vitest.setup";

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  customStore?: EnhancedStore;
}

const render = (
  ui: React.ReactElement,
  options?: CustomRenderOptions,
  store?: EnhancedStore
): RenderResult => {
  const { customStore, ...renderOptions } = options || {};
  const storeToUse = store || customStore;

  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <GlobalTestWrapper customStore={storeToUse}>
      {children}
    </GlobalTestWrapper>
  );

  return rtlRender(ui, { wrapper: Wrapper, ...renderOptions });
};

// rc-webapp test-utils helpers (same names and behaviour), so specs ported from rc-webapp need no local copies.
export const wait = (time = 0) => act(() => new Promise((r) => setTimeout(r, time)));

export const fireClickEvent = async (target: HTMLElement) => {
  const user = userEvent.setup();
  await user.click(target);
};

export const closeModal = async (isPositive = false) => {
  const testId = isPositive ? "modal-positive-cta" : "modal-negative-cta";
  await fireClickEvent(screen.getByTestId(testId));
  await wait(MODAL_CLOSE_TIMEOUT);
};

export const expectError = (assert: () => RenderResult, err: string) => {
  const errConsole = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(assert).toThrow(err);
  } finally {
    errConsole.mockRestore();
  }
};

/**
 * D10: renders with the design-language body attribute on or off (what `useHasDesignLanguageAttribute` from
 * `@helpers/is-design-language` reads). Components with a design-language branch spec both states. The setup file
 * removes the attribute after every test.
 */
export const renderWithDesignLanguage = (
  isOn: boolean,
  ui: React.ReactElement,
  options?: CustomRenderOptions,
  store?: EnhancedStore
): RenderResult => {
  document.body.toggleAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, isOn);
  return render(ui, options, store);
};

// Re-export everything
export * from "@testing-library/react";
export { render };

// Export screen as appScreen for compatibility
export { screen as appScreen } from "@testing-library/react";
