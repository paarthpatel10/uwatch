import "server-only";

/** Only ever fetch artwork from hosts we chose; a typed-in URL is never requested by the server. */
const ART_HOSTS = new Set(["image.tmdb.org", "s4.anilist.co", "static.tvmaze.com"]);

/** Finds the poster's dominant saturated colour, or null if it is close to greyscale. */
export async function posterAccent(posterUrl: string | null): Promise<string | null> {
  if (!posterUrl || !URL.canParse(posterUrl) || !ART_HOSTS.has(new URL(posterUrl).hostname)) return null;
  try {
    const small = posterUrl.replace("/w500/", "/w92/").replace("/original_untouched/", "/medium_portrait/");
    const response = await fetch(small, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const { default: sharp } = await import("sharp");
    const { data } = await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(32, 48, { fit: "cover" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
    return dominantColor(data);
  } catch {
    // A missing tint is cosmetic; never block adding a title on it.
    return null;
  }
}

export function dominantColor(rgb: Uint8Array): string | null {
  const bins = Array.from({ length: 18 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [r, g, b] = [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!];
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    if (chroma < 24) continue;
    const hue = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    const bin = bins[Math.floor(hue * 3) % 18]!;
    bin.weight += chroma;
    bin.r += r * chroma;
    bin.g += g * chroma;
    bin.b += b * chroma;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (best.weight === 0) return null;
  const hex = (v: number) => Math.round(v / best.weight).toString(16).padStart(2, "0");
  return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`;
}
