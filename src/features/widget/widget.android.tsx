import { Column, Row, Text } from "@expo/ui/jetpack-compose";
import { background, fillMaxSize, openURL, padding, weight } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

import { EMPTY_WIDGET, type WidgetData } from "./types";

const SazWidget = (props: WidgetData) => {
  "widget";
  return (
    <Column modifiers={[fillMaxSize(), background("#0D0A1A"), padding(14, 12, 14, 12)]}>
      <Text color="#A79BFF" style={{ fontSize: 12, fontWeight: "600" }}>{props.title}</Text>
      <Row modifiers={[fillMaxSize()]}>
        <Column modifiers={[weight(1), openURL("sazai:///inbox")]}>
          <Text color="#FFFFFF" style={{ fontSize: 30, fontWeight: "bold" }}>{String(props.chats)}</Text>
          <Text color="#C9C4E0" style={{ fontSize: 11 }}>{props.chatsLabel}</Text>
          <Text color="#C9C4E0" style={{ fontSize: 11 }}>{props.salesLabel}</Text>
          <Text color="#FFFFFF" style={{ fontSize: 15, fontWeight: "600" }}>{props.sales}</Text>
        </Column>
        <Column modifiers={[weight(1), openURL("sazai:///orders")]}>
          <Text color="#FFFFFF" style={{ fontSize: 30, fontWeight: "bold" }}>{String(props.orders)}</Text>
          <Text color="#C9C4E0" style={{ fontSize: 11 }}>{props.ordersLabel}</Text>
        </Column>
        <Column modifiers={[weight(1.4), openURL(props.orderUrl)]}>
          <Text color="#C9C4E0" style={{ fontSize: 11 }}>{props.orderLabel}</Text>
          <Text color="#FFFFFF" style={{ fontSize: 15, fontWeight: "600" }} maxLines={2}>{props.order}</Text>
        </Column>
      </Row>
    </Column>
  );
};

const widget = createWidget("SazWidget", SazWidget, EMPTY_WIDGET);

export const updateWidget = (data: WidgetData) => widget.updateSnapshot(data);
