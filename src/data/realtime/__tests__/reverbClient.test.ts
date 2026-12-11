import { ChannelDenied, ReverbClient, type SocketLike } from "@/data/realtime/reverbClient";

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: Record<string, unknown>[] = [];
  closed = false;
  constructor(public url: string) {}
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.closed = true;
  }
  serve(frame: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
  establish(socketId: string) {
    this.serve({ event: "pusher:connection_established", data: JSON.stringify({ socket_id: socketId, activity_timeout: 30 }) });
  }
}

const clients: ReverbClient[] = [];
afterEach(() => {
  while (clients.length) clients.pop()?.disconnect();
});

/** Lets pending promise callbacks run; safe under fake timers. */
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function setup(authorize = jest.fn(async (socketId: string, channel: string) => ({ auth: `key:${socketId}:${channel}` }))) {
  const sockets: FakeSocket[] = [];
  const onReconnected = jest.fn();
  const client = new ReverbClient({
    host: "reverb.test",
    port: 8080,
    scheme: "ws",
    appKey: "app-key",
    authorize,
    onReconnected,
    createSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
  });
  clients.push(client);
  return { client, sockets, authorize, onReconnected };
}

describe("ReverbClient", () => {
  it("connects with the Pusher 7 URL and resolves on connection_established", async () => {
    const { client, sockets } = setup();
    const done = client.connect();
    expect(sockets[0].url).toBe("ws://reverb.test:8080/app/app-key?protocol=7&client=react-native&version=1.0.0&flash=false");
    sockets[0].establish("1.1");
    await done;
    expect(client.isConnected).toBe(true);
  });

  it("signs private channels with the socket id and routes events, including namespaced names", async () => {
    const { client, sockets, authorize } = setup();
    const received = jest.fn();
    const legacy = jest.fn();
    const joining = client.subscribe("private-teams.10", { "message.sent": received, MessageReceived: legacy });
    sockets[0].establish("1.1");
    await joining;
    expect(authorize).toHaveBeenCalledWith("1.1", "private-teams.10");
    expect(sockets[0].sent).toContainEqual({
      event: "pusher:subscribe",
      data: { channel: "private-teams.10", auth: "key:1.1:private-teams.10" },
    });
    sockets[0].serve({ event: "message.sent", channel: "private-teams.10", data: JSON.stringify({ id: "5" }) });
    sockets[0].serve({ event: "App\\Events\\MessageReceived", channel: "private-teams.10", data: { id: "6" } });
    sockets[0].serve({ event: "message.sent", channel: "private-other", data: {} });
    expect(received).toHaveBeenCalledWith({ id: "5" });
    expect(legacy).toHaveBeenCalledWith({ id: "6" });
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("answers server pings and ignores malformed frames", async () => {
    const { client, sockets } = setup();
    const done = client.connect();
    sockets[0].establish("1.1");
    await done;
    sockets[0].onmessage?.({ data: "not json" });
    sockets[0].serve({ event: "pusher:ping", data: {} });
    expect(sockets[0].sent).toContainEqual({ event: "pusher:pong", data: {} });
  });

  it("drops a refused channel so reconnects never retry it", async () => {
    const authorize = jest.fn(async (_socketId: string, channel: string) => {
      throw new ChannelDenied(channel);
    });
    const { client, sockets } = setup(authorize);
    const joining = client.subscribe("private-teams.10", { x: jest.fn() });
    sockets[0].establish("1.1");
    await expect(joining).rejects.toBeInstanceOf(ChannelDenied);
    sockets[0].serve({ event: "x", channel: "private-teams.10", data: {} });
    expect(sockets[0].sent.some((f) => f.event === "pusher:subscribe")).toBe(false);
  });

  it("unsubscribes and stops routing", async () => {
    const { client, sockets } = setup();
    const handler = jest.fn();
    const joining = client.subscribe("private-teams.10", { e: handler });
    sockets[0].establish("1.1");
    await joining;
    client.unsubscribe("private-teams.10");
    expect(sockets[0].sent).toContainEqual({ event: "pusher:unsubscribe", data: { channel: "private-teams.10" } });
    sockets[0].serve({ event: "e", channel: "private-teams.10", data: {} });
    expect(handler).not.toHaveBeenCalled();
  });

  it("reconnects after a drop and re-joins with fresh auth", async () => {
    jest.useFakeTimers({ doNotFake: ["setImmediate", "nextTick"] });
    try {
      const { client, sockets, authorize, onReconnected } = setup();
      const joining = client.subscribe("private-teams.10", { e: jest.fn() });
      sockets[0].establish("1.1");
      await joining;

      sockets[0].onclose?.();
      expect(client.isConnected).toBe(false);
      jest.advanceTimersByTime(1000);
      expect(sockets).toHaveLength(2);
      sockets[1].establish("2.2");
      await flush();

      expect(authorize).toHaveBeenLastCalledWith("2.2", "private-teams.10");
      expect(sockets[1].sent).toContainEqual({
        event: "pusher:subscribe",
        data: { channel: "private-teams.10", auth: "key:2.2:private-teams.10" },
      });
      expect(onReconnected).toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("refuses to connect without an app key", async () => {
    const client = new ReverbClient({ host: "h", port: 1, scheme: "ws", appKey: "", authorize: jest.fn() });
    await expect(client.connect()).rejects.toThrow("app key");
  });
});
