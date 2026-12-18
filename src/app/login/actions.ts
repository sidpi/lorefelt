"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GUEST_COOKIE_NAME } from "@/lib/api";
import { getAuth } from "@/lib/auth";

export async function signInWithDiscord(): Promise<void> {
  const { signIn } = await getAuth();
  await signIn("discord", { redirectTo: "/" });
}

export async function signOutAction(): Promise<void> {
  (await cookies()).delete(GUEST_COOKIE_NAME);

  const authInstance = await getAuth();
  let session = null;
  try {
    session = await authInstance.auth();
  } catch {
    session = null;
  }

  if (session?.user) {
    await authInstance.signOut({ redirectTo: "/" });
    return;
  }

  redirect("/");
}
