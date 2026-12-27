import Image from "next/image";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

const OPTIMIZED_HOSTS = new Set(["image.tmdb.org", "s4.anilist.co", "static.tvmaze.com"]);
const isOptimized = (url: string) => URL.canParse(url) && OPTIMIZED_HOSTS.has(new URL(url).hostname);

export const tint = (accent: string | null) => (accent ? { "--tint": accent } : {}) as CSSProperties;

interface PosterProps {
  title: string;
  url: string | null;
  accent?: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/** Artwork, or a type-only poster when a title has none. */
export function Poster({ title, url, accent = null, sizes, priority, className }: PosterProps) {
  return (
    <div
      className={cn("tinted relative aspect-[2/3] overflow-hidden rounded-poster bg-[var(--tint-deep)]", className)}
      style={tint(accent)}
    >
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          sizes={sizes}
          preload={priority}
          unoptimized={!isOptimized(url)}
          className="object-cover"
        />
      ) : (
        <span className="@container absolute inset-0 flex items-end p-[9%]">
          <span className="title-face line-clamp-5 text-[21cqw] text-[var(--tint-lit)]">{title}</span>
        </span>
      )}
      <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-white/10 ring-inset" />
    </div>
  );
}

interface BackdropProps {
  backdropUrl: string | null;
  posterUrl: string | null;
  className?: string;
}

/** Wide artwork behind a heading. Falls back to the poster, blurred past recognition. */
export function Backdrop({ backdropUrl, posterUrl, className }: BackdropProps) {
  const url = backdropUrl ?? posterUrl;
  return (
    <div aria-hidden className={cn("absolute inset-0 overflow-hidden bg-[var(--tint-deep)]", className)}>
      {url && (
        <Image
          key={url}
          src={url}
          alt=""
          fill
          preload
          sizes={backdropUrl ? "100vw" : "20vw"}
          unoptimized={!isOptimized(url)}
          className={cn("backdrop-settle object-cover object-[50%_28%]", !backdropUrl && "scale-125 blur-3xl")}
        />
      )}
      {/* Multiplying by the title colour keeps white key art from glaring on a dark page. */}
      <div className="absolute inset-0 bg-[var(--tint-wash)] mix-blend-multiply" />
    </div>
  );
}
