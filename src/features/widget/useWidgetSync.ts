import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useTranslation } from "react-i18next";

import { money } from "@/core/utils/money";
import { dashboardApi } from "@/data/api/dashboardApi";
import { useSessionStore } from "@/state/sessionStore";

import { EMPTY_WIDGET, type WidgetData } from "./types";
type Update = (data: WidgetData) => void;
let update: Update | null | undefined;

/** Lazy load so Expo Go (no ExpoWidgets native module) keeps working; the widget just stays off. */
function updateWidget(data: WidgetData) {
  if (update === undefined) {
    try {
      update = (require("./widget") as { updateWidget: Update }).updateWidget;
    } catch (error) {
      update = null;
      if (__DEV__) console.warn("Widget unavailable:", error);
    }
  }
  try {
    update?.(data);
  } catch (error) {
    if (__DEV__) console.warn("Widget update failed:", error);
  }
}

/** Saves the widget layout at app start so a widget added before sign-in shows its empty state, not an error. */
export function registerWidget() {
  updateWidget(EMPTY_WIDGET);
}

/** Keeps the home-screen widget in sync with the dashboard numbers. */
export function useWidgetSync() {
  const { t, i18n } = useTranslation();
  const workspaceId = useSessionStore((s) => s.user?.workspace_id ?? 0);
  const { data, refetch } = useQuery({
    queryKey: ["dashboard", workspaceId],
    queryFn: dashboardApi.get,
    enabled: workspaceId > 0,
  });

  const lang = i18n.language;

  useEffect(() => {
    if (!data) return;
    const currency = data.currency;
    const recent = data.latest_orders.slice(0, 3).map((o) => ({
      text: `#${o.number}${o.customer ? ` · ${o.customer}` : ""} · ${money(o.total, o.currency || currency, lang, 0)}`,
      url: `sazai:///orders/${o.id}`,
    }));
    const slot = (i: number) => recent[i] ?? { text: "", url: "sazai:///orders" };
    const limit = data.credit_limit;
    const next: WidgetData = {
      title: t("appName"),
      chats: data.waiting_chats,
      chatsLabel: t("widgetChats"),
      orders: data.pending_orders,
      ordersLabel: t("widgetOrders"),
      sales: money(data.today?.sales ?? 0, currency, lang, 0),
      salesLabel: t("widgetSales"),
      newChats: data.today?.new_chats ?? 0,
      newChatsLabel: t("widgetNewChats"),
      aiResolved: data.today?.ai_resolved ?? 0,
      aiResolvedLabel: t("widgetAiResolved"),
      unread: data.unread_notifications,
      unreadLabel: t("widgetUnread"),
      lowStock: data.low_stock.length,
      lowStockLabel: t("widgetLowStock"),
      credits: limit ? `${data.credits_used} / ${limit}` : String(data.credits_used),
      creditsLabel: t("widgetCredits"),
      recentLabel: t("widgetRecentOrders"),
      noOrdersLabel: t("widgetNoOrders"),
      order1: slot(0).text,
      order1Url: slot(0).url,
      order2: slot(1).text,
      order2Url: slot(1).url,
      order3: slot(2).text,
      order3Url: slot(2).url,
    };
    updateWidget(next);
  }, [data, t, lang]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  // Signed out: don't leave shop numbers on the home screen.
  useEffect(() => () => updateWidget(EMPTY_WIDGET), []);
}
