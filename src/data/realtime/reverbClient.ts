export type EventHandler = (payload: Record<string, unknown>) => void;

/** `{auth, channel_data?}` for a private channel join. */
export type Authorizer = (socketId: string, channel: string) => Promise<{ auth: string; channel_data?: string | null }>;

/** The server refused this user a private channel; retrying cannot help. */
export class ChannelDenied extends Error {
  constructor(public readonly channel: string) {
    super(`Channel auth denied (${channel}).`);
    this.name = "ChannelDenied";
  }
}

/** Minimal socket surface, so tests can drive the client without a network. */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export type SocketFactory = (url: string) => SocketLike;

interface Options {
  host: string;
  port: number;
  scheme: "ws" | "wss";
  appKey: string;
  /** Sent as the Origin header; Reverb only accepts its allowed_origins. */
  origin?: string;
  authorize: Authorizer;
  createSocket?: SocketFactory;
  /** Events sent while offline are lost: re-fetch here. */
  onReconnected?: () => void;
}

const BACKOFF_SECONDS = [1, 2, 4, 8, 16, 30];
const PONG_TIMEOUT_MS = 15_000;
const CONNECT_TIMEOUT_MS = 15_000;

/** Laravel Reverb client (Pusher protocol 7): private channels, ping/pong liveness, reconnect with backoff. */
export class ReverbClient {
  private socket: SocketLike | null = null;
  private socketId: string | null = null;
  private connecting: Promise<void> | null = null;
  private resolveConnect: (() => void) | null = null;
  private rejectConnect: ((e: Error) => void) | null = null;
  private readonly listeners = new Map<string, EventHandler>();
  private readonly channels = new Set<string>();
  private readonly joined = new Set<string>();
  private closedByUser = false;
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private activityTimer: ReturnType<typeof setTimeout> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private activityMs = 30_000;

  constructor(private readonly options: Options) {}

  get isConnected(): boolean {
    return this.socket !== null && this.socketId !== null;
  }

  get url(): string {
    const { scheme, host, port, appKey } = this.options;
    return `${scheme}://${host}:${port}/app/${appKey}?protocol=7&client=react-native&version=1.0.0&flash=false`;
  }

  connect(): Promise<void> {
    if (this.isConnected) return Promise.resolve();
    if (this.connecting) return this.connecting;
    if (!this.options.appKey) return Promise.reject(new Error("Reverb app key is missing."));
    this.closedByUser = false;
    const origin = this.options.origin;
    const create =
      this.options.createSocket ??
      ((url: string) =>
        // React Native's WebSocket takes headers as a third argument.
        new (WebSocket as unknown as new (u: string, p: undefined, o: { headers: Record<string, string> }) => SocketLike)(
          url,
          undefined,
          { headers: origin ? { Origin: origin } : {} },
        ));

    this.connecting = new Promise<void>((resolve, reject) => {
      const socket = create(this.url);
      this.socket = socket;
      socket.onmessage = (event) => this.onFrame(event.data);
      socket.onclose = () => this.onClosed();
      socket.onerror = () => undefined;
      const timer = setTimeout(() => reject(new Error("Socket handshake timed out.")), CONNECT_TIMEOUT_MS);
      const clear = () => clearTimeout(timer);
      this.resolveConnect = () => {
        clear();
        resolve();
      };
      this.rejectConnect = (e) => {
        clear();
        reject(e);
      };
    }).finally(() => {
      this.connecting = null;
      this.resolveConnect = null;
      this.rejectConnect = null;
    });
    this.connecting.catch(() => this.teardown());
    return this.connecting;
  }

  /** Joins `channel` (signed when private) and routes `handlers` by event name. */
  async subscribe(channel: string, handlers: Record<string, EventHandler>): Promise<void> {
    for (const [event, handler] of Object.entries(handlers)) this.listeners.set(`${channel}|${event}`, handler);
    this.channels.add(channel);
    try {
      if (!this.isConnected) await this.connect();
      await this.join(channel);
    } catch (error) {
      // A refused channel must not stay queued: every reconnect would retry it.
      if (error instanceof ChannelDenied) this.unsubscribe(channel);
      throw error;
    }
  }

  unsubscribe(channel: string): void {
    this.channels.delete(channel);
    if (this.joined.delete(channel) && this.socket) {
      this.send({ event: "pusher:unsubscribe", data: { channel } });
    }
    for (const key of [...this.listeners.keys()]) if (key.startsWith(`${channel}|`)) this.listeners.delete(key);
  }

  disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    for (const channel of [...this.channels]) this.unsubscribe(channel);
    this.listeners.clear();
    this.teardown();
  }

  /** On app resume: ping a live socket, or reconnect a dead one. */
  checkAlive(): void {
    if (this.closedByUser) return;
    if (!this.isConnected) {
      if (!this.connecting && !this.reconnectTimer) {
        this.attempt = 0;
        this.scheduleReconnect();
      }
      return;
    }
    this.ping();
  }

  private async join(channel: string): Promise<void> {
    if (this.joined.has(channel) || !this.channels.has(channel)) return;
    const socketId = this.socketId;
    if (!socketId) return;
    const isPrivate = channel.startsWith("private-") || channel.startsWith("presence-");
    const auth = isPrivate ? await this.options.authorize(socketId, channel) : {};
    // A reconnect or unsubscribe while signing makes this join stale.
    if (socketId !== this.socketId || !this.channels.has(channel)) return;
    this.send({ event: "pusher:subscribe", data: { channel, ...auth } });
    this.joined.add(channel);
  }

  private onClosed(): void {
    const wasConnected = this.socketId !== null;
    this.stopActivity();
    this.socket = null;
    this.socketId = null;
    this.joined.clear();
    this.rejectConnect?.(new Error("Socket closed before handshake."));
    if (wasConnected && !this.closedByUser) this.scheduleReconnect();
  }

  private teardown(): void {
    this.stopActivity();
    const socket = this.socket;
    this.socket = null;
    this.socketId = null;
    this.joined.clear();
    if (socket) {
      socket.onclose = null;
      socket.onmessage = null;
      try {
        socket.close();
      } catch {
        // Already closed.
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const seconds = BACKOFF_SECONDS[Math.min(this.attempt, BACKOFF_SECONDS.length - 1)];
    this.attempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.reconnect();
    }, seconds * 1000);
  }

  private async reconnect(): Promise<void> {
    if (this.closedByUser) return;
    try {
      await this.connect();
      this.attempt = 0;
      // A new socket id needs fresh auth for every private channel.
      for (const channel of [...this.channels]) {
        try {
          await this.join(channel);
        } catch (error) {
          if (error instanceof ChannelDenied) {
            this.unsubscribe(channel);
            continue;
          }
          this.teardown();
          if (!this.closedByUser) this.scheduleReconnect();
          return;
        }
      }
      this.options.onReconnected?.();
    } catch {
      if (!this.closedByUser) this.scheduleReconnect();
    }
  }

  private armActivity(): void {
    if (this.pongTimer) clearTimeout(this.pongTimer);
    this.pongTimer = null;
    if (this.activityTimer) clearTimeout(this.activityTimer);
    this.activityTimer = setTimeout(() => this.ping(), this.activityMs);
  }

  private ping(): void {
    if (!this.socket || this.pongTimer) return;
    try {
      this.send({ event: "pusher:ping", data: {} });
    } catch {
      this.onDead();
      return;
    }
    this.pongTimer = setTimeout(() => this.onDead(), PONG_TIMEOUT_MS);
  }

  private stopActivity(): void {
    if (this.activityTimer) clearTimeout(this.activityTimer);
    if (this.pongTimer) clearTimeout(this.pongTimer);
    this.activityTimer = null;
    this.pongTimer = null;
  }

  private onDead(): void {
    this.teardown();
    if (!this.closedByUser) this.scheduleReconnect();
  }

  private onFrame(raw: unknown): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : String(raw)) as Record<string, unknown>;
    } catch {
      return; // Malformed frame: ignore, never kill the listener.
    }
    const event = typeof msg.event === "string" ? msg.event : "";
    if (!event) return;
    this.armActivity();
    switch (event) {
      case "pusher:connection_established": {
        const data = asRecord(msg.data);
        this.socketId = typeof data.socket_id === "string" ? data.socket_id : null;
        const timeout = Number(data.activity_timeout);
        if (Number.isFinite(timeout) && timeout > 0) this.activityMs = Math.min(120, Math.max(10, timeout)) * 1000;
        this.armActivity();
        this.resolveConnect?.();
        return;
      }
      case "pusher:ping":
        this.send({ event: "pusher:pong", data: {} });
        return;
      case "pusher:pong":
      case "pusher:subscription_succeeded":
      case "pusher_internal:subscription_succeeded":
      case "pusher:subscription_error":
      case "pusher:error":
        return;
      default: {
        const channel = typeof msg.channel === "string" ? msg.channel : "";
        // Events without broadcastAs arrive namespaced (App\Events\X); match the bare name too.
        const handler =
          this.listeners.get(`${channel}|${event}`) ?? this.listeners.get(`${channel}|${event.split("\\").pop()}`);
        try {
          handler?.(asRecord(msg.data));
        } catch {
          // A broken handler must not stop the socket.
        }
      }
    }
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.socket) throw new Error("Socket is not connected.");
    this.socket.send(JSON.stringify(payload));
  }
}

function asRecord(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  if (typeof data === "string" && data) {
    try {
      const parsed: unknown = JSON.parse(data);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      // Not JSON.
    }
  }
  return {};
}
