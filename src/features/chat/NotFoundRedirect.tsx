import { Redirect } from "expo-router";

/** Bad chat ids (old links, typos) fall back to the inbox. */
export function NotFoundRedirect() {
  return <Redirect href="/(app)/(tabs)/inbox" />;
}
