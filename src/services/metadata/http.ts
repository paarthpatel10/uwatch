import "server-only";

export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number | null,
  ) {
    super(
      status === 401 || status === 403
        ? `${provider} rejected the API credentials.`
        : status === 404
          ? `${provider} no longer lists this title.`
          : status === 429
            ? `${provider} is limiting requests. Wait a minute and try again.`
            : `${provider} isn't responding right now.`,
    );
    this.name = "ProviderError";
  }
}

interface FetchOptions extends RequestInit {
  revalidate?: number;
  /** Times to wait out a rate limit, up to a minute each. Only for work someone chose to wait for, never for a page. */
  patience?: number;
}

export async function fetchJson<T>(
  provider: string,
  url: string,
  { revalidate = 3600, patience = 0, ...init }: FetchOptions = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), next: { revalidate } });
  } catch {
    throw new ProviderError(provider, null);
  }
  if (response.status === 429 && patience > 0) {
    const wait = Math.min(60, Number(response.headers.get("retry-after")) || 2);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    return fetchJson<T>(provider, url, { ...init, revalidate, patience: patience - 1 });
  }
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

/** Provider descriptions arrive with stray HTML; we only ever render text. */
export function toPlainText(html: string | null | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || null;
}

export function yearOf(date: string | null | undefined): number | null {
  const year = Number(date?.slice(0, 4));
  return year > 1800 ? year : null;
}

/** Loose enough to match "Your Name." with "Your Name", strict enough to tell seasons apart. */
export const simplify = (title: string | null) => title?.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "") ?? "";
