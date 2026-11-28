"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { updateProfile } from "@/lib/dal";
import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { profileSchema } from "@/lib/validation";

export async function updateProfileAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser("/library/settings");
  try {
    await updateProfile(user.id, profileSchema.parse(input));
    revalidatePath("/library", "layout");
    revalidatePath(`/u/${user.username}`, "layout");
    return ok(null);
  } catch (e) {
    return fail(e);
  }
}
