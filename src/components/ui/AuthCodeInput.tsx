import { useRef, useState, type ComponentRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { cn } from "@/core/utils/cn";

interface AuthCodeInputProps {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string;
  onComplete?: (code: string) => void;
}

export function AuthCodeInput({
  value,
  onChange,
  length = 6,
  error,
  onComplete,
}: AuthCodeInputProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, length);
    onChange(digits);
    if (digits.length === length) {
      onComplete?.(digits);
    }
  };

  return (
    <View className="w-full gap-2">
      <Pressable
        onPress={() => inputRef.current?.focus()}
        accessibilityRole="none"
        className="relative"
      >
        <View
          style={{ direction: "ltr" }}
          className="flex-row justify-between gap-1.5"
        >
          {Array.from({ length }).map((_, index) => {
            const char = value[index] ?? "";
            const isCurrent =
              focused &&
              (index === value.length ||
                (value.length === length && index === length - 1));
            return (
              <View
                key={index}
                className={cn(
                  "h-[52px] flex-1 items-center justify-center rounded-field border bg-surface",
                  error
                    ? "border-danger"
                    : isCurrent
                      ? "border-brand bg-brand-soft"
                      : char
                        ? "border-text2/40"
                        : "border-border",
                )}
              >
                <Text
                  style={{ fontVariant: ["tabular-nums"] }}
                  className="font-num-semibold text-[20px] text-ink"
                >
                  {char}
                </Text>
              </View>
            );
          })}
        </View>

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChange}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={length}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          caretHidden
          className="absolute inset-0 opacity-0"
        />
      </Pressable>

      {error ? (
        <Text
          accessibilityRole="alert"
          className="text-center font-sans text-[12.5px] text-danger"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
