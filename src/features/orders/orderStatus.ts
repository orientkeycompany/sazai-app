import type { PillTone } from "@/features/settings/ui";

/** Label key and pill tone per order status. */
export const ORDER_STATUS: Record<string, { key: string; tone: PillTone }> = {
  pending: { key: "xStatusPending", tone: "warning" },
  confirmed: { key: "statusConfirmed", tone: "info" },
  shipped: { key: "statusShipped", tone: "info" },
  delivered: { key: "statusDelivered", tone: "success" },
  cancelled: { key: "statusCancelled", tone: "danger" },
};
