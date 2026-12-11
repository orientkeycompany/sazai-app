import { useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { INBOX_FOLDERS } from "@/data/models/inbox";
import { InboxScreen } from "@/features/inbox/InboxScreen";

const Params = z.object({ filter: z.enum(INBOX_FOLDERS).optional().catch(undefined) });

export default function InboxRoute() {
  const { filter } = Params.parse(useLocalSearchParams());
  return <InboxScreen initialFolder={filter} />;
}
