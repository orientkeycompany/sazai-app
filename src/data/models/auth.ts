import { z } from "zod";

export const AuthUserSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string().email(),
  email_verified: z.boolean(),
  two_factor: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  workspace_id: z.number().nullable().optional(),
  workspace_name: z.string().nullable().optional(),
  workspace_currency: z.string().nullable().optional(),
  workspace_setup_required: z.boolean().optional().default(false),
  can_set_up_workspace: z.boolean().optional().default(true),
  job_title: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  locale: z.string().optional().default("en"),
  timezone: z.string().optional().default("UTC"),
  time_format: z.string().optional().default("12h"),
  date_format: z.string().optional().default("Y-m-d"),
  first_day_of_week: z.string().optional().default("monday"),
  has_password: z.boolean().optional().default(true),
  workspace_role: z.string().nullable().optional(),
  workspace_permissions: z.array(z.string()).optional().default([]),
  workspace_subscribed: z.boolean().optional().default(false),
  workspace_plan: z.string().nullable().optional(),
  workspace_plan_name: z.string().nullable().optional(),
  workspace_access_status: z.string().nullable().optional(),
  workspace_on_trial: z.boolean().optional().default(false),
  workspace_trial_days_left: z.number().nullable().optional(),
  workspace_slug: z.string().nullable().optional(),
});

export type AuthUser = z.infer<typeof AuthUserSchema>;

export const MobileChallengeSchema = z.object({
  challenge: z.string(),
  factor: z.string(),
  channels: z.array(z.string()),
  expires_at: z.string(),
});

export type MobileChallenge = z.infer<typeof MobileChallengeSchema>;

export const SocialRegistrationSchema = z.object({
  registration_ticket: z.string(),
  email: z.string().email(),
  name: z.string(),
});

export type SocialRegistration = z.infer<typeof SocialRegistrationSchema>;

export type AuthErrorCode =
  | "invalidCredentials"
  | "sessionExpired"
  | "rateLimited"
  | "challengeExpired"
  | "passwordRejected"
  | "invalidCode"
  | "emailTaken"
  | "validation"
  | "cancelled";

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export class NetworkError extends AppError {
  constructor(message = "Could not connect to the server") {
    super(message);
    this.name = "NetworkError";
  }
}

export class ServerError extends AppError {
  constructor(
    public readonly statusCode?: number,
    public readonly serverMessage?: string,
  ) {
    super(serverMessage ?? "Server error");
    this.name = "ServerError";
  }
}

export class AuthError extends AppError {
  constructor(
    public readonly code: AuthErrorCode,
    public readonly serverMessage?: string,
  ) {
    super(serverMessage ?? code);
    this.name = "AuthError";
  }
}

export class TwoFactorRequiredError extends AppError {
  constructor(public readonly challenge: MobileChallenge) {
    super("Two-factor authentication required");
    this.name = "TwoFactorRequiredError";
  }
}

export class SocialRegistrationRequiredError extends AppError {
  constructor(public readonly registration: SocialRegistration) {
    super("Social registration completion required");
    this.name = "SocialRegistrationRequiredError";
  }
}
