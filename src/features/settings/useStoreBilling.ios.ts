import {
  ErrorCode,
  getAvailablePurchases,
  useIAP,
  type Purchase,
} from "expo-iap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { formatApiError } from "@/data/api/httpClient";
import { settingsApi } from "@/data/api/settingsApi";
import type { BillingData } from "@/data/models/settings";
import {
  packProductIds,
  planProductId,
  subscriptionProductIds,
  type StoreBilling,
} from "@/features/settings/storeBilling";
import { showToast } from "@/state/toastStore";

export type { StoreBilling } from "@/features/settings/storeBilling";

const RESTORE_LIMIT = 20;

/** App Store purchases: StoreKit buys, the backend verifies the signed transaction, then it is finished. */
export function useStoreBilling(billing: BillingData, onBilling: (next: BillingData) => void): StoreBilling {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  // Only purchases the user started may toast; recovered ones settle silently.
  const userStarted = useRef(false);

  const subIds = useMemo(() => subscriptionProductIds(billing.plans), [billing.plans]);
  const packIds = useMemo(() => packProductIds(billing.credit_packs), [billing.credit_packs]);

  const end = useCallback(() => {
    userStarted.current = false;
    setBusy(false);
  }, []);

  const settleRef = useRef<(purchase: Purchase) => Promise<void>>(async () => undefined);
  const { connected, products, subscriptions, fetchProducts, requestPurchase, finishTransaction } = useIAP({
    onPurchaseSuccess: (purchase) => void settleRef.current(purchase),
    onPurchaseError: (error) => {
      if (userStarted.current && error.code !== ErrorCode.UserCancelled) {
        showToast(t("storeFailed"), { tone: "error" });
      }
      end();
    },
  });

  settleRef.current = async (purchase) => {
    const signed = purchase.purchaseToken;
    if (!signed) return end();
    try {
      const next = await settingsApi.appleVerify(signed);
      // Finish only after the backend accepted it, so a failed verify is replayed next launch.
      await finishTransaction({ purchase, isConsumable: packIds.includes(purchase.productId) });
      onBilling(next);
      if (userStarted.current) showToast(t("storeSuccess"), { tone: "success" });
    } catch (error) {
      if (userStarted.current) showToast(formatApiError(error, t), { tone: "error" });
    } finally {
      end();
    }
  };

  useEffect(() => {
    if (!connected) return;
    if (subIds.length) void fetchProducts({ skus: subIds, type: "subs" });
    if (packIds.length) void fetchProducts({ skus: packIds, type: "in-app" });
  }, [connected, subIds, packIds, fetchProducts]);

  const priceOf = useCallback(
    (productId?: string | null) =>
      productId
        ? [...subscriptions, ...products].find((p) => p.id === productId)?.displayPrice
        : undefined,
    [subscriptions, products],
  );

  const purchase = useCallback(
    (sku: string, type: "subs" | "in-app") => {
      if (!connected) {
        showToast(t("storeUnavailable"), { tone: "error" });
        return;
      }
      userStarted.current = true;
      setBusy(true);
      requestPurchase({ request: { apple: { sku } }, type }).catch((error: unknown) => {
        showToast(formatApiError(error, t), { tone: "error" });
        end();
      });
    },
    [connected, requestPurchase, end, t],
  );

  const buyPlan = useCallback<StoreBilling["buyPlan"]>(
    (plan, interval) => {
      const sku = planProductId(plan, interval);
      if (sku) purchase(sku, "subs");
    },
    [purchase],
  );

  const buyPack = useCallback<StoreBilling["buyPack"]>(
    (pack) => {
      if (pack.apple_product_id) purchase(pack.apple_product_id, "in-app");
    },
    [purchase],
  );

  const restore = useCallback(() => {
    userStarted.current = true;
    setBusy(true);
    void (async () => {
      try {
        const owned = await getAvailablePurchases();
        const tokens = owned
          .filter((p) => subIds.includes(p.productId) && p.purchaseToken)
          .map((p) => p.purchaseToken as string)
          .slice(0, RESTORE_LIMIT);
        if (!tokens.length) {
          showToast(t("storeNothingToRestore"), { tone: "info" });
          return;
        }
        onBilling(await settingsApi.appleRestore(tokens));
        showToast(t("storeRestored"), { tone: "success" });
      } catch (error) {
        showToast(formatApiError(error, t), { tone: "error" });
      } finally {
        end();
      }
    })();
  }, [subIds, onBilling, end, t]);

  return { available: true, busy, priceOf, buyPlan, buyPack, restore };
}
