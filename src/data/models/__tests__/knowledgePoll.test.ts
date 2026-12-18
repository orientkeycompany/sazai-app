import { KNOWLEDGE_POLL_MS, knowledgePollInterval } from "../ai";

const page = (...statuses: string[]) => ({ items: statuses.map((status) => ({ status })) });

describe("knowledgePollInterval", () => {
  it("polls while any source is pending or processing", () => {
    expect(knowledgePollInterval([page("ready", "pending")])).toBe(KNOWLEDGE_POLL_MS);
    expect(knowledgePollInterval([page("ready"), page("processing")])).toBe(KNOWLEDGE_POLL_MS);
  });

  it("stops once every source is ready or failed", () => {
    expect(knowledgePollInterval([page("ready", "failed")])).toBe(false);
  });

  it("does not poll before the first page loads", () => {
    expect(knowledgePollInterval(undefined)).toBe(false);
    expect(knowledgePollInterval([])).toBe(false);
  });
});
