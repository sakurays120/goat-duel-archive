import { theme as antdTheme, type ThemeConfig } from "antd";

import { isGoatEnvironment } from "@/variant/ruleEnvironment";

const paper: ThemeConfig = {
  algorithm: antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: "#166b65",
    colorInfo: "#166b65",
    colorSuccess: "#277252",
    colorText: "#293f46",
    colorTextSecondary: "#536b76",
    colorTextDisabled: "#748186",
    colorBorder: "#bdcfcb",
    colorBorderSecondary: "#dae3dc",
    colorBgBase: "#fffef8",
    colorBgContainer: "#fffef8",
    colorBgElevated: "#fffef8",
    colorBgLayout: "transparent",
    colorBgMask: "rgba(25,48,51,.32)",
    colorError: "#b53c31",
    colorWarning: "#b6530e",
    borderRadius: 8,
    borderRadiusLG: 14,
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
    boxShadowSecondary: "0 5px 20px rgba(28,63,63,.16)",
  },
  components: {
    Dropdown: { zIndexPopup: 1200 },
    Message: { zIndexPopup: 900 },
    Button: { primaryShadow: "none", defaultShadow: "none" },
    Layout: { headerBg: "transparent", bodyBg: "transparent" },
  },
};

export const theme: ThemeConfig = isGoatEnvironment
  ? paper
  : {
      algorithm: antdTheme.darkAlgorithm,
      token: {
        colorPrimary: "#0085da",
      },
      components: {
        Message: {
          // Transient hints must not cover the close controls of an open panel.
          zIndexPopup: 900,
          colorBgElevated: "#3f4d60",
          boxShadow:
            "0 6px 16px 0 rgb(51 51 51 / 80%), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)",
        },
        Modal: {
          colorBgElevated: "#1f2531",
          paddingMD: 24,
          paddingContentHorizontalLG: 36,
        },
        Select: {
          colorBgElevated: "hsla(0, 0%, 20%, 0.1)",
          controlItemBgActive: "#3a4e69",
          colorBorder: "transparent",
          colorBgContainer: "hsla(0, 0%, 100%, 0.05)",
          colorPrimaryHover: "#3400d1",
          lineWidth: 0,
          fontSizeLG: 14,
        },
        InputNumber: {
          colorBorder: "transparent",
          lineWidth: 0,
          colorBgContainer: "hsla(0, 0%, 100%, 0.05)",
        },
        Dropdown: {
          // Card actions remain above the detail panel opened by the same tap.
          zIndexPopup: 1200,
          colorBgElevated: "#2e3c50",
          boxShadow:
            "0 6px 16px 0 rgb(51 51 51 / 80%), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)",
        },
        Pagination: {
          lineWidth: 0,
          colorBgContainer: "hsla(0, 0%, 100%, 0.05)",
        },
        Layout: {
          colorBgBody: "transparent",
        },
        Button: {
          lineWidth: 0,
          fontSizeLG: 14,
          fontSize: 12,
          colorBgContainer: "hsla(0, 0%, 100%, 0.05)",
          // colorPrimaryHover: "#ccc",
          colorPrimaryActive: "#aaa",
        },
        Popover: {
          colorBgElevated: "hsla(0, 0%, 100%, 0.1)",
        },
      },
    };
