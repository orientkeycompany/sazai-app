export type WidgetData = {
  title: string;
  chatsLabel: string;
  ordersLabel: string;
  chats: number;
  orders: number;
  salesLabel: string;
  sales: string;
  orderLabel: string;
  order: string;
  orderUrl: string;
};

export const EMPTY_WIDGET: WidgetData = {
  title: "",
  chatsLabel: "",
  ordersLabel: "",
  chats: 0,
  orders: 0,
  salesLabel: "",
  sales: "",
  orderLabel: "",
  order: "",
  orderUrl: "sazai:///orders",
};
