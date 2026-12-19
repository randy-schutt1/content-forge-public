import {
  LayoutDashboard,
  CalendarDays,
  Library,
  Shuffle,
  Megaphone,
  ListOrdered,
  Anchor,
  Columns3,
  Clapperboard,
  Bookmark,
  TrendingUp,
  Users,
  Radar,
  Lightbulb,
  BarChart3,
  Sparkles,
  Settings,
  Map,
  Dices,
  Layers,
  Cpu,
  Moon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** match nested routes, e.g. /content/[id] */
  match?: string;
};

export type NavGroup = {
  title: string | null;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Calendar", href: "/calendar", icon: CalendarDays },
      { label: "Weekly Planner", href: "/planner", icon: Dices },
      { label: "Content Library", href: "/content", icon: Library, match: "/content" },
      { label: "Mashup Builder", href: "/mashup", icon: Shuffle },
      { label: "Campaigns", href: "/campaigns", icon: Megaphone, match: "/campaigns" },
      { label: "Series", href: "/series", icon: ListOrdered, match: "/series" },
    ],
  },
  {
    title: "Library",
    items: [
      { label: "Idea Library", href: "/ideas", icon: Layers, match: "/ideas" },
      { label: "Hooks", href: "/hooks", icon: Anchor },
      { label: "Pillars & Topics", href: "/pillars", icon: Columns3 },
      { label: "Visual Frameworks", href: "/frameworks", icon: Clapperboard },
      { label: "Swipe File", href: "/swipe-file", icon: Bookmark },
      { label: "Strategy", href: "/strategy", icon: Map },
      { label: "Trends & Signals", href: "/trends", icon: TrendingUp },
    ],
  },
  {
    title: "Brands",
    items: [
      { label: "BrightWave", href: "/content?brand=brightwave", icon: Cpu },
      { label: "Deen & the Future", href: "/content?brand=deen", icon: Moon },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { label: "Creators", href: "/creators", icon: Users, match: "/creators" },
      { label: "Creator Radar", href: "/radar", icon: Radar, match: "/radar" },
      { label: "Insights", href: "/insights", icon: Lightbulb },
      { label: "Performance", href: "/performance", icon: BarChart3 },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Brand Voice", href: "/settings/brand-voice", icon: Sparkles },
      { label: "Settings", href: "/settings", icon: Settings, match: "/settings" },
    ],
  },
];

/** Quick-access subset for the mobile bottom nav. */
export const MOBILE_NAV: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Library", href: "/content", icon: Library, match: "/content" },
  { label: "Hooks", href: "/hooks", icon: Anchor },
  { label: "Creators", href: "/creators", icon: Users, match: "/creators" },
];
