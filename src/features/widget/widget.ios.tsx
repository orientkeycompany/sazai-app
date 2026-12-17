import { HStack, Link, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, padding, shapes } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { EMPTY_WIDGET, type WidgetData } from "./types";

const SazWidget = (props: WidgetData, env: WidgetEnvironment) => {
  "widget";
  const family = env.widgetFamily;
  const small = family === "systemSmall";
  const large = family === "systemLarge" || family === "systemExtraLarge";

  // One tile: equal share of the row, soft card background, big number over a small label.
  const tile = (value: string, label: string, url: string, size: number, accent?: string) => (
    <Link destination={url}>
      <VStack
        alignment="leading"
        spacing={2}
        modifiers={[
          frame({ maxWidth: 10000, minHeight: 58, alignment: "topLeading" }),
          padding({ horizontal: 9, vertical: 8 }),
          background("#1C1C21", shapes.roundedRectangle({ cornerRadius: 14 })),
        ]}
      >
        <Text modifiers={[font({ size, weight: "bold" }), foregroundStyle(accent ?? "#F8FAFC")]}>{value}</Text>
        <Text modifiers={[font({ size: 10 }), foregroundStyle("#8A87A0"), lineLimit(2)]}>{label}</Text>
      </VStack>
    </Link>
  );

  const orderLine = (text: string, url: string) =>
    text ? (
      <Link destination={url}>
        <Text modifiers={[font({ size: 12.5, weight: "medium" }), foregroundStyle("#F8FAFC")]}>{text}</Text>
      </Link>
    ) : null;

  const header = (
    <HStack>
      <Text modifiers={[font({ size: 13, weight: "bold" }), foregroundStyle("#6A54D8")]}>{props.title}</Text>
      <Spacer />
      {small || props.unread === 0 ? null : (
        <Link destination="sazai:///notifications">
          <Text
            modifiers={[
              font({ size: 10.5, weight: "semibold" }),
              foregroundStyle("#FFFFFF"),
              padding({ horizontal: 8, vertical: 3 }),
              background("#6A54D8", shapes.capsule()),
            ]}
          >{`${props.unread} ${props.unreadLabel}`}</Text>
        </Link>
      )}
    </HStack>
  );

  const recent = (
    <VStack
      alignment="leading"
      spacing={5}
      modifiers={[
        frame({ maxWidth: 10000, alignment: "leading" }),
        padding({ horizontal: 10, vertical: 9 }),
        background("#1C1C21", shapes.roundedRectangle({ cornerRadius: 14 })),
      ]}
    >
      <Text modifiers={[font({ size: 10.5, weight: "semibold" }), foregroundStyle("#6A54D8")]}>{props.recentLabel}</Text>
      {props.order1 ? orderLine(props.order1, props.order1Url) : <Text modifiers={[font({ size: 12 }), foregroundStyle("#8A87A0")]}>{props.noOrdersLabel}</Text>}
      {large ? orderLine(props.order2, props.order2Url) : null}
      {large ? orderLine(props.order3, props.order3Url) : null}
    </VStack>
  );

  if (small) {
    return (
      <VStack alignment="leading" spacing={7} modifiers={[containerBackground("#0F0F13", "widget")]}>
        {header}
        <HStack spacing={6}>
          {tile(String(props.chats), props.chatsLabel, "sazai:///inbox", 24)}
          {tile(String(props.orders), props.ordersLabel, "sazai:///orders", 24)}
        </HStack>
        <Link destination="sazai:///analytics">
          <VStack alignment="leading" spacing={1}>
            <Text modifiers={[font({ size: 10 }), foregroundStyle("#8A87A0")]}>{props.salesLabel}</Text>
            <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle("#F8FAFC")]}>{props.sales}</Text>
          </VStack>
        </Link>
      </VStack>
    );
  }

  if (!large) {
    return (
      <VStack alignment="leading" spacing={8} modifiers={[containerBackground("#0F0F13", "widget")]}>
        {header}
        <HStack spacing={6}>
          {tile(String(props.chats), props.chatsLabel, "sazai:///inbox", 22)}
          {tile(String(props.orders), props.ordersLabel, "sazai:///orders", 22)}
          {tile(props.sales, props.salesLabel, "sazai:///analytics", 15)}
          {tile(String(props.aiResolved), props.aiResolvedLabel, "sazai:///analytics", 22)}
        </HStack>
        {recent}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={9} modifiers={[containerBackground("#0F0F13", "widget")]}>
      {header}
      <HStack spacing={7}>
        {tile(String(props.chats), props.chatsLabel, "sazai:///inbox", 26)}
        {tile(String(props.orders), props.ordersLabel, "sazai:///orders", 26)}
        {tile(String(props.newChats), props.newChatsLabel, "sazai:///inbox", 26)}
      </HStack>
      <HStack spacing={7}>
        {tile(props.sales, props.salesLabel, "sazai:///analytics", 17, "#F8FAFC")}
        {tile(String(props.aiResolved), props.aiResolvedLabel, "sazai:///analytics", 17)}
        {tile(String(props.lowStock), props.lowStockLabel, "sazai:///products", 17, "#F8FAFC")}
      </HStack>
      {recent}
      <Spacer />
      <HStack>
        <Text modifiers={[font({ size: 10.5 }), foregroundStyle("#8A87A0")]}>{props.creditsLabel}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#F8FAFC")]}>{props.credits}</Text>
      </HStack>
    </VStack>
  );
};

const widget = createWidget("SazWidget", SazWidget, EMPTY_WIDGET);

export const updateWidget = (data: WidgetData) => widget.updateSnapshot(data);
