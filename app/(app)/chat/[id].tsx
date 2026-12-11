import { useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { ChatScreen } from "@/features/chat/ChatScreen";
import { NotFoundRedirect } from "@/features/chat/NotFoundRedirect";

const Params = z.object({ id: z.string().regex(/^\d+$/) });

export default function ChatRoute() {
  const parsed = Params.safeParse(useLocalSearchParams());
  return parsed.success ? <ChatScreen id={parsed.data.id} /> : <NotFoundRedirect />;
}
