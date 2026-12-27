"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Poster } from "@/components/media/poster";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { MEDIUMS, MEDIUM_LABELS, kindLabel, type Medium } from "@/domain/media";
import type { SearchResult } from "@/services/metadata/types";
import { AddButton } from "./add-button";

export interface SearchResponse {
  results: (SearchResult & { mediaId?: string })[];
  notices: string[];
}

type State = { key: string } & ({ data: SearchResponse } | { error: string });

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Search or add a title" hideTitle className="flex max-w-2xl flex-col overflow-hidden p-0">
        <SearchPanel onNavigate={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SearchPanel({ onNavigate }: { onNavigate: () => void }) {
  const [text, setText] = useState("");
  const [medium, setMedium] = useState<Medium | null>(null);
  const [state, setState] = useState<State | null>(null);
  const query = text.trim();
  const key = `${medium ?? "all"}:${query}`;
  const ready = query.length >= 2;
  const loading = ready && state?.key !== key;

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, ...(medium ? { type: medium } : {}) });
        const response = await fetch(`/api/search?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        setState({ key, data: (await response.json()) as SearchResponse });
      } catch {
        if (!controller.signal.aborted) setState({ key, error: "Search didn't respond. Check your connection and try again." });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, query, medium, ready]);

  const data = state && "data" in state && ready ? state.data : null;
  return (
    <>
      <label className="flex items-center gap-3 border-b border-line px-5">
        {loading ? (
          <LoaderCircle className="size-5 animate-spin text-watching" aria-hidden />
        ) : (
          <Search className="size-5 text-faint" aria-hidden />
        )}
        <span className="sr-only">Title</span>
        <input
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Frieren, Severance, Berserk…"
          className="h-16 w-full bg-transparent text-lg outline-none placeholder:text-faint"
        />
      </label>
      <div role="group" aria-label="Type" className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto px-4 py-3">
        {[null, ...MEDIUMS].map((m) => (
          <button
            key={m ?? "all"}
            type="button"
            aria-pressed={medium === m}
            onClick={() => setMedium(m)}
            className="h-8 shrink-0 rounded-md px-3 text-sm text-muted hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink"
          >
            {m ? MEDIUM_LABELS[m].many : "Everything"}
          </button>
        ))}
      </div>
      <div className="min-h-48 flex-1 overflow-y-auto px-2 pb-3" aria-busy={loading}>
        {!ready && <p className="px-3 py-6 text-muted">Type a title. Original and English names both work.</p>}
        {state && "error" in state && ready && !loading && (
          <p role="alert" className="px-3 py-6 text-danger">
            {state.error}
          </p>
        )}
        {data?.notices.map((notice) => (
          <p key={notice} className="mx-3 mb-2 rounded-md bg-raised px-3 py-2 text-sm text-muted">
            {notice}
          </p>
        ))}
        {data && !loading && data.results.length === 0 && (
          <p className="px-3 py-6 text-muted">No results for “{query}”. Check the spelling, or try its original name.</p>
        )}
        <ul>
          {data?.results.map((result) => (
            <li key={`${result.ref.provider}-${result.ref.medium}-${result.ref.id}`} className="flex items-center gap-4 rounded-lg px-3 py-2 hover:bg-raised/60">
              <Poster title={result.title} url={result.posterUrl} sizes="44px" className="w-11 shrink-0 rounded" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 font-medium">{result.title}</p>
                <p className="line-clamp-1 text-sm text-faint">
                  {kindLabel(result.medium, result.format)}
                  {result.year && `, ${result.year}`}
                </p>
              </div>
              <AddButton result={result} mediaId={result.mediaId} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
