import { Column, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { background, border, cornerRadius, fillMaxSize, fillMaxWidth, openURL, padding, weight, width } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

import { EMPTY_WIDGET, type WidgetData } from "./types";

const SazWidget = (props: WidgetData) => {
  "widget";

  // One tile: equal share of the row, soft card background, big number over a small label.
  const tile = (value: string, label: string, url: string, size: number, accent?: string) => (
    <Column modifiers={[width(104), openURL(url), background("#1C1C21"), cornerRadius(14), padding(10, 7, 8, 7)]}>
      <Text color={accent ?? "#F8FAFC"} style={{ fontSize: size, fontWeight: "bold" }} maxLines={1}>{value}</Text>
      <Text color="#8A87A0" style={{ fontSize: 10 }} maxLines={2}>{label}</Text>
    </Column>
  );
  
  const gap = () => <Spacer modifiers={[width(6)]} />;

  const orderLine = (text: string, url: string) =>
    text ? (
      <Column modifiers={[fillMaxWidth(), openURL(url), padding(0, 4, 0, 0)]}>
        <Text color="#F8FAFC" style={{ fontSize: 12.5, fontWeight: "500" }} maxLines={1}>{text}</Text>
      </Column>
    ) : null;

  return (
    <Column modifiers={[fillMaxSize(), background("#0F0F13"), padding(14, 12, 8, 10)]}>
      <Row modifiers={[fillMaxWidth(), padding(0, 0, 6, 0)]}>
        <Text color="#6A54D8" style={{ fontSize: 13, fontWeight: "bold" }}>{props.title}</Text>
        <Spacer modifiers={[weight(1)]} />
        {props.unread > 0 ? (
          <Column modifiers={[openURL("sazai:///notifications"), background("#6A54D8"), cornerRadius(10), padding(8, 2, 8, 2)]}>
            <Text color="#FFFFFF" style={{ fontSize: 10.5, fontWeight: "600" }}>{`${props.unread} ${props.unreadLabel}`}</Text>
          </Column>
        ) : null}
      </Row>

      <Row modifiers={[fillMaxWidth(), padding(0, 4, 6, 0)]}>
        {tile(String(props.chats), props.chatsLabel, "sazai:///inbox", 26)}
        {gap()}
        {tile(String(props.orders), props.ordersLabel, "sazai:///orders", 26)}
        {gap()}
        {tile(String(props.newChats), props.newChatsLabel, "sazai:///inbox", 26)}
      </Row>

      <Row modifiers={[fillMaxWidth(), padding(0, 6, 6, 0)]}>
        {tile(props.sales, props.salesLabel, "sazai:///analytics", 17, "#F8FAFC")}
        {gap()}
        {tile(String(props.aiResolved), props.aiResolvedLabel, "sazai:///analytics", 17)}
        {gap()}
        {tile(String(props.lowStock), props.lowStockLabel, "sazai:///products", 17, "#F8FAFC")}
      </Row>

      <Column modifiers={[fillMaxWidth(), padding(0, 4, 6, 0)]}>
        <Column modifiers={[fillMaxWidth(), background("#1C1C21"), cornerRadius(14), padding(10, 8, 10, 8)]}>
          <Text color="#6A54D8" style={{ fontSize: 10.5, fontWeight: "600" }}>{props.recentLabel}</Text>
          {props.order1 ? orderLine(props.order1, props.order1Url) : <Text color="#8A87A0" style={{ fontSize: 12 }}>{props.noOrdersLabel}</Text>}
          {orderLine(props.order2, props.order2Url)}
          {orderLine(props.order3, props.order3Url)}
          <Text color="#8A87A0" style={{ fontSize: 10.5 }}>{props.creditsLabel + ": " + props.credits}</Text>
        </Column>
      </Column>

    </Column>
  );
};

const widget = createWidget("SazWidget", SazWidget, EMPTY_WIDGET);

export const updateWidget = (data: WidgetData) => widget.updateSnapshot(data);
