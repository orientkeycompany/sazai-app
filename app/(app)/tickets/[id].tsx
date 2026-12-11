import { Redirect, useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { TicketDetailScreen } from "@/features/tickets/TicketDetailScreen";

const Params = z.object({ id: z.coerce.number().int().positive() });

export default function TicketDetailRoute() {
  const parsed = Params.safeParse(useLocalSearchParams());
  return parsed.success ? <TicketDetailScreen id={parsed.data.id} /> : <Redirect href="/tickets" />;
}
