import type { BillingData } from "@/data/models/settings";
import {
  billingBlock,
  packProductIds,
  planProductId,
  subscriptionProductIds,
} from "@/features/settings/storeBilling";

type Plan = BillingData["plans"][number];
type Pack = BillingData["credit_packs"][number];

const plan = (ids?: { month?: string | null; year?: string | null }) => ({ apple_product_ids: ids }) as Plan;
const pack = (id?: string | null) => ({ apple_product_id: id }) as Pack;

describe("storeBilling helpers", () => {
  it("picks the product id for the interval", () => {
    const p = plan({ month: "m", year: "y" });
    expect(planProductId(p, "month")).toBe("m");
    expect(planProductId(p, "year")).toBe("y");
  });

  it("returns undefined when a product is not configured", () => {
    expect(planProductId(plan({ month: "m", year: null }), "year")).toBeUndefined();
    expect(planProductId(plan(), "month")).toBeUndefined();
  });

  it("lists only configured subscription and pack ids", () => {
    expect(subscriptionProductIds([plan({ month: "a", year: null }), plan({ month: "b", year: "c" }), plan()])).toEqual(["a", "b", "c"]);
    expect(packProductIds([pack("p"), pack(null), pack()])).toEqual(["p"]);
  });

  it("blocks the wrong payment path per device", () => {
    expect(billingBlock("stripe", true)).toBe("web");
    expect(billingBlock("apple", false)).toBe("apple");
    expect(billingBlock("apple", true)).toBeNull();
    expect(billingBlock("stripe", false)).toBeNull();
    expect(billingBlock("none", true)).toBeNull();
    expect(billingBlock("none", false)).toBeNull();
  });
});
