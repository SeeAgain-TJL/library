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
import { commitCapture } from "@/lib/dal/quick-draft";
import { searchOwn, searchPublic } from "@/lib/dal/search";
it("isolates simultaneous captures and permits only an identical private replay", async () => {
  migrateTestDb();
  const a = await makeUser("capturea"),
    b = await makeUser("captureb");
  const first = openQuickDraft(a.id, "qc_1122334455667788"),
    second = openQuickDraft(a.id, "qc_8877665544332211");
  expect(first.noteId).not.toBe(second.noteId);
  expect(openQuickDraft(a.id).noteId).not.toBe(first.noteId);
  const text = "仅限本人的测量记录\n\n```js\n0\n```";
  expect(commitCapture(a.id, first.noteId, text)).toEqual(first);
  expect(commitCapture(a.id, first.noteId, text)).toEqual(first);
  expect(() => commitCapture(a.id, first.noteId, "overwrite")).toThrow();
  expect(() => commitCapture(b.id, first.noteId, text)).toThrow();
  expect((await searchOwn(a.id, "测量记录")).notes).toHaveLength(1);
  expect((await searchOwn(b.id, "测量记录")).notes).toHaveLength(0);
  expect((await searchPublic("测量记录")).notes).toHaveLength(0);
  await setBookVisibility(a.id, first.bookId, "public");
  expect(() => commitCapture(a.id, second.noteId, "另一条")).toThrow();
});
