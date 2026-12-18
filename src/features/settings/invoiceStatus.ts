import type { PillTone } from "@/features/settings/ui";

/** Label key and pill tone per Stripe invoice status. */
const INVOICE_STATUS: Record<string, { key: string; tone: PillTone }> = {
  paid: { key: "invStatusPaid", tone: "success" },
  open: { key: "invStatusOpen", tone: "warning" },
  draft: { key: "invStatusDraft", tone: "neutral" },
  void: { key: "invStatusVoid", tone: "neutral" },
  uncollectible: { key: "invStatusUncollectible", tone: "danger" },
};

/** The label key and tone for a status, or null for one we do not know (shown as sent). */
export function invoiceStatus(status: string): { key: string; tone: PillTone } | null {
  return INVOICE_STATUS[status.toLowerCase()] ?? null;
}
