import { HStack, Link, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, padding } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { EMPTY_WIDGET, type WidgetData } from "./types";

const SazWidget = (props: WidgetData, env: WidgetEnvironment) => {
  "widget";
  const small = env.widgetFamily === "systemSmall";
  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[padding({ all: 4 }), containerBackground("#0D0A1A", "widget")]}
    >
      <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#A79BFF")]}>{props.title}</Text>
      <HStack spacing={16}>
        <Link destination="sazai:///inbox">
          <VStack alignment="leading">
            <Text modifiers={[font({ size: 30, weight: "bold" }), foregroundStyle("#FFFFFF")]}>{String(props.chats)}</Text>
            <Text modifiers={[font({ size: 11 }), foregroundStyle("#C9C4E0")]}>{props.chatsLabel}</Text>
          </VStack>
        </Link>
        <Link destination="sazai:///orders">
          <VStack alignment="leading">
            <Text modifiers={[font({ size: 30, weight: "bold" }), foregroundStyle("#FFFFFF")]}>{String(props.orders)}</Text>
            <Text modifiers={[font({ size: 11 }), foregroundStyle("#C9C4E0")]}>{props.ordersLabel}</Text>
          </VStack>
        </Link>
      </HStack>
      {small ? null : (
        <HStack spacing={16}>
          <Link destination="sazai:///analytics">
            <VStack alignment="leading">
              <Text modifiers={[font({ size: 11 }), foregroundStyle("#C9C4E0")]}>{props.salesLabel}</Text>
              <Text modifiers={[font({ size: 15, weight: "semibold" }), foregroundStyle("#FFFFFF")]}>{props.sales}</Text>
            </VStack>
          </Link>
          <Link destination={props.orderUrl}>
            <VStack alignment="leading">
              <Text modifiers={[font({ size: 11 }), foregroundStyle("#C9C4E0")]}>{props.orderLabel}</Text>
              <Text modifiers={[font({ size: 15, weight: "semibold" }), foregroundStyle("#FFFFFF")]}>{props.order}</Text>
            </VStack>
          </Link>
        </HStack>
      )}
    </VStack>
  );
};

const widget = createWidget("SazWidget", SazWidget, EMPTY_WIDGET);

export const updateWidget = (data: WidgetData) => widget.updateSnapshot(data);
