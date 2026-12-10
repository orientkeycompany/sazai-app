import { ScrollView, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";

interface LegalModalProps {
  visible: boolean;
  title: string;
  body: string;
  onClose: () => void;
  closeLabel: string;
}

export function LegalModal({
  visible,
  title,
  body,
  onClose,
}: LegalModalProps) {
  const blocks = body.split("\n\n");

  return (
    <AppSheet visible={visible} title={title} size="tall" onClose={onClose}>
      <ScrollView className="flex-1 px-5 py-4">
        <View className="gap-3 pb-8">
          {blocks.map((block, index) => {
            const isHeading = block.startsWith("## ");
            const text = isHeading ? block.slice(3) : block;
            return (
              <Text
                key={index}
                className={
                  isHeading
                    ? "mt-2 font-sans-semibold text-[15.5px] text-ink"
                    : "font-sans text-[14.5px] leading-6 text-text2"
                }
              >
                {text}
              </Text>
            );
          })}
        </View>
      </ScrollView>
    </AppSheet>
  );
}
