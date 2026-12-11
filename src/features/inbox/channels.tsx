import { Camera, Globe, Mail, MessageCircle, MessagesSquare, Send, type LucideIcon } from "lucide-react-native";
import { memo } from "react";
import { Text, View } from "react-native";

/** Brand colour and a neutral glyph per channel; brand logos are not bundled. */
export const CHANNEL_META: Record<string, { color: string; Icon: LucideIcon; label: string }> = {
  whatsapp: { color: "#25D366", Icon: MessageCircle, label: "WhatsApp" },
  instagram: { color: "#E1306C", Icon: Camera, label: "Instagram" },
  messenger: { color: "#0084FF", Icon: MessagesSquare, label: "Messenger" },
  telegram: { color: "#229ED9", Icon: Send, label: "Telegram" },
  webchat: { color: "#6A54D8", Icon: Globe, label: "chWebchat" },
  email: { color: "#6B6880", Icon: Mail, label: "chEmail" },
};

/** Brand names stay as-is; generic channels are translated. */
export function channelLabel(type: string | null | undefined, t: (key: string) => string): string {
  const label = channelMeta(type).label;
  return label.startsWith("ch") ? t(label) : label;
}

export const channelMeta = (type: string | null | undefined) => CHANNEL_META[type ?? ""] ?? CHANNEL_META.webchat;

/** Small filled circle with the channel glyph, used on avatars and headers. */
export const ChannelBadge = memo(function ChannelBadge({ type, size = 18 }: { type: string | null | undefined; size?: number }) {
  const { color, Icon } = channelMeta(type);
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
      className="items-center justify-center border-2 border-surface"
    >
      <Icon size={size * 0.52} strokeWidth={2.4} color="#FFFFFF" />
    </View>
  );
});

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Contact avatar: initials on a soft tint, channel badge in the corner. */
export const ContactAvatar = memo(function ContactAvatar({
  name,
  channel,
  size = 46,
}: {
  name: string;
  channel?: string | null;
  size?: number;
}) {
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{ width: size, height: size, borderRadius: size / 2 }}
        className="items-center justify-center bg-brand-soft"
      >
        <Text style={{ fontSize: size * 0.34 }} className="font-sans-bold text-brand-dark">
          {initials(name)}
        </Text>
      </View>
      {channel !== undefined ? (
        <View className="absolute -bottom-0.5 -end-0.5">
          <ChannelBadge type={channel} />
        </View>
      ) : null}
    </View>
  );
});
