import { Redirect, useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { CampaignDetailScreen } from "@/features/campaigns/CampaignDetailScreen";

const Params = z.object({ id: z.coerce.number().int().positive() });

export default function CampaignDetailRoute() {
  const parsed = Params.safeParse(useLocalSearchParams());
  return parsed.success ? <CampaignDetailScreen id={parsed.data.id} /> : <Redirect href="/campaigns" />;
}
