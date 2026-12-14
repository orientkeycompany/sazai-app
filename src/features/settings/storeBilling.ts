import type { BillingData } from "@/data/models/settings";

type Plan = BillingData["plans"][number];
type Pack = BillingData["credit_packs"][number];

/** Native in-app purchase state shared by the iOS hook and the web/Android stub. */
export interface StoreBilling {
  /** True only where purchases go through the App Store (iOS). */
  available: boolean;
  /** True while a purchase or restore is in flight. */
  busy: boolean;
  /** Localized App Store price for a product id, when loaded. */
  priceOf: (productId?: string | null) => string | undefined;
  buyPlan: (plan: Plan, interval: string) => void;
  buyPack: (pack: Pack) => void;
  restore: () => void;
}

export const noStoreBilling: StoreBilling = {
  available: false,
  busy: false,
  priceOf: () => undefined,
  buyPlan: () => undefined,
  buyPack: () => undefined,
  restore: () => undefined,
};

/** App Store product id for a plan and billing interval, if one is configured. */
export function planProductId(plan: Plan, interval: string): string | undefined {
  const ids = plan.apple_product_ids;
  return (interval === "year" ? ids?.year : ids?.month) ?? undefined;
}

/** Every subscription product id the backend exposes. */
export function subscriptionProductIds(plans: Plan[]): string[] {
  return plans
    .flatMap((p) => [p.apple_product_ids?.month, p.apple_product_ids?.year])
    .filter((id): id is string => !!id);
}

/** Every consumable credit pack product id the backend exposes. */
export function packProductIds(packs: Pack[]): string[] {
  return packs.map((p) => p.apple_product_id).filter((id): id is string => !!id);
}

/** Who bills this workspace decides which purchase path is allowed on this device. */
export function billingBlock(provider: string, onStore: boolean): "apple" | "web" | null {
  if (onStore && provider === "stripe") return "web";
  if (!onStore && provider === "apple") return "apple";
  return null;
}
