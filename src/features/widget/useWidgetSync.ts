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
    } catch {
      update = null;
    }
  }
  update?.(data);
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
    const latest = data.latest_orders[0];
    const next: WidgetData = {
      title: t("appName"),
      chatsLabel: t("widgetChats"),
      ordersLabel: t("widgetOrders"),
      chats: data.waiting_chats,
      orders: data.pending_orders,
      salesLabel: t("widgetSales"),
      sales: money(data.today?.sales ?? 0, data.currency, lang, 0),
      orderLabel: t("widgetLatestOrder"),
      order: latest ? `#${latest.number}${latest.customer ? ` · ${latest.customer}` : ""}` : "",
      orderUrl: latest ? `sazai:///orders/${latest.id}` : "sazai:///orders",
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
