import type { NextRequest } from "next/server";
import { getDb, jsonResponse, listTags, serverError } from "@/lib/api";

export async function GET(_request: NextRequest) {
  try {
    const db = await getDb();
    const items = await listTags(db);
    return jsonResponse({ items });
  } catch (error) {
    return serverError(error);
  }
}
