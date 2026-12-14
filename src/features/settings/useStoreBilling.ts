import type { BillingData } from "@/data/models/settings";
import { noStoreBilling, type StoreBilling } from "@/features/settings/storeBilling";

export type { StoreBilling } from "@/features/settings/storeBilling";

/** Android and web pay through Stripe checkout; the App Store hook lives in the .ios file. */
export function useStoreBilling(_billing: BillingData, _onBilling: (next: BillingData) => void): StoreBilling {
  return noStoreBilling;
}
