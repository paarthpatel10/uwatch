import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson } from "@/services/metadata/http";

const limited = () => new Response("", { status: 429, headers: { "retry-after": "30" } });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a provider's rate limit", () => {
  it("fails at once for a page, so nobody stares at a blank screen", async () => {
    const fetch = vi.fn(async () => limited());
    vi.stubGlobal("fetch", fetch);
    await expect(fetchJson("AniList", "https://example.com")).rejects.toMatchObject({ status: 429 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("is waited out for an import", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(limited()).mockResolvedValueOnce(Response.json({ ok: 1 })));
    const result = fetchJson("AniList", "https://example.com", { patience: 2 });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await result).toEqual({ ok: 1 });
  });
});
