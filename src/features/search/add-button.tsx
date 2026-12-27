"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { STATUS_ICONS, STATUS_TEXT } from "@/components/media/status";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { singleDoneLabel, statusLabel, type Status } from "@/domain/media";
import { addTitleAction } from "@/features/library/actions";
import { cn } from "@/lib/utils";
import type { SearchResult } from "@/services/metadata/types";

/** Saves to the watchlist in one press; the menu covers "already watched it". */
export function AddButton({ result, mediaId, onNavigate }: { result: SearchResult; mediaId?: string; onNavigate?: () => void }) {
  const [addedId, setAddedId] = useState(mediaId);
  const [pending, start] = useTransition();
  if (addedId) {
    return (
      <Button size="sm" variant="ghost" asChild className="text-completed">
        <Link href={`/title/${addedId}`} onClick={onNavigate}>
          <Check strokeWidth={2.75} /> Added
        </Link>
      </Button>
    );
  }
  const add = (status: Status) =>
    start(async () => {
      const outcome = await addTitleAction(result.ref, status);
      if (!outcome.ok) return void toast.error(outcome.message);
      setAddedId(outcome.data.mediaId);
      if (!outcome.data.isNew) return void toast.info(`${result.title} is already in your library`);
      toast.success(`Added ${result.title}`, { description: statusLabel(status, result.medium) });
    });
  // Anime specials can run to several episodes; films and one-shots are a single sitting.
  const single = result.format === "movie" || (result.medium === "manga" && result.format === "special");
  const others: Status[] = single ? ["completed"] : ["watching", "completed", "on_hold", "dropped"];
  return (
    <span className="inline-flex">
      <Button
        size="sm"
        disabled={pending}
        onClick={() => add("planned")}
        aria-label={`Add ${result.title} to watchlist`}
        className="rounded-r-none border-r-0"
      >
        <Plus /> {pending ? "Adding…" : "Watchlist"}
      </Button>
      <Menu>
        <MenuTrigger asChild>
          <Button size="sm" disabled={pending} aria-label={`More ways to add ${result.title}`} className="rounded-l-none px-1.5">
            <ChevronDown />
          </Button>
        </MenuTrigger>
        <MenuContent>
          {others.map((status) => {
            const Icon = STATUS_ICONS[status];
            return (
              <MenuItem key={status} onSelect={() => add(status)}>
                <Icon className={cn(STATUS_TEXT[status])} aria-hidden />
                {status === "completed" && single ? singleDoneLabel(result.medium) : statusLabel(status, result.medium)}
              </MenuItem>
            );
          })}
        </MenuContent>
      </Menu>
    </span>
  );
}
