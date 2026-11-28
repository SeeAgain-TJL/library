import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./server";
import { getAccountUserById, type AccountUser } from "@/lib/dal/users";

/** Validated session for this request (deduplicated per render). */
export const getSession = cache(async () => {
  return getAuth().api.getSession({ headers: await headers() });
});

/** The signed-in user loaded from our own table (includes username + bio), or null. */
export const getCurrentUser = cache(async (): Promise<AccountUser | null> => {
  const s = await getSession();
  if (!s) return null;
  return (await getAccountUserById(s.user.id)) ?? null;
});

/** For pages and Server Actions: redirect to /login when signed out. */
export async function requireUser(nextPath = "/library"): Promise<AccountUser> {
  const current = await getCurrentUser();
  if (!current) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return current;
}
