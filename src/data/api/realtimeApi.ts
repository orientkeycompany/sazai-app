import { parseOrThrow } from "@/data/api/cursor";
import { mobileEnvelope, mobileRequest } from "@/data/api/httpClient";
import {
  BadgesSchema,
  ChannelAuthSchema,
  type Badges,
  type ChannelAuth,
} from "@/data/models/notifications";

export const realtimeApi = {
  async badges(): Promise<Badges> {
    return parseOrThrow(BadgesSchema, await mobileRequest({ method: "GET", path: "badges", authenticated: true }));
  },

  /** Marks the user active in-app for ~75s so duplicate pushes are suppressed. */
  async presencePing(): Promise<void> {
    await mobileEnvelope({ method: "POST", path: "presence/ping", authenticated: true });
  },

  /** Signs a private/presence channel join; Laravel returns the raw `{auth}` body. */
  async broadcastingAuth(socketId: string, channel: string): Promise<ChannelAuth> {
    const body = await mobileEnvelope({
      method: "POST",
      path: "broadcasting/auth",
      body: { socket_id: socketId, channel_name: channel },
      authenticated: true,
    });
    return parseOrThrow(ChannelAuthSchema, body);
  },

  async registerPushToken(token: string, platform: "android" | "ios"): Promise<void> {
    await mobileEnvelope({ method: "POST", path: "push-tokens", body: { token, platform }, authenticated: true });
  },

  async deletePushToken(token: string): Promise<void> {
    await mobileEnvelope({ method: "DELETE", path: "push-tokens", body: { token }, authenticated: true });
  },
};
