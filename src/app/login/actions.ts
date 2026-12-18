"use server";

import { getAuth } from "@/lib/auth";

export async function signInWithDiscord(): Promise<void> {
  const { signIn } = await getAuth();
  await signIn("discord", { redirectTo: "/" });
}
