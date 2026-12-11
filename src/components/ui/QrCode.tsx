import QRCode from "qrcode";
import { memo, useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";

interface QrCodeProps {
  value: string;
  size?: number;
  label: string;
}

/** QR code drawn as one SVG path; always dark-on-white so scanners read it in dark mode too. */
export const QrCode = memo(function QrCode({ value, size = 196, label }: QrCodeProps) {
  const { path, count } = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
    let d = "";
    for (let row = 0; row < modules.size; row++) {
      for (let col = 0; col < modules.size; col++) {
        if (modules.get(row, col)) d += `M${col + 4} ${row + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: modules.size + 8 };
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityRole="image" accessibilityLabel={label}>
      <Rect width={count} height={count} fill="#FFFFFF" />
      <Path d={path} fill="#13111C" />
    </Svg>
  );
});
