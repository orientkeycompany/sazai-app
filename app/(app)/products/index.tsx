import { useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { ProductsScreen } from "@/features/products/ProductsScreen";

const Params = z.object({ new: z.literal("1").optional().catch(undefined) });

export default function ProductsRoute() {
  const params = Params.parse(useLocalSearchParams());
  return <ProductsScreen openNew={params.new === "1"} />;
}
