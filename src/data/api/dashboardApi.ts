import { mobileRequest } from "@/data/api/httpClient";
import { ServerError } from "@/data/models/auth";
import { DashboardSchema, type Dashboard } from "@/data/models/dashboard";

export const dashboardApi = {
  async get(): Promise<Dashboard> {
    const data = await mobileRequest({ method: "GET", path: "dashboard", authenticated: true });
    const parsed = DashboardSchema.safeParse(data);
    if (!parsed.success) throw new ServerError();
    return parsed.data;
  },
};
