import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react-native";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { OptionPickerModal } from "@/components/ui/OptionPickerModal";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { cn } from "@/core/utils/cn";
import { CONDITION_OPERATORS, STEP_TYPES, WAIT_UNITS, type Assignee, type FlowStep, type StepType } from "@/data/models/automations";
import { useThemeColors } from "@/features/settings/theme";

const pascal = (s: string) =>
  s
    .split("_")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
export const stepLabel = (type: StepType) => `flowStep${pascal(type)}`;

const DEFAULTS: Record<StepType, () => FlowStep> = {
  send_message: () => ({ type: "send_message", data: { text: "" } }),
  ask_question: () => ({ type: "ask_question", data: { text: "", variable: "answer" } }),
  condition: () => ({ type: "condition", data: { variable: "", operator: "==", value: "" }, true: [], false: [] }),
  wait: () => ({ type: "wait", data: { duration: 1, unit: "hours" } }),
  tag_contact: () => ({ type: "tag_contact", data: { tag: "" } }),
  assign_agent: () => ({ type: "assign_agent", data: {} }),
  http_webhook: () => ({ type: "http_webhook", data: { url: "https://" } }),
  handoff_ai: () => ({ type: "handoff_ai", data: { custom_instruction: "" } }),
};

const str = (v: string | number | undefined) => (v === undefined ? "" : String(v));

/** True when every step (and nested branch) has what the backend requires. */
export function stepsComplete(steps: FlowStep[]): boolean {
  return steps.every((s) => {
    const d = s.data;
    const bad =
      ((s.type === "send_message" || s.type === "ask_question") && !str(d.text).trim()) ||
      (s.type === "ask_question" && !/^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/.test(str(d.variable))) ||
      (s.type === "condition" && !str(d.variable).trim()) ||
      (s.type === "wait" && !(Number(d.duration) >= 1 && Number(d.duration) <= 1440)) ||
      (s.type === "tag_contact" && !str(d.tag).trim()) ||
      (s.type === "assign_agent" && !d.agent_id) ||
      (s.type === "http_webhook" && !/^https:\/\/\S+\.\S+/i.test(str(d.url)));
    return !bad && stepsComplete(s.true ?? []) && stepsComplete(s.false ?? []);
  });
}

function StepFields({ step, set, assignees, disabled }: { step: FlowStep; set: (data: FlowStep["data"]) => void; assignees: Assignee[]; disabled: boolean }) {
  const { t } = useTranslation();
  const d = step.data;
  const field = (key: string, label: string, extra: Partial<ComponentProps<typeof LabeledField>> = {}) => (
    <LabeledField label={label} value={str(d[key])} editable={!disabled} onChangeText={(v) => set({ ...d, [key]: v })} {...extra} />
  );
  switch (step.type) {
    case "send_message":
      return field("text", t("flowMessage"), { multiline: true, maxLength: 4000, className: "min-h-[80px] pt-2" });
    case "ask_question":
      return (
        <>
          {field("text", t("flowQuestion"), { multiline: true, maxLength: 2000, className: "min-h-[72px] pt-2" })}
          {field("variable", t("flowSaveAs"), { ltr: true, autoCapitalize: "none", maxLength: 40 })}
        </>
      );
    case "condition":
      return (
        <>
          {field("variable", t("flowVariable"), { ltr: true, autoCapitalize: "none", maxLength: 40 })}
          <PickerField
            label={t("flowOperator")}
            value={str(d.operator) || "=="}
            options={CONDITION_OPERATORS.map((o) => ({ value: o, label: o === "contains" ? t("flowContains") : o }))}
            disabled={disabled}
            onChange={(operator) => set({ ...d, operator })}
          />
          {field("value", t("flowValue"), { maxLength: 500 })}
        </>
      );
    case "wait":
      return (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <LabeledField
              label={t("flowDuration")}
              value={str(d.duration)}
              editable={!disabled}
              keyboardType="number-pad"
              onChangeText={(v) => set({ ...d, duration: Number(v.replace(/\D/g, "")) || 0 })}
            />
          </View>
          <View className="flex-1">
            <PickerField
              label={t("flowUnit")}
              value={str(d.unit) || "hours"}
              options={WAIT_UNITS.map((u) => ({ value: u, label: t(`flowUnit${pascal(u)}`) }))}
              disabled={disabled}
              onChange={(unit) => set({ ...d, unit })}
            />
          </View>
        </View>
      );
    case "tag_contact":
      return field("tag", t("flowTag"), { maxLength: 80 });
    case "assign_agent":
      return (
        <PickerField
          label={t("flowAssignee")}
          value={d.agent_id ? Number(d.agent_id) : null}
          options={assignees.map((a) => ({ value: a.id, label: a.name }))}
          disabled={disabled}
          onChange={(agent_id) => set({ ...d, agent_id })}
        />
      );
    case "http_webhook":
      return field("url", t("flowWebhookUrl"), { ltr: true, autoCapitalize: "none", keyboardType: "url", maxLength: 2048 });
    case "handoff_ai":
      return field("custom_instruction", t("flowAiInstruction"), { multiline: true, maxLength: 2000, className: "min-h-[72px] pt-2" });
  }
}

interface EditorProps {
  steps: FlowStep[];
  onChange: (steps: FlowStep[]) => void;
  assignees: Assignee[];
  disabled: boolean;
  canAdd: boolean;
  depth?: number;
}

export function StepsEditor({ steps, onChange, assignees, disabled, canAdd, depth = 0 }: EditorProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [picking, setPicking] = useState(false);
  const update = (i: number, step: FlowStep) => onChange(steps.map((s, j) => (j === i ? step : s)));
  const move = (i: number, by: number) => {
    const next = [...steps];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <View className={cn("gap-2.5", depth > 0 && "border-s-2 border-border ps-3")}>
      {steps.map((step, i) => (
        <GlassSurface key={i} variant="card" className="gap-3 p-3.5">
          <View className="flex-row items-center gap-1">
            <Text className="flex-1 font-sans-semibold text-[14.5px] text-ink">
              {i + 1}. {t(stepLabel(step.type))}
            </Text>
            {disabled ? null : (
              <>
                {i > 0 ? (
                  <AnimatedPressable onPress={() => move(i, -1)} accessibilityRole="button" accessibilityLabel={t("flowMoveUp")} hitSlop={6} className="h-9 w-9 items-center justify-center">
                    <ArrowUp size={16} color={colors.text2} />
                  </AnimatedPressable>
                ) : null}
                {i < steps.length - 1 ? (
                  <AnimatedPressable onPress={() => move(i, 1)} accessibilityRole="button" accessibilityLabel={t("flowMoveDown")} hitSlop={6} className="h-9 w-9 items-center justify-center">
                    <ArrowDown size={16} color={colors.text2} />
                  </AnimatedPressable>
                ) : null}
                <AnimatedPressable
                  onPress={() => onChange(steps.filter((_, j) => j !== i))}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("delete")}, ${t(stepLabel(step.type))}`}
                  hitSlop={6}
                  className="h-9 w-9 items-center justify-center"
                >
                  <Trash2 size={16} color={colors.danger} />
                </AnimatedPressable>
              </>
            )}
          </View>
          <StepFields step={step} set={(data) => update(i, { ...step, data })} assignees={assignees} disabled={disabled} />
          {step.type === "condition"
            ? (["true", "false"] as const).map((branch) => (
                <View key={branch} className="gap-2">
                  <Text className="font-sans-medium text-[13px] text-text2">{branch === "true" ? t("flowIfTrue") : t("flowIfFalse")}</Text>
                  <StepsEditor
                    steps={step[branch] ?? []}
                    onChange={(next) => update(i, { ...step, [branch]: next })}
                    assignees={assignees}
                    disabled={disabled}
                    canAdd={canAdd}
                    depth={depth + 1}
                  />
                </View>
              ))
            : null}
        </GlassSurface>
      ))}
      {disabled ? null : (
        <SazButton variant="outline" compact label={t("flowAddStep")} icon={<Plus size={16} color={colors.brand} />} disabled={!canAdd} onPress={() => setPicking(true)} />
      )}
      <OptionPickerModal<StepType>
        visible={picking}
        title={t("flowAddStep")}
        // Conditions nest two levels at most so the editor stays readable on a phone.
        options={STEP_TYPES.filter((s) => s !== "condition" || depth < 2).map((s) => ({ value: s, label: t(stepLabel(s)) }))}
        onSelect={(o) => {
          onChange([...steps, DEFAULTS[o.value]()]);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}
