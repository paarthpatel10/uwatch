import { z } from "zod";
import { MEDIUMS } from "@/domain/media";
import type { SearchResponse } from "@/features/search/search-dialog";
import { requireUser } from "@/services/auth/session";
import { findInLibrary, getLibraryRefs } from "@/services/library/queries";
import { searchTitles } from "@/services/metadata";

const schema = z.object({ q: z.string().trim().min(2).max(100), type: z.enum(MEDIUMS).nullable() });

export async function GET(request: Request) {
  const user = await requireUser();
  const params = new URL(request.url).searchParams;
  const input = schema.safeParse({ q: params.get("q"), type: params.get("type") });
  if (!input.success) return Response.json({ message: "Search needs at least two characters." }, { status: 400 });

  const [outcome, refs] = await Promise.all([searchTitles(input.data.q, input.data.type), getLibraryRefs(user.id)]);
  const body: SearchResponse = {
    notices: outcome.notices,
    results: outcome.results.map((result) => ({ ...result, mediaId: findInLibrary(refs, result) })),
  };
  return Response.json(body);
}
