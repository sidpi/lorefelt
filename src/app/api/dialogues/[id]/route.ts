import type { NextRequest } from "next/server";
import {
  apiError,
  getDb,
  getDialogueDetail,
  jsonResponse,
  serverError,
} from "@/lib/api";
import { resolveActor } from "@/lib/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const actor = await resolveActor(request);
    const db = await getDb();
    const dialogue = await getDialogueDetail(db, id, actor);
    if (!dialogue) return apiError("not_found", 404);
    return jsonResponse(dialogue);
  } catch (error) {
    return serverError(error);
  }
}
