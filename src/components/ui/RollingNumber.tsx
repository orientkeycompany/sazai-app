import { memo, useEffect, useState } from "react";
import { Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { stripBidi } from "@/core/utils/bidi";
import { useIsRtl } from "@/features/settings/ui";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
const ROLL_MS = 900;
const STAGGER_MS = 45;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

interface RollingNumberProps {
  value: number;
  format: (n: number) => string;
  /** Font classes for the digits, same as the `Text` this replaces. */
  className?: string;
  style?: StyleProp<TextStyle>;
  /** Shrinks a figure that is too wide for its card, like `adjustsFontSizeToFit`. */
  minimumFontScale?: number;
}

const DigitColumn = memo(function DigitColumn({
  digit,
  height,
  delay,
  reduced,
  className,
  style,
}: {
  digit: number;
  height: number;
  delay: number;
  reduced: boolean;
  className?: string;
  style?: StyleProp<TextStyle>;
}) {
  // A new column starts at 0 and rolls to its digit; later changes roll from where it stands.
  const y = useSharedValue(reduced ? -digit * height : 0);
  useEffect(() => {
    const target = -digit * height;
    y.value = reduced ? target : withDelay(delay, withTiming(target, { duration: ROLL_MS, easing: EASE }));
  }, [delay, digit, height, reduced, y]);
  const rolling = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height, overflow: "hidden" }}>
      <Animated.View style={rolling}>
        {DIGITS.map((d) => (
          <Text key={d} style={[style, { height, textAlignVertical: "center", includeFontPadding: false }]} className={className}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
});

/**
 * A number whose digits roll into place like a mechanical counter: each digit is a column of 0-9
 * that slides to its value, right-most first. Separators, currency codes and signs stay still.
 * Rolls up from 0 on first paint and from the current figure on every change. Plain text when the
 * user prefers reduced motion. Always laid out left to right, so "2,194 USD" reads the same in RTL.
 */
export const RollingNumber = memo(function RollingNumber({ value, format, className, style, minimumFontScale = 0.6 }: RollingNumberProps) {
  const reduced = useReducedMotion();
  const isRtl = useIsRtl();
  const text = stripBidi(format(value));
  const chars = [...text];
  const [lineHeight, setLineHeight] = useState(0);
  const [available, setAvailable] = useState(0);
  const [natural, setNatural] = useState(0);
  const scale = available > 0 && natural > available ? Math.max(minimumFontScale, available / natural) : 1;

  const onMeasureLine = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0 && h !== lineHeight) setLineHeight(h);
  };

  let digitIndex = 0;
  const digitCount = chars.filter((c) => c >= "0" && c <= "9").length;

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
      onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}
      style={{ alignSelf: "stretch", overflow: "hidden" }}
    >
      {/* One hidden "0" in the same font tells every column how tall a line is. */}
      <Text
        onLayout={onMeasureLine}
        style={[style, { position: "absolute", opacity: 0, includeFontPadding: false }]}
        className={className}
        importantForAccessibility="no"
        accessibilityElementsHidden
      >
        0
      </Text>
      {lineHeight === 0 ? (
        <Text style={style} className={className} numberOfLines={1}>
          {text}
        </Text>
      ) : (
        <View
          onLayout={(e) => setNatural(e.nativeEvent.layout.width)}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            flexDirection: "row",
            direction: "ltr",
            alignSelf: "flex-start",
            transform: [{ scale }],
            transformOrigin: isRtl ? "right center" : "left center",
          }}
        >
          {chars.map((char, i) => {
            // Keyed from the right, so units stay units when the number grows a digit.
            const key = `${chars.length - i}`;
            if (char >= "0" && char <= "9") {
              const fromRight = digitCount - 1 - digitIndex;
              digitIndex += 1;
              return (
                <DigitColumn
                  key={key}
                  digit={Number(char)}
                  height={lineHeight}
                  delay={fromRight * STAGGER_MS}
                  reduced={reduced}
                  className={className}
                  style={style}
                />
              );
            }
            return (
              <Text key={key} style={[style, { height: lineHeight, includeFontPadding: false }]} className={className}>
                {char === " " ? " " : char}
              </Text>
            );
          })}
        </View>
      )}
    </View>
  );
});
