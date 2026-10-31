import { requireAccount } from "@/lib/api/context";
import { toErrorResponse } from "@/lib/api/errors";
import * as storageService from "@/lib/services/storage.service";

export const dynamic = "force-dynamic";

/** POST /api/estimates/[id]/photos — multipart upload of a site photo. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { client, account } = await requireAccount();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Missing file" }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await storageService.uploadPhoto(client, {
      accountId: account.id,
      estimateId: id,
      filename: file.name,
      contentType: file.type || "application/octet-stream",
      bytes,
    });
    return Response.json(result);
  } catch (e) {
    return toErrorResponse(e);
  }
}
