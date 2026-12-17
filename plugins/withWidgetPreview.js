const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

const DRAWABLE = "saz_widget_preview";

/**
 * Gives the Android widget a picture in the launcher's widget picker. expo-widgets does not set
 * `android:previewImage`, so the picker falls back to the app icon.
 */
function withWidgetPreview(config, { image }) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/res");
      const drawableDir = path.join(res, "drawable-nodpi");
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.copyFileSync(path.join(cfg.modRequest.projectRoot, image), path.join(drawableDir, `${DRAWABLE}.png`));

      const xmlDir = path.join(res, "xml");
      if (fs.existsSync(xmlDir)) {
        for (const file of fs.readdirSync(xmlDir)) {
          const xmlPath = path.join(xmlDir, file);
          const xml = fs.readFileSync(xmlPath, "utf8");
          if (!xml.includes("<appwidget-provider") || xml.includes("android:previewImage")) continue;
          fs.writeFileSync(
            xmlPath,
            xml.replace("<appwidget-provider", `<appwidget-provider\n  android:previewImage="@drawable/${DRAWABLE}"`),
          );
        }
      }
      return cfg;
    },
  ]);
}

module.exports = withWidgetPreview;
