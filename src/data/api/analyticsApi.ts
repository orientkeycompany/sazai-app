import { parseOrThrow } from "@/data/api/cursor";
import { mobileDownload } from "@/data/api/download";
import { mobileRequest } from "@/data/api/httpClient";
import { AnalyticsSchema, type Analytics, type AnalyticsRange } from "@/data/models/analytics";

export const analyticsApi = {
  async metrics(range: AnalyticsRange): Promise<Analytics> {
    return parseOrThrow(AnalyticsSchema, await mobileRequest({ method: "GET", path: "analytics", query: { range }, authenticated: true, timeoutMs: 30_000 }));
  },

  /** Saves the range's CSV into the cache and returns its local uri. */
  exportCsv(range: AnalyticsRange): Promise<string> {
    return mobileDownload("analytics/export", `analytics-${range}.csv`, { range });
  },
};
