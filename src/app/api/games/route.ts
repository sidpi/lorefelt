import type { NextRequest } from "next/server";
import { apiError, getDb, jsonResponse, listGames, serverError } from "@/lib/api";

export async function GET(_request: NextRequest) {
  try {
    const db = await getDb();
    const items = await listGames(db);
    return jsonResponse({ items });
  } catch (error) {
    return serverError(error);
  }
}
