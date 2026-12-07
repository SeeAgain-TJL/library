"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asActor } from "@/lib/actions/actor";
import { deleteClipping, storeClipping } from "@/lib/dal/clippings";
import { idSchema } from "@/lib/validation";

import { ValidationError } from "@/lib/dal/errors";

const entrySchema = z.object({
  body: z.string().trim().min(1, "请写下句子").max(4000, "句子最多 4000 字"),
  source: z.string().trim().max(240, "出处最多 240 字"),
});
export async function saveClipping(
  id: string,
  form: FormData,
  editing = false,
  viewer?: string,
) {
  return asActor(async (actor) => {
    if (viewer && actor !== viewer)
      throw new ValidationError("登录账号已切换，请刷新页面。");
    const entry = entrySchema.parse({
      body: form.get("body"),
      source: form.get("source"),
    });
    await storeClipping(actor, idSchema.parse(id), entry, editing);
    revalidatePath("/library/clippings");
    revalidatePath("/library");
    return null;
  });
}

export async function removeClipping(id: string) {
  return asActor(async (actor) => {
    await deleteClipping(actor, idSchema.parse(id));
    revalidatePath("/library/clippings");
    revalidatePath("/library");
  });
}
