import { parseOrThrow } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import {
  AutomationsOverviewSchema,
  FlowSchema,
  type AutomationsOverview,
  type AutomationTemplate,
  type Flow,
  type FlowStep,
  type TriggerConfig,
  type TriggerType,
} from "@/data/models/automations";

export interface FlowInput {
  name: string;
  is_active: boolean;
  trigger_type: TriggerType;
  trigger_config: TriggerConfig;
  steps: FlowStep[];
}

/** Backend accepts only the config keys the trigger needs. */
export function triggerConfigBody(type: TriggerType, config: TriggerConfig): Record<string, unknown> {
  if (type === "keyword") {
    return { keywords: config.keywords.map((k) => k.trim()).filter(Boolean), match_type: config.match_type };
  }
  if (type === "tag_added") return { tag: config.tag.trim() };
  return {};
}

const flow = (data: unknown) => parseOrThrow(FlowSchema, data);
const body = (input: FlowInput) => ({
  name: input.name.trim(),
  is_active: input.is_active,
  trigger_type: input.trigger_type,
  trigger_config: triggerConfigBody(input.trigger_type, input.trigger_config),
  steps: input.steps,
});

export const automationsApi = {
  async overview(): Promise<AutomationsOverview> {
    return parseOrThrow(AutomationsOverviewSchema, await mobileRequest({ method: "GET", path: "automations", authenticated: true }));
  },

  async show(id: string): Promise<Flow> {
    return flow(await mobileRequest({ method: "GET", path: `automations/${id}`, authenticated: true }));
  },

  async fromTemplate(template: AutomationTemplate): Promise<Flow> {
    return flow(await mobileRequest({ method: "POST", path: "automations", body: { template }, authenticated: true }));
  },

  async save(id: string | null, input: FlowInput): Promise<Flow> {
    return flow(
      await mobileRequest({
        method: id ? "PUT" : "POST",
        path: id ? `automations/${id}` : "automations",
        body: body(input),
        authenticated: true,
      }),
    );
  },

  async toggle(id: string): Promise<boolean> {
    const data = await mobileRequest({ method: "POST", path: `automations/${id}/toggle`, authenticated: true });
    return data.is_active === true;
  },

  async remove(id: string): Promise<void> {
    await mobileRequest({ method: "DELETE", path: `automations/${id}`, authenticated: true });
  },
};
