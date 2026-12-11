import { Redirect, useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { OrderDetailScreen } from "@/features/orders/OrderDetailScreen";

const Params = z.object({ id: z.string().regex(/^\d+$/) });

export default function OrderRoute() {
  const parsed = Params.safeParse(useLocalSearchParams());
  return parsed.success ? <OrderDetailScreen id={parsed.data.id} /> : <Redirect href="/(app)/(tabs)/orders" />;
}
