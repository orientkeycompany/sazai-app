import {
  BookOpen,
  FlaskConical,
  Megaphone,
  Newspaper,
  Package,
  Radio,
  Sparkles,
  Store,
  Ticket,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react-native";

/** `paid` modules need an active plan; the screen itself shows the upgrade gate. */
export const SHORTCUTS: { href: string; label: string; Icon: LucideIcon; paid: boolean }[] = [
  { href: "/products", label: "navProducts", Icon: Package, paid: true },
  { href: "/contacts", label: "navContacts", Icon: Users, paid: false },
  { href: "/campaigns", label: "navCampaigns", Icon: Megaphone, paid: false },
  { href: "/channels", label: "navChannels", Icon: Radio, paid: true },
  { href: "/ai-settings", label: "navAiSettings", Icon: Sparkles, paid: true },
  { href: "/knowledge", label: "navKnowledge", Icon: BookOpen, paid: false },
  { href: "/test-ai", label: "navTestAi", Icon: FlaskConical, paid: true },
  { href: "/automations", label: "navAutomations", Icon: Zap, paid: true },
  { href: "/posts", label: "navPosts", Icon: Newspaper, paid: true },
  { href: "/tickets", label: "navTickets", Icon: Ticket, paid: true },
  { href: "/stores", label: "navStores", Icon: Store, paid: true },
];

