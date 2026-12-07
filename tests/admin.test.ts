import { beforeAll, afterEach, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { mediaAssets, user } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";
import { buildStorageKey } from "@/lib/storage/keys";
import { createBook, createChapter, createNote } from "@/lib/dal";
import { catalogue, removeEntry, type DeskFilter } from "@/lib/dal/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { getAccountUserById } from "@/lib/dal/users";
import { makeUser, migrateTestDb } from "./helpers";
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: vi.fn() }));
const list: DeskFilter = {
  section: "users",
  q: "",
  page: 1,
  visibility: "all",
};
let operator: string, reader: string;
beforeAll(async () => {
  migrateTestDb();
  operator = (await makeUser("admin")).id;
  reader = (await makeUser("other")).id;
});
afterEach(() => vi.unstubAllEnvs());
async function signIn(id: string) {
  vi.mocked(getCurrentUser).mockResolvedValue(
    (await getAccountUserById(id)) ?? null,
  );
}
it("rejects an unconfigured operator, a guest and an ordinary session at the data boundary", async () => {
  await signIn(operator);
  vi.stubEnv("LIBRARY_ADMIN_ID", "");
  expect(await catalogue(list)).toBeNull();
  vi.stubEnv("LIBRARY_ADMIN_ID", operator);
  for (const id of [reader, "missing"]) {
    await signIn(id);
    expect(await catalogue(list)).toBeNull();
    expect(
      (
        await removeEntry({
          kind: "user",
          id: reader,
          version: "",
          confirm: "删除",
        })
      ).error,
    ).toBeTruthy();
  }
  expect(await getAccountUserById(reader)).toBeDefined();
});
it("protects the operator, rejects stale impact, and removes attached files only for the selected target", async () => {
  vi.stubEnv("LIBRARY_ADMIN_ID", operator);
  await signIn(operator);
  const view = await catalogue(list),
    me = view!.rows.find((r) => r.id === operator)!,
    before = view!.rows.find((r) => r.id === reader)!;
  expect(
    (
      await removeEntry({
        kind: "user",
        id: me.id,
        confirm: "删除",
        version: me.version,
      })
    ).error,
  ).toContain("管理员");
  const book = await createBook(reader, {
      title: "Private",
      description: "",
      color: "#223344",
      coverStyle: "classic",
    }),
    chapter = await createChapter(reader, book.id, "One");
  await createNote(reader, chapter.id);
  const keys = ["content", "avatar"].map((k) =>
    buildStorageKey(k as "content" | "avatar", reader, "png"),
  );
  for (const [i, key] of keys.entries()) {
    await getStorage().put(key, new Uint8Array([1]), "image/png");
    await db
      .insert(mediaAssets)
      .values({
        id: crypto.randomUUID(),
        userId: reader,
        bookId: i ? null : book.id,
        kind: i ? "avatar" : "content",
        storageKey: key,
        mimeType: "image/png",
        size: 1,
      });
  }
  expect(
    (
      await removeEntry({
        kind: "user",
        id: reader,
        confirm: "删除",
        version: before.version,
      })
    ).error,
  ).toContain("变化");
  const row = (await catalogue({ ...list, section: "books", owner: reader }))!
    .rows[0];
  expect(
    (
      await removeEntry({
        kind: "book",
        id: row.id,
        confirm: "删除",
        version: row.version,
      })
    ).error,
  ).toBeNull();
  expect(await getStorage().stat(keys[0])).toBeNull();
  expect(await getStorage().stat(keys[1])).toBeTruthy();
  const target = (await catalogue(list))!.rows.find((r) => r.id === reader)!;
  expect(
    (
      await removeEntry({
        kind: "user",
        id: reader,
        version: target.version,
        confirm: "删除",
      })
    ).error,
  ).toBeNull();
  expect(await getStorage().stat(keys[1])).toBeNull();
  expect(
    db.select().from(user).where(eq(user.id, operator)).get(),
  ).toBeDefined();
});
