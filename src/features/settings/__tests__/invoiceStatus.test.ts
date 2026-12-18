import en from "@/l10n/en.json";
import { invoiceStatus } from "@/features/settings/invoiceStatus";

describe("invoiceStatus", () => {
  it("maps every Stripe status to a translated label and tone", () => {
    for (const status of ["paid", "open", "draft", "void", "uncollectible"]) {
      const known = invoiceStatus(status);
      expect(known).not.toBeNull();
      expect(en).toHaveProperty(known!.key);
    }
    expect(invoiceStatus("paid")?.tone).toBe("success");
    expect(invoiceStatus("uncollectible")?.tone).toBe("danger");
  });

  it("ignores case and returns null for unknown statuses", () => {
    expect(invoiceStatus("PAID")?.key).toBe("invStatusPaid");
    expect(invoiceStatus("refunded")).toBeNull();
  });
});
