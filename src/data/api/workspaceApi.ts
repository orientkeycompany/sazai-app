import { mobileRequest } from "@/data/api/httpClient";
import { AuthUserSchema, ServerError, type AuthUser } from "@/data/models/auth";
import {
  CompanySettingsSchema,
  WorkspaceListSchema,
  WorkspaceOptionsSchema,
  type CompanySettings,
  type CompanySettingsInput,
  type WorkspaceBusinessInput,
  type WorkspaceEntry,
  type WorkspaceOptions,
} from "@/data/models/workspace";

export const workspaceApi = {
  async listWorkspaces(): Promise<WorkspaceEntry[]> {
    const data = await mobileRequest({
      method: "GET",
      path: "workspaces",
      authenticated: true,
    });
    const parsed = WorkspaceListSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data.workspaces;
  },

  async getOptions(): Promise<WorkspaceOptions> {
    const data = await mobileRequest({
      method: "GET",
      path: "workspaces/options",
      authenticated: true,
    });
    const parsed = WorkspaceOptionsSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async saveBusiness(
    input: WorkspaceBusinessInput,
    create: boolean,
    currentWorkspaceId?: number | null,
  ): Promise<AuthUser> {
    const data = await mobileRequest({
      method: create ? "POST" : "PUT",
      path: create ? "workspaces" : "workspaces/business",
      authenticated: true,
      headers:
        !create && currentWorkspaceId != null
          ? { "X-Workspace-Id": String(currentWorkspaceId) }
          : undefined,
      body: {
        name: input.name,
        industry: input.industry ?? "",
        website_url: input.website_url ?? "",
        country: input.country ?? null,
        timezone: input.timezone,
        ai_language_preference: input.ai_language_preference,
        currency: input.currency,
      },
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async switchWorkspace(id: number): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "POST",
      path: `workspaces/${id}/switch`,
      authenticated: true,
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async getCompanySettings(): Promise<CompanySettings> {
    const data = await mobileRequest({
      method: "GET",
      path: "settings/company",
      authenticated: true,
    });
    const parsed = CompanySettingsSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async updateCompanySettings(
    input: CompanySettingsInput,
  ): Promise<CompanySettings> {
    const data = await mobileRequest({
      method: "PUT",
      path: "settings/company",
      authenticated: true,
      body: {
        name: input.name,
        website_url: input.website_url ?? "",
        phone_number: input.phone_number ?? "",
        industry: input.industry ?? "",
        company_size: input.company_size ?? "",
        country: input.country ?? "",
        timezone: input.timezone,
        currency: input.currency ?? "",
        business_description: input.business_description ?? "",
      },
    });
    const parsed = CompanySettingsSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async renameWorkspace(id: number, name: string): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "PUT",
      path: `workspaces/${id}`,
      authenticated: true,
      body: { name },
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async leaveWorkspace(id: number): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "POST",
      path: `workspaces/${id}/leave`,
      authenticated: true,
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async deleteWorkspace(id: number): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "DELETE",
      path: `workspaces/${id}`,
      authenticated: true,
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },
};
