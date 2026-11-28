import { ZodError } from "zod";
import { NotFoundError, ValidationError } from "@/lib/dal/errors";
import { firstIssue } from "@/lib/validation";

export type ActionResult<T = null> =
  { ok: true; data: T } | { ok: false; error: string };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/** Map known errors to user-facing messages; never leak internals to the client. */
export function fail(e: unknown): ActionResult<never> {
  if (e instanceof ZodError) return { ok: false, error: firstIssue(e) };
  if (e instanceof NotFoundError || e instanceof ValidationError)
    return { ok: false, error: e.message };
  console.error("[action]", e);
  return { ok: false, error: "操作失败，请稍后重试" };
}
