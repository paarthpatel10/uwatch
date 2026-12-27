"use client";

import { Menu as MenuIcon, PanelLeft, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { appConfig } from "@/config/app";
import { mobileTabs, navigation, type NavItem } from "@/config/navigation";
import { SearchDialog } from "@/features/search/search-dialog";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export const SIDEBAR_COOKIE = "uwatch_sidebar";

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href;
}

function SideLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const active = useIsActive()(item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors",
        active ? "bg-raised font-medium text-ink" : "text-muted hover:bg-surface hover:text-ink",
      )}
    >
      <item.icon className={cn("size-[18px] shrink-0", active && "text-watching")} strokeWidth={1.9} aria-hidden />
      <span className={collapsed ? "sr-only" : undefined}>{item.label}</span>
    </Link>
  );
}

export function AppShell({ initiallyCollapsed, children }: { initiallyCollapsed: boolean; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const [searching, setSearching] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isActive = useIsActive();
  const tabs = navigation.flat().filter((item) => mobileTabs.includes(item.href));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearching(true);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function toggle() {
    document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(!collapsed);
  }

  return (
    <div className="flex min-h-dvh">
      <a
        href="#content"
        className="fixed top-2 left-2 z-[70] -translate-y-20 rounded-md bg-accent-strong px-4 py-2 text-white focus:translate-y-0"
      >
        Skip to content
      </a>

      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-y-auto border-r border-line/60 px-2.5 pb-3 transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-56",
        )}
      >
        <Link href="/" className="flex h-16 shrink-0 items-center gap-2.5 px-2.5">
          <Logo className="size-6 shrink-0" />
          <span className={cn("heading-face text-xl", collapsed && "sr-only")}>{appConfig.name}</span>
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-5">
          {navigation.map((group) => (
            <ul key={group[0]!.href} className="flex flex-col gap-0.5">
              {group.map((item) => (
                <li key={item.href}>
                  <SideLink item={item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          className="mt-auto flex h-9 items-center gap-3 rounded-md px-3 text-sm text-faint transition-colors hover:bg-surface hover:text-ink"
        >
          <PanelLeft className="size-[18px] shrink-0" strokeWidth={1.9} aria-hidden />
          <span className={collapsed ? "sr-only" : undefined}>{collapsed ? "Expand sidebar" : "Collapse"}</span>
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "sticky top-0 z-30 flex h-16 items-center gap-3 px-4 transition-colors md:px-8",
            scrolled && "bg-ground/90 backdrop-blur-sm",
          )}
        >
          <Link href="/" aria-label={`${appConfig.name} home`} className="md:hidden">
            <Logo className="size-7" />
          </Link>
          <button
            type="button"
            onClick={() => setSearching(true)}
            className="flex h-10 w-full max-w-md items-center gap-3 rounded-md border border-ink/12 bg-ground/75 px-3.5 text-sm text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="truncate">Search or add a title</span>
            <kbd className="ml-auto hidden rounded border border-ink/15 px-1.5 font-sans text-xs text-faint sm:block">/</kbd>
          </button>
        </header>
        <main id="content" tabIndex={-1} className="flex-1 pb-28 outline-none md:pb-16">
          {children}
        </main>
      </div>

      <nav
        aria-label="Quick access"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line/70 bg-ground/95 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 text-xs",
              isActive(item.href) ? "text-ink" : "text-faint",
            )}
          >
            <item.icon className={cn("size-5", isActive(item.href) && "text-watching")} aria-hidden />
            {item.label}
          </Link>
        ))}
        <Dialog>
          <DialogTrigger className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-faint">
            <MenuIcon className="size-5" aria-hidden />
            More
          </DialogTrigger>
          <DialogContent title="Go to">
            <ul className="grid grid-cols-2 gap-1">
              {navigation.flat().map((item) => (
                <li key={item.href}>
                  <DialogClose asChild>
                    <Link
                      href={item.href}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      className="flex h-12 items-center gap-3 rounded-md px-3 aria-[current]:bg-raised"
                    >
                      <item.icon className="size-5 text-muted" aria-hidden />
                      {item.label}
                    </Link>
                  </DialogClose>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      </nav>

      <SearchDialog open={searching} onOpenChange={setSearching} />
    </div>
  );
}
