const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withNativewind(config, {
  inlineRem: 16,
  inlineVariables: {
    exclude: ["--color-page", "--color-surface", "--color-surface-soft", "--color-ink", "--color-text2", "--color-muted", "--color-faint", "--color-placeholder", "--color-border", "--color-divider", "--color-field", "--color-success", "--color-success-bg", "--color-warning", "--color-warning-bg", "--color-danger", "--color-danger-bg", "--color-info", "--color-info-bg", "--color-brand", "--color-brand-dark", "--color-brand-soft"],
  },
});
