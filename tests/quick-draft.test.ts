import { expect, it } from "vitest";
import { openQuickDraft } from "@/lib/dal/quick-draft";
import {
  getOwnedBook,
  getOwnedNote,
  saveNote,
  setBookVisibility,
} from "@/lib/dal";
import { migrateTestDb, makeUser } from "./helpers";

it("opens one private blank draft, preserves written notes and skips shared books", async () => {
  migrateTestDb();
  const writer = await makeUser("writer");
  const first = openQuickDraft(writer.id);
  expect(openQuickDraft(writer.id)).toEqual(first);
  expect(await getOwnedBook(writer.id, first.bookId)).toMatchObject({
    visibility: "private",
  });
  await saveNote(writer.id, first.noteId, {
    title: "第一次观察",
    content: "我的代码",
  });
  const second = openQuickDraft(writer.id);
  expect(second.bookId).toBe(first.bookId);
  expect(second.noteId).not.toBe(first.noteId);
  expect(await getOwnedNote(writer.id, first.noteId)).toMatchObject({
    content: "我的代码",
  });
  await setBookVisibility(writer.id, first.bookId, "public");
  expect(openQuickDraft(writer.id).bookId).not.toBe(first.bookId);
});
