import { z } from "zod";

import { mobileEnvelope, type MobileRequestOptions } from "@/data/api/httpClient";
import { AuthUserSchema, ServerError, type AuthUser } from "@/data/models/auth";
import {
  AuditPageSchema,
  AvatarPresetsSchema,
  BillingActionSchema,
  BillingSchema,
  CannedResponsesSchema,
  CreatedApiKeySchema,
  DangerZoneSchema,
  DeliverySchema,
  ExportFileSchema,
  ExportOverviewSchema,
  FeedbackItemSchema,
  FeedbackOverviewSchema,
  IntegrationsSchema,
  MacrosSchema,
  NotificationPrefsSchema,
  ProfileOptionsSchema,
  SecurityCenterSchema,
  SecurityOverviewSchema,
  SessionsSchema,
  SlaSchema,
  SupportAccessSchema,
  TeamInboxesSchema,
  TeamOverviewSchema,
  TicketSettingsSchema,
  WebhookTestSchema,
  type NotificationPrefs,
} from "@/data/models/settings";

type Json = Record<string, unknown>;
type Body = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ServerError();
  return result.data;
}

async function send(
  method: MobileRequestOptions["method"],
  path: string,
  body?: Body,
  query?: MobileRequestOptions["query"],
): Promise<Json> {
  const envelope = await mobileEnvelope({ method, path, body, query, authenticated: true });
  return isRecord(envelope.data) ? envelope.data : {};
}

/** Cursor list `{data: [...], ...extras}` re-keyed as `{[key]: [...], ...extras}`. */
async function list(path: string, key: string): Promise<Json> {
  const envelope = await mobileEnvelope({
    method: "GET",
    path,
    query: { per_page: 50 },
    authenticated: true,
  });
  if (!Array.isArray(envelope.data)) throw new ServerError();
  const { data, links: _links, meta: _meta, ...extras } = envelope;
  return { ...extras, [key]: data };
}

function save(path: string, id: number | null, body: Body): Promise<Json> {
  return send(id == null ? "POST" : "PUT", id == null ? path : `${path}/${id}`, body);
}

const account = (data: unknown): AuthUser => parse(AuthUserSchema, data);

export interface AuditFilters {
  action?: string;
  userId?: number;
  search?: string;
}

const auditQuery = (filters: AuditFilters) => ({
  action: filters.action,
  user_id: filters.userId,
  search: filters.search?.trim(),
});

export const settingsApi = {
  /* Profile */
  async profileOptions() {
    return parse(ProfileOptionsSchema, await send("GET", "profile/options"));
  },
  async updateProfile(input: {
    name: string;
    email: string;
    job_title: string;
    phone: string;
  }): Promise<AuthUser> {
    return account(await send("PUT", "profile", input));
  },
  async updateLanguage(locale: string): Promise<AuthUser> {
    return account(await send("PUT", "profile/language", { locale }));
  },
  async updateRegion(input: {
    timezone: string;
    time_format: string;
    date_format: string;
    first_day_of_week: string;
  }): Promise<AuthUser> {
    return account(await send("PUT", "profile/region", input));
  },
  async avatarPresets() {
    return parse(AvatarPresetsSchema, await send("GET", "profile/avatar/presets")).presets;
  },
  async setAvatarPreset(presetPath: string): Promise<AuthUser> {
    return account(await send("POST", "profile/avatar", { preset_path: presetPath }));
  },
  async removeAvatar(): Promise<AuthUser> {
    return account(await send("DELETE", "profile/avatar"));
  },
  async uploadAvatar(file: { uri: string; name: string; type: string }): Promise<AuthUser> {
    const form = new FormData();
    form.append("avatar", file as unknown as Blob);
    const envelope = await mobileEnvelope({ method: "POST", path: "profile/avatar", body: form, authenticated: true, timeoutMs: 60_000 });
    return account(envelope.data);
  },

  /* Legal (public) */
  async legal(type: "terms" | "privacy"): Promise<string> {
    const envelope = await mobileEnvelope({ method: "GET", path: `legal/${type}` });
    return parse(z.looseObject({ body: z.string().min(1) }), envelope.data).body;
  },

  /* Notifications */
  async notificationPrefs() {
    return parse(NotificationPrefsSchema, await send("GET", "settings/notifications"));
  },
  async saveNotificationPrefs(prefs: NotificationPrefs) {
    return parse(
      NotificationPrefsSchema,
      await send("PUT", "settings/notifications", {
        email: prefs.email,
        in_app: prefs.in_app,
        push: prefs.push,
        sound_enabled: prefs.sound_enabled,
        sound_volume: prefs.sound_volume,
        sound_tone: prefs.sound_tone,
        quiet_hours_enabled: prefs.quiet_hours_enabled,
        quiet_hours_start: prefs.quiet_hours_start,
        quiet_hours_end: prefs.quiet_hours_end,
        quiet_hours_mute_sound: prefs.quiet_hours_mute_sound,
        quiet_hours_suppress_push: prefs.quiet_hours_suppress_push,
      }),
    );
  },
  async sendTestNotification(category?: string): Promise<void> {
    await send("POST", "settings/notifications/test", category ? { category } : undefined);
  },

  /* Security */
  async securityOverview() {
    return parse(SecurityOverviewSchema, await send("GET", "settings/security"));
  },
  async updatePassword(input: {
    current?: string;
    password: string;
    confirmation: string;
  }): Promise<AuthUser> {
    return account(
      await send("PUT", "settings/security/password", {
        ...(input.current ? { current_password: input.current } : {}),
        password: input.password,
        password_confirmation: input.confirmation,
      }),
    );
  },
  async sendPhoneCode(input: {
    password: string;
    purpose: string;
    channel: string;
    phone?: string;
  }): Promise<void> {
    await send("POST", "auth/phone-factor/send", input);
  },
  async verifyPhoneCode(input: {
    password: string;
    code?: string;
    recovery_code?: string;
  }): Promise<string[] | null> {
    const data = await send("POST", "auth/phone-factor/verify", input);
    return Array.isArray(data.recovery_codes) ? (data.recovery_codes as string[]) : null;
  },
  async disablePhoneFactor(password: string): Promise<void> {
    await send("DELETE", "auth/phone-factor", { password });
  },
  async sessions() {
    return parse(SessionsSchema, await send("GET", "settings/sessions")).sessions;
  },
  async revokeSession(kind: string, id: string): Promise<void> {
    await send("DELETE", `settings/sessions/${kind}/${encodeURIComponent(id)}`);
  },
  async revokeOtherSessions(password?: string): Promise<void> {
    await send("POST", "settings/sessions/revoke-others", password ? { password } : undefined);
  },
  async securityCenter() {
    return parse(SecurityCenterSchema, await send("GET", "settings/security-center"));
  },
  async grantSupportAccess(hours: number) {
    return parse(
      SupportAccessSchema,
      await send("POST", "settings/security-center/support-access/grant", { hours }),
    );
  },
  async revokeSupportAccess() {
    return parse(
      SupportAccessSchema,
      await send("POST", "settings/security-center/support-access/revoke"),
    );
  },
  async auditLogs(filters: AuditFilters, cursor?: string) {
    const envelope = await mobileEnvelope({
      method: "GET",
      path: "settings/audit-logs",
      query: { ...auditQuery(filters), cursor },
      authenticated: true,
    });
    return parse(AuditPageSchema, envelope);
  },
  async exportAuditLogs(filters: AuditFilters): Promise<string> {
    const data = await send("GET", "settings/audit-logs/export", undefined, auditQuery(filters));
    return JSON.stringify(data.logs ?? [], null, 2);
  },

  /* Team */
  async team() {
    return parse(TeamOverviewSchema, await send("GET", "settings/team"));
  },
  async invite(emails: string[], role: string) {
    return parse(
      TeamOverviewSchema,
      await send("POST", "settings/team/invitations", { emails, role }),
    );
  },
  async revokeInvitation(id: number): Promise<void> {
    await send("DELETE", `settings/team/invitations/${id}`);
  },
  async changeMemberRole(userId: number, role: string) {
    return parse(
      TeamOverviewSchema,
      await send("PUT", `settings/team/members/${userId}`, { role }),
    );
  },
  async setMemberChannels(userId: number, channelIds: string[] | null) {
    return parse(
      TeamOverviewSchema,
      await send("PUT", `settings/team/members/${userId}`, { channel_access: channelIds }),
    );
  },
  async removeMember(userId: number): Promise<void> {
    await send("DELETE", `settings/team/members/${userId}`);
  },

  /* Inbox */
  async teamInboxes() {
    return parse(TeamInboxesSchema, await list("settings/inbox/team-inboxes", "inboxes"));
  },
  saveTeamInbox: (id: number | null, body: Body) => save("settings/inbox/team-inboxes", id, body),
  deleteTeamInbox: (id: number) => send("DELETE", `settings/inbox/team-inboxes/${id}`),

  async cannedResponses() {
    return parse(CannedResponsesSchema, await list("settings/canned-responses", "responses"));
  },
  saveCannedResponse: (id: number | null, body: Body) =>
    save("settings/canned-responses", id, body),
  deleteCannedResponse: (id: number) => send("DELETE", `settings/canned-responses/${id}`),
  loadStarterReplies: () => send("POST", "settings/canned-responses/starter-pack"),

  async macros() {
    return parse(MacrosSchema, await list("settings/inbox/macros", "macros"));
  },
  saveMacro: (id: number | null, body: Body) =>
    save("settings/inbox/macros", id, { icon: "bolt", ...body }),
  deleteMacro: (id: number) => send("DELETE", `settings/inbox/macros/${id}`),

  async ticketSettings() {
    return parse(TicketSettingsSchema, await send("GET", "settings/inbox/tickets"));
  },
  saveTicketSettings: (body: Body) => send("PUT", "settings/inbox/tickets", body),

  async slas() {
    return parse(SlaSchema, await list("settings/inbox/slas", "policies"));
  },
  saveSla: (id: number | null, body: Body) => save("settings/inbox/slas", id, body),
  toggleSla: (id: number) => send("POST", `settings/inbox/slas/${id}/toggle`),
  deleteSla: (id: number) => send("DELETE", `settings/inbox/slas/${id}`),

  /* Delivery */
  async delivery() {
    return parse(DeliverySchema, await send("GET", "delivery"));
  },
  saveDeliverySettings: (currency: string, aiTakesOrders: boolean) =>
    send("PUT", "delivery/settings", { currency, ai_takes_orders: aiTakesOrders }),
  saveZone: (id: number | null, body: Body) => save("delivery/zones", id, body),
  deleteZone: (id: number) => send("DELETE", `delivery/zones/${id}`),

  /* Integrations */
  async integrations() {
    const [overview, keys, hooks] = await Promise.all([
      send("GET", "settings/integrations"),
      list("settings/integrations/api-keys", "api_keys"),
      list("settings/integrations/webhooks", "webhooks"),
    ]);
    return parse(IntegrationsSchema, {
      ...overview,
      api_keys: keys.api_keys,
      webhooks: hooks.webhooks,
    });
  },
  async createApiKey(name: string) {
    return parse(
      CreatedApiKeySchema,
      await send("POST", "settings/integrations/api-keys", { name, abilities: ["*"] }),
    );
  },
  revokeApiKey: (id: number) => send("DELETE", `settings/integrations/api-keys/${id}`),
  saveWebhook: (id: number | null, body: Body) => save("settings/integrations/webhooks", id, body),
  deleteWebhook: (id: number) => send("DELETE", `settings/integrations/webhooks/${id}`),
  async testWebhook(id: number) {
    return parse(WebhookTestSchema, await send("POST", `settings/integrations/webhooks/${id}/test`));
  },

  /* Billing */
  async billing() {
    return parse(BillingSchema, await send("GET", "settings/billing"));
  },
  async checkout(plan: string, interval: string) {
    return parse(
      BillingActionSchema,
      await send("POST", "settings/billing/checkout", { plan, interval }),
    );
  },
  async checkoutCreditPack(pack: string) {
    return parse(
      BillingActionSchema,
      await send("POST", "settings/billing/checkout-credit-pack", { pack }),
    );
  },
  /** Verifies an App Store signed transaction (JWS) and applies the purchase. */
  async appleVerify(signedTransaction: string) {
    return parse(
      BillingSchema,
      await send("POST", "settings/billing/apple/verify", { signed_transaction: signedTransaction }),
    );
  },
  /** Re-links App Store subscriptions found on the device to this workspace. */
  async appleRestore(signedTransactions: string[]) {
    return parse(
      BillingSchema,
      await send("POST", "settings/billing/apple/restore", { signed_transactions: signedTransactions }),
    );
  },
  async changePlan(plan: string, interval?: string) {
    return parse(
      BillingSchema,
      await send("POST", "settings/billing/change-plan", {
        plan,
        ...(interval ? { interval } : {}),
      }),
    );
  },
  async cancelSubscription(reason?: string, comment?: string) {
    return parse(
      BillingSchema,
      await send("POST", "settings/billing/cancel", {
        ...(reason ? { reason } : {}),
        ...(comment ? { comment } : {}),
      }),
    );
  },
  async resumeSubscription() {
    return parse(BillingSchema, await send("POST", "settings/billing/resume"));
  },
  async portalUrl(flow?: string): Promise<string> {
    const data = await send("POST", "settings/billing/portal", flow ? { flow } : undefined);
    return String(data.portal_url ?? "");
  },
  async invoiceUrl(invoiceId: string): Promise<string> {
    const data = await send("GET", `settings/billing/invoices/${encodeURIComponent(invoiceId)}`);
    return String(data.pdf_url ?? "");
  },

  /* Data export */
  async exportOverview() {
    return parse(ExportOverviewSchema, await send("GET", "settings/export"));
  },
  async exportFile(kind: "account" | "ai"): Promise<{ filename: string; json: string }> {
    const file = parse(ExportFileSchema, await send("GET", `settings/export/${kind}`));
    return {
      filename: file.filename ?? `saz-ai-${kind}-export.json`,
      json: JSON.stringify(file.payload ?? {}, null, 2),
    };
  },

  /* Feedback */
  async feedback() {
    return parse(FeedbackOverviewSchema, await list("settings/feedback", "submissions"));
  },
  async submitFeedback(input: {
    category: string;
    rating: number;
    subject: string;
    message: string;
  }) {
    return parse(FeedbackItemSchema, await send("POST", "settings/feedback", input));
  },
  async replyFeedback(id: number, message: string) {
    return parse(
      FeedbackItemSchema,
      await send("POST", `settings/feedback/${id}/reply`, { message }),
    );
  },

  /* Danger zone */
  async dangerZone() {
    return parse(DangerZoneSchema, await send("GET", "settings/danger-zone"));
  },
  async deleteAccount(input: { password?: string; confirm_email?: string }): Promise<void> {
    await send("DELETE", "settings/danger-zone", input);
  },
};
