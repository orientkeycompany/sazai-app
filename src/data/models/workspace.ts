import { z } from "zod";

import { AuthUserSchema } from "@/data/models/auth";

export const WorkspaceBusinessSchema = z.object({
  name: z.string(),
  industry: z.string().nullable().optional(),
  website_url: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  timezone: z.string().optional().default("UTC"),
  ai_language_preference: z.string().optional().default("auto"),
  currency: z.string().default("USD"),
});

export const WorkspaceOptionsSchema = z.object({
  timezones: z.array(z.string()),
  currencies: z.array(z.string()),
  languages: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
    }),
  ),
  business: WorkspaceBusinessSchema.nullable().optional(),
});

export type WorkspaceOptions = z.infer<typeof WorkspaceOptionsSchema>;

export interface WorkspaceBusinessInput {
  name: string;
  industry?: string;
  website_url?: string;
  country?: string | null;
  timezone: string;
  ai_language_preference: string;
  currency: string;
}

export const MobileFactorSetupSchema = z.object({
  user: AuthUserSchema,
  secret: z.string().nullable().optional(),
  otpauth_url: z.string().nullable().optional(),
  recovery_codes: z.array(z.string()).optional().default([]),
});

export type MobileFactorSetup = z.infer<typeof MobileFactorSetupSchema>;

export const WorkspaceEntrySchema = z.object({
  id: z.number(),
  name: z.string(),
  roleLabel: z.string().nullable().optional(),
  isCurrent: z.boolean().optional().default(false),
});

export type WorkspaceEntry = z.infer<typeof WorkspaceEntrySchema>;

export const WorkspaceListSchema = z.object({
  workspaces: z.array(WorkspaceEntrySchema),
});

export const CompanyTeamSchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string().optional().default(""),
  website_url: z.string().nullable().optional().default(""),
  phone_number: z.string().nullable().optional().default(""),
  industry: z.string().nullable().optional().default(""),
  company_size: z.string().nullable().optional().default(""),
  country: z.string().nullable().optional().default(""),
  timezone: z.string().optional().default("UTC"),
  currency: z.string().optional().default("USD"),
  business_description: z.string().nullable().optional().default(""),
});

export const CompanySettingsSchema = z.object({
  team: CompanyTeamSchema,
  industries: z.array(z.string()),
  company_sizes: z.array(z.string()),
  currencies: z.array(z.string()),
  timezones: z.array(z.string()),
  can_manage: z.boolean(),
});

export type CompanySettings = z.infer<typeof CompanySettingsSchema>;

export interface CompanySettingsInput {
  name: string;
  website_url?: string;
  phone_number?: string;
  industry?: string;
  company_size?: string;
  country?: string;
  timezone: string;
  currency?: string;
  business_description?: string;
}
