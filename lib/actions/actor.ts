import "server-only";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, fail, type ActionResult } from "./result";
export async function asActor<T>(
  run: (actor: string) => Promise<T>,
): Promise<ActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "登录已过期，请重新登录" };
  try {
    return ok(await run(user.id));
  } catch (error) {
    return fail(error);
  }
}
