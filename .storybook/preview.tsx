import type { Preview } from "@storybook/react-vite";
import "./theming.css";
// The design-language tokens (default preset) on body[data-design-language], as the library ships them: DL stories need no local copy.
import "../src/vanguard-config/vanguard-tokens.generated.css";
// D15: MUI-ported CSS, kept as the last stylesheet in <head> like the builds append it last to vanguard.css.
import "../src/styles/mui-compat.scss";
import { keepMuiCompatLast } from "../src/styles/keep-mui-compat-last";
import { applyStoryColorScheme } from "./story-color-scheme";
import { applyHostTheme, DEFAULT_HOST_THEME, hostThemeToolbarItems } from "./rc-host-theme";

// rc-webapp co-brand themes (scripts/refresh-rc-themes.mjs); applied only when picked in the Host theme toolbar.
const rcThemeCss = import.meta.glob<string>("./rc-themes/*.css", { query: "?raw", import: "default", eager: true });
import React, { useEffect } from "react";
import { ModalService } from "../src/core/Modal/ModalService";

keepMuiCompatLast();

// Global modal cleanup function
const closeAllModals = async () => {
  ModalService.closeLoadingModal();
  ModalService.closeConfirmModal();
  ModalService.closeErrorModal();
  // Small delay to ensure cleanup
  await new Promise((resolve) => setTimeout(resolve, 100));
};

// Wrapper component that handles modal cleanup
const ModalCleanupWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    // Close all modals when component mounts (before each story)
    closeAllModals();
  }, []);

  return (
    <div
      className={"react-container"}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div id="modal-root"></div>
      {children}
    </div>
  );
};
const preview: Preview = {
  parameters: {
    docs: {
      toc: true, // 👈 Enables the table of contents
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    // Canvas background is driven by the Theme toggle (var(--fn-bg)),
    // so disable the separate Backgrounds addon control to avoid confusion.
    backgrounds: { disable: true },
  },
  globalTypes: {
    theme: {
      description: "Color scheme (overrides OS preference for light-dark())",
      defaultValue: "light",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
        ],
        dynamicTitle: true,
      },
    },
    hostTheme: {
      description: "Host co-brand theme (rc-webapp). Stock Storybook is the default every story test runs with.",
      defaultValue: DEFAULT_HOST_THEME,
      toolbar: { title: "Host theme", icon: "paintbrush", items: hostThemeToolbarItems, dynamicTitle: true },
    },
  },
  decorators: [
    (Story: any, context: any) => {
      const theme = context.globals.theme;
      const hostTheme = context.globals.hostTheme ?? DEFAULT_HOST_THEME;
      useEffect(() => {
        applyHostTheme(hostTheme, rcThemeCss[`./rc-themes/${hostTheme}.css`]);
      }, [hostTheme]);
      // Force light-dark() resolution regardless of the OS preference (and the html attribute the RGB aliases
      // follow), and make the canvas background follow the same theme token.
      useEffect(() => {
        applyStoryColorScheme(theme, document);
        document.body.style.background = "var(--fn-bg)";
      }, [theme]);

      return (
        <div
          style={{
            background: "var(--fn-bg)",
            color: "var(--fn-fg)",
            minHeight: "100vh",
          }}
        >
          <Story />
        </div>
      );
    },
  ],
  tags: ["autodocs"],
};

export default preview;
