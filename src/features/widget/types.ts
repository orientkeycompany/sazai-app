export type WidgetData = {
  title: string;
  chats: number;
  chatsLabel: string;
  orders: number;
  ordersLabel: string;
  sales: string;
  salesLabel: string;
  newChats: number;
  newChatsLabel: string;
  aiResolved: number;
  aiResolvedLabel: string;
  unread: number;
  unreadLabel: string;
  lowStock: number;
  lowStockLabel: string;
  credits: string;
  creditsLabel: string;
  recentLabel: string;
  noOrdersLabel: string;
  order1: string;
  order1Url: string;
  order2: string;
  order2Url: string;
  order3: string;
  order3Url: string;
};

export const EMPTY_WIDGET: WidgetData = {
  title: "Saz AI",
  chats: 0,
  chatsLabel: "",
  orders: 0,
  ordersLabel: "",
  sales: "",
  salesLabel: "",
  newChats: 0,
  newChatsLabel: "",
  aiResolved: 0,
  aiResolvedLabel: "",
  unread: 0,
  unreadLabel: "",
  lowStock: 0,
  lowStockLabel: "",
  credits: "",
  creditsLabel: "",
  recentLabel: "",
  noOrdersLabel: "",
  order1: "",
  order1Url: "sazai:///orders",
  order2: "",
  order2Url: "sazai:///orders",
  order3: "",
  order3Url: "sazai:///orders",
};
