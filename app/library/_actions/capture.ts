"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { asActor } from "@/lib/actions/actor";
import { commitCapture, openQuickDraft } from "@/lib/dal/quick-draft";
import { ValidationError } from "@/lib/dal/errors";
import { editNotePath } from "@/lib/routes";
import { noteSaveSchema } from "@/lib/validation";

const captureId = z.string().regex(/^qc_[A-Za-z0-9]{16}$/);
function checkActor(actor: string, viewer: string) {
  if (actor !== viewer)
    throw new ValidationError("登录账号已切换，请刷新页面。");
}
export async function openCaptureDraft(id: string, viewer: string) {
  return asActor(async (actor) => {
    checkActor(actor, viewer);
    return openQuickDraft(actor, captureId.parse(id));
  });
}
export async function saveCapture(id: string, content: string, viewer: string) {
  return asActor(async (actor) => {
    checkActor(actor, viewer);
    const ids = commitCapture(
      actor,
      captureId.parse(id),
      noteSaveSchema.shape.content.parse(content),
    );
    revalidatePath("/");
    revalidatePath("/library");
    return { href: editNotePath(ids.bookId, ids.noteId) };
  });
}
