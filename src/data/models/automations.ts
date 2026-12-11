import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const num = z.coerce.number().nullish().transform((v) => v ?? 0);
const flag = z.boolean().nullish().transform((v) => v ?? false);

export const TRIGGER_TYPES = ["keyword", "new_conversation", "ig_comment", "tag_added"] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];
export const STEP_TYPES = ["send_message", "ask_question", "condition", "wait", "tag_contact", "assign_agent", "http_webhook", "handoff_ai"] as const;
export type StepType = (typeof STEP_TYPES)[number];
export const AUTOMATION_TEMPLATES = ["welcome", "catalog", "urgent"] as const;
export type AutomationTemplate = (typeof AUTOMATION_TEMPLATES)[number];
export const CONDITION_OPERATORS = ["==", "!=", "contains", ">", "<"] as const;
export const WAIT_UNITS = ["minutes", "hours", "days"] as const;
/** Backend cap, counted across nested condition branches. */
export const MAX_STEPS = 15;

export interface FlowStep {
  type: StepType;
  data: Record<string, string | number>;
  true?: FlowStep[];
  false?: FlowStep[];
}

const StepSchema: z.ZodType<FlowStep> = z.lazy(() =>
  z.object({
    type: z.enum(STEP_TYPES),
    data: z
      .preprocess((v) => (Array.isArray(v) ? {} : v), z.record(z.string(), z.union([z.string(), z.number()]).nullish()).nullish())
      // Laravel stores blank optional fields as null.
      .transform((v) => Object.fromEntries(Object.entries(v ?? {}).map(([k, x]) => [k, x ?? ""]))),
    true: z.array(StepSchema).optional(),
    false: z.array(StepSchema).optional(),
  }),
);

export const TriggerConfigSchema = z
  .preprocess(
    (v) => (Array.isArray(v) ? {} : v),
    z
      .looseObject({
        keywords: z.array(z.string()).nullish(),
        match_type: z.enum(["contains", "exact"]).nullish(),
        tag: z.string().nullish(),
      })
      .nullish(),
  )
  .transform((v) => ({ keywords: v?.keywords ?? [], match_type: v?.match_type ?? "contains", tag: v?.tag ?? "" }));
export type TriggerConfig = z.output<typeof TriggerConfigSchema>;

const AssigneeSchema = z.looseObject({ id: z.number(), name: text });
export type Assignee = z.output<typeof AssigneeSchema>;
const assignees = z.array(AssigneeSchema).nullish().transform((v) => v ?? []);

export const FlowSummarySchema = z.looseObject({
  id: z.coerce.string(),
  name: text,
  is_active: flag,
  trigger_type: z.enum(TRIGGER_TYPES).catch("keyword"),
});
export type FlowSummary = z.output<typeof FlowSummarySchema>;

export const AutomationsOverviewSchema = z.looseObject({
  flows: z.array(FlowSummarySchema).nullish().transform((v) => v ?? []),
  stats: z
    .looseObject({ active: num, total_runs: num, failed: num, success_rate: num })
    .nullish()
    .transform((v) => v ?? { active: 0, total_runs: 0, failed: 0, success_rate: 100 }),
  can_manage: flag,
  assignees,
});
export type AutomationsOverview = z.output<typeof AutomationsOverviewSchema>;

export const FlowSchema = FlowSummarySchema.extend({
  trigger_config: TriggerConfigSchema,
  steps: z.array(StepSchema).nullish().transform((v) => v ?? []),
  can_edit: flag,
  assignees,
});
export type Flow = z.output<typeof FlowSchema>;

/** Steps including nested condition branches. */
export function countSteps(steps: FlowStep[]): number {
  return steps.reduce((n, s) => n + 1 + countSteps(s.true ?? []) + countSteps(s.false ?? []), 0);
}
