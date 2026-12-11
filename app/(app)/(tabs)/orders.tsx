import { useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { ORDER_STATUSES } from "@/data/models/commerce";
import { OrdersScreen } from "@/features/orders/OrdersScreen";

const Params = z.object({ status: z.enum(ORDER_STATUSES).optional().catch(undefined) });

export default function OrdersRoute() {
  const { status } = Params.parse(useLocalSearchParams());
  return <OrdersScreen initialStatus={status} />;
}
