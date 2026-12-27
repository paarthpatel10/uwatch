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

export async function fetchJson<T>(
  provider: string,
  url: string,
  init: RequestInit & { revalidate?: number } = {},
): Promise<T> {
  const { revalidate = 3600, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(url, { ...rest, signal: AbortSignal.timeout(8000), next: { revalidate } });
  } catch {
    throw new ProviderError(provider, null);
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
