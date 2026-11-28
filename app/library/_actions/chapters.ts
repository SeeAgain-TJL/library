"use server";
import { asActor } from "@/lib/actions/actor";
import {
  chapterTitleSchema,
  directionSchema,
  idSchema,
} from "@/lib/validation";
import {
  createChapter,
  deleteChapter,
  moveChapter,
  renameChapter,
} from "@/lib/dal";
export async function addChapter(book: string, title: string) {
  return asActor(
    async (a) =>
      (
        await createChapter(
          a,
          idSchema.parse(book),
          chapterTitleSchema.parse(title),
        )
      ).id,
  );
}
export async function retitleChapter(id: string, title: string) {
  return asActor((a) =>
    renameChapter(a, idSchema.parse(id), chapterTitleSchema.parse(title)),
  );
}
export async function shiftChapter(id: string, dir: string) {
  return asActor((a) =>
    moveChapter(a, idSchema.parse(id), directionSchema.parse(dir)),
  );
}
export async function removeChapter(id: string) {
  return asActor((a) => deleteChapter(a, idSchema.parse(id)));
}
