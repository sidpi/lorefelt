import type { NextRequest } from "next/server";
import { apiError, getDb, getGameDetail, jsonResponse, serverError } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();
    const game = await getGameDetail(db, slug);
    if (!game) return apiError("not_found", 404);
    return jsonResponse(game);
  } catch (error) {
    return serverError(error);
  }
}
