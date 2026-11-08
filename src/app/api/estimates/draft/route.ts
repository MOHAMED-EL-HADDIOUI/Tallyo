import { DraftRequestBody } from "@/lib/contracts";
import { requireAccount } from "@/lib/api/context";
import { toErrorResponse } from "@/lib/api/errors";
import { assertWithinLimit } from "@/lib/api/ratelimit";
import * as aiDraftService from "@/lib/services/aiDraft.service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** POST /api/estimates/draft — authenticated, quota-limited AI draft. */
export async function POST(req: Request) {
  try {
    const { client, user, account } = await requireAccount();
    const body = DraftRequestBody.safeParse(await req.json());
    if (!body.success) {
      return Response.json({ error: "Bad request", issues: body.error.issues }, { status: 400 });
    }
    assertWithinLimit("ai_draft", account.id, 10, 60_000);
    const result = await aiDraftService.createDraftFromNotes(client, account.id, user.id, body.data);
    return Response.json(result);
  } catch (e) {
    return toErrorResponse(e);
  }
}
