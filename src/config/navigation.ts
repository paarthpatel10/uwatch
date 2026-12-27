import {
  BarChart3,
  Bookmark,
  BookOpen,
  Clapperboard,
  Compass,
  History,
  House,
  LibraryBig,
  Play,
  Sparkles,
  Tv,
  Upload,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Only destinations that exist are listed. Lists and Settings join when they're built. */
export const navigation: NavItem[][] = [
  [
    { href: "/", label: "Dashboard", icon: House },
    { href: "/discover", label: "Discover", icon: Compass },
  ],
  [
    { href: "/library", label: "My library", icon: LibraryBig },
    { href: "/movies", label: "Movies", icon: Clapperboard },
    { href: "/shows", label: "TV shows", icon: Tv },
    { href: "/anime", label: "Anime", icon: Sparkles },
    { href: "/manga", label: "Manga", icon: BookOpen },
  ],
  [
    { href: "/watching", label: "In progress", icon: Play },
    { href: "/watchlist", label: "Watchlist", icon: Bookmark },
    { href: "/history", label: "History", icon: History },
    { href: "/statistics", label: "Statistics", icon: BarChart3 },
    { href: "/import", label: "Import", icon: Upload },
  ],
];

export const mobileTabs = ["/", "/library", "/watching"];
