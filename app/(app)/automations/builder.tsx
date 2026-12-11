import { useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { AutomationBuilderScreen } from "@/features/automations/AutomationBuilderScreen";

const Params = z.object({ id: z.uuid().optional().catch(undefined) });

export default function AutomationBuilderRoute() {
  const { id } = Params.parse(useLocalSearchParams());
  return <AutomationBuilderScreen id={id ?? null} />;
}
