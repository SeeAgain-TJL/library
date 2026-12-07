import { shelfEntries } from "@/lib/dal/shelf";
import { beforeAll, describe, expect, it } from "vitest";
import {
  NotFoundError,
  createBook,
  createChapter,
  createNote,
  startFirstDraft,
  getOwnedBookDetail,
  deleteBook,
  deleteChapter,
  deleteNote,
  getBookForViewer,
  getMediaForViewer,
  getNoteForViewer,
  getOwnedBook,
  listPublicBooks,
  listPublicBooksByOwner,
  listRecentPublicNotes,
  moveNoteToChapter,
  recordMediaAsset,
  renameChapter,
  resolveMediaLinks,
  saveNote,
  searchPublic,
  setBookVisibility,
  setNoteStatus,
  updateBook,
} from "@/lib/dal";
import { buildStorageKey } from "@/lib/storage/keys";
import { getStorage } from "@/lib/storage";
import { makeUser, migrateTestDb } from "./helpers";

const baseBook = {
  description: "",
  color: "#7a2e2a",
  coverStyle: "classic" as const,
};

let alice: { id: string; username: string };
let bob: { id: string; username: string };

beforeAll(async () => {
  migrateTestDb();
  alice = await makeUser("alice");
  bob = await makeUser("bob");
});

/** Bob's private book with one published note, plus Bob's public book with a draft and a published note. */
async function bobsLibrary() {
  const priv = await createBook(bob.id, {
    ...baseBook,
    title: "Bob Secret Diary",
  });
  const privCh = await createChapter(bob.id, priv.id, "Private chapter");
  const privNote = await createNote(bob.id, privCh.id);
  await saveNote(bob.id, privNote.id, {
    title: "Hidden thoughts",
    content: "zebra-private-content",
  });
  await setNoteStatus(bob.id, privNote.id, "published");

  const pub = await createBook(bob.id, {
    ...baseBook,
    title: "Bob Kubernetes",
    visibility: "public",
  });
  const pubCh = await createChapter(bob.id, pub.id, "Pods");
  const draftOnlyCh = await createChapter(bob.id, pub.id, "Upcoming chapter");
  const published = await createNote(bob.id, pubCh.id);
  await saveNote(bob.id, published.id, {
    title: "Pod basics",
    content: "giraffe-public-content",
  });
  await setNoteStatus(bob.id, published.id, "published");
  const draft = await createNote(bob.id, pubCh.id);
  await saveNote(bob.id, draft.id, {
    title: "Unfinished draft",
    content: "okapi-draft-content",
  });
  const draft2 = await createNote(bob.id, draftOnlyCh.id);
  await saveNote(bob.id, draft2.id, { title: "Planned", content: "planned" });

  return { priv, privCh, privNote, pub, pubCh, draftOnlyCh, published, draft };
}

describe("book visibility", () => {
  it("limits public previews to three published notes in chapter order", async () => {
    const { priv, pub, pubCh, published } = await bobsLibrary();
    const ids = [published.id];
    for (const title of ["第二篇", "第三篇", "第四篇"]) {
      const note = await createNote(bob.id, pubCh.id, title);
      await setNoteStatus(bob.id, note.id, "published");
      ids.push(note.id);
    }
    const preview = shelfEntries([priv.id, pub.id]);
    expect(shelfEntries([priv.id, pub.id], alice.id)).toEqual({});
    const own = shelfEntries([priv.id, pub.id], bob.id);
    expect(own[priv.id][0].excerpt).toBe("zebra-private-content");
    expect(own[pub.id].map((n) => n.excerpt)).toContain("okapi-draft-content");
    expect(preview[priv.id]).toBeUndefined();
    expect(preview[pub.id].map((n) => n.id)).toEqual(ids.slice(0, 3));
  });
  it("new books are private by default", async () => {
    const b = await createBook(alice.id, {
      ...baseBook,
      title: "Default visibility",
    });
    expect(b.visibility).toBe("private");
  });

  it("another user cannot read a private book or any of its metadata", async () => {
    const { priv } = await bobsLibrary();
    expect(
      await getBookForViewer({ id: alice.id }, "bob", priv.slug),
    ).toBeNull();
    expect(await getBookForViewer(null, "bob", priv.slug)).toBeNull();
    expect(
      (await getBookForViewer({ id: bob.id }, "bob", priv.slug))?.book.title,
    ).toBe("Bob Secret Diary");

    const publicTitles = (await listPublicBooks()).map((b) => b.title);
    expect(publicTitles).not.toContain("Bob Secret Diary");
    expect(
      (await listPublicBooksByOwner(bob.id)).map((b) => b.id),
    ).not.toContain(priv.id);

    const search = await searchPublic("Secret Diary");
    expect(search.books).toHaveLength(0);
  });

  it("published notes inside a private book are not readable or searchable by others", async () => {
    const { priv, privNote } = await bobsLibrary();
    expect(
      await getNoteForViewer({ id: alice.id }, "bob", priv.slug, privNote.id),
    ).toBeNull();
    expect(
      await getNoteForViewer(null, "bob", priv.slug, privNote.id),
    ).toBeNull();
    expect((await searchPublic("zebra-private-content")).notes).toHaveLength(0);
    expect((await listRecentPublicNotes(100)).map((n) => n.id)).not.toContain(
      privNote.id,
    );
  });

  it("making a public book private hides it again", async () => {
    const { pub } = await bobsLibrary();
    await setBookVisibility(bob.id, pub.id, "private");
    expect(
      await getBookForViewer({ id: alice.id }, "bob", pub.slug),
    ).toBeNull();
  });
});

describe("drafts inside public books", () => {
  it("other users and anonymous visitors only see published notes", async () => {
    const { pub, published, draft, draftOnlyCh } = await bobsLibrary();

    for (const viewer of [{ id: alice.id }, null]) {
      const detail = await getBookForViewer(viewer, "bob", pub.slug);
      expect(detail).not.toBeNull();
      const ids = detail!.chapters.flatMap((c) => c.notes.map((n) => n.id));
      expect(ids).toContain(published.id);
      expect(ids).not.toContain(draft.id);
      // A chapter that only contains drafts is hidden entirely.
      expect(detail!.chapters.map((c) => c.id)).not.toContain(draftOnlyCh.id);

      expect(
        await getNoteForViewer(viewer, "bob", pub.slug, draft.id),
      ).toBeNull();
      expect(
        (await getNoteForViewer(viewer, "bob", pub.slug, published.id))?.note
          .content,
      ).toBe("giraffe-public-content");
    }
  });

  it("draft-only chapters do not inflate public catalogue counts", async () => {
    const { pub } = await bobsLibrary();
    expect(
      (await listPublicBooksByOwner(bob.id)).find((b) => b.id === pub.id),
    ).toMatchObject({ chapterCount: 1, noteCount: 1 });
  });

  it("the owner can still open drafts", async () => {
    const { pub, draft } = await bobsLibrary();
    const reading = await getNoteForViewer(
      { id: bob.id },
      "bob",
      pub.slug,
      draft.id,
    );
    expect(reading?.note.status).toBe("draft");
  });

  it("drafts never appear in search or the recent feed", async () => {
    const { draft, published } = await bobsLibrary();
    expect((await searchPublic("okapi-draft-content")).notes).toHaveLength(0);
    expect(
      (await searchPublic("giraffe-public-content")).notes.map((n) => n.id),
    ).toContain(published.id);
    expect((await listRecentPublicNotes(100)).map((n) => n.id)).not.toContain(
      draft.id,
    );
  });

  it("unpublishing a note hides it from other readers", async () => {
    const { pub, published } = await bobsLibrary();
    await setNoteStatus(bob.id, published.id, "draft");
    expect(
      await getNoteForViewer({ id: alice.id }, "bob", pub.slug, published.id),
    ).toBeNull();
  });

  it("a note id from another book cannot be read through a public book's URL", async () => {
    const { pub, priv, privNote } = await bobsLibrary();
    expect(priv.id).not.toBe(pub.id);
    expect(
      await getNoteForViewer({ id: alice.id }, "bob", pub.slug, privNote.id),
    ).toBeNull();
  });
});

describe("user A cannot modify user B's content", () => {
  it("books", async () => {
    const { priv } = await bobsLibrary();
    await expect(getOwnedBook(alice.id, priv.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      updateBook(alice.id, priv.id, { ...baseBook, title: "hacked" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      setBookVisibility(alice.id, priv.id, "public"),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteBook(alice.id, priv.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );

    const still = await getOwnedBook(bob.id, priv.id);
    expect(still.title).toBe("Bob Secret Diary");
    expect(still.visibility).toBe("private");
  });

  it("chapters", async () => {
    const { priv, privCh } = await bobsLibrary();
    await expect(
      createChapter(alice.id, priv.id, "intruder"),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      renameChapter(alice.id, privCh.id, "hacked"),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteChapter(alice.id, privCh.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    const detail = await getBookForViewer({ id: bob.id }, "bob", priv.slug);
    expect(detail!.chapters.map((c) => c.title)).toEqual(["Private chapter"]);
  });

  it("notes", async () => {
    const { privCh, privNote, priv } = await bobsLibrary();
    await expect(createNote(alice.id, privCh.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      saveNote(alice.id, privNote.id, { title: "x", content: "hacked" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      setNoteStatus(alice.id, privNote.id, "draft"),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteNote(alice.id, privNote.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );

    const reading = await getNoteForViewer(
      { id: bob.id },
      "bob",
      priv.slug,
      privNote.id,
    );
    expect(reading?.note.content).toBe("zebra-private-content");
    expect(reading?.note.status).toBe("published");
  });

  it("cannot move own note into someone else's chapter", async () => {
    const { privCh } = await bobsLibrary();
    const mine = await createBook(alice.id, {
      ...baseBook,
      title: "Alice book",
    });
    const ch = await createChapter(alice.id, mine.id, "c");
    const note = await createNote(alice.id, ch.id);
    await expect(
      moveNoteToChapter(alice.id, note.id, privCh.id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("media access", () => {
  async function media(
    owner: string,
    kind: "avatar" | "cover" | "content",
    links: { bookId?: string; noteId?: string },
  ) {
    const resolved = await resolveMediaLinks(owner, kind, links);
    return recordMediaAsset(owner, {
      kind,
      storageKey: buildStorageKey(kind, owner, "png"),
      mimeType: "image/png",
      size: 10,
      originalName: "x.png",
      ...resolved,
    });
  }

  it("cannot attach uploads to someone else's book or note", async () => {
    const { priv, privNote } = await bobsLibrary();
    await expect(
      resolveMediaLinks(alice.id, "cover", { bookId: priv.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      resolveMediaLinks(alice.id, "content", { noteId: privNote.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("follows book visibility and note status", async () => {
    const { priv, privNote, pub, published, draft } = await bobsLibrary();
    const privateCover = await media(bob.id, "cover", { bookId: priv.id });
    const privateBookContent = await media(bob.id, "content", {
      noteId: privNote.id,
    });
    const publicCover = await media(bob.id, "cover", { bookId: pub.id });
    expect(await getMediaForViewer(null, publicCover.id)).toBeNull();
    await updateBook(bob.id, pub.id, {
      ...baseBook,
      title: pub.title,
      coverAssetId: publicCover.id,
    });
    const draftContent = await media(bob.id, "content", { noteId: draft.id });
    const publishedContent = await media(bob.id, "content", {
      noteId: published.id,
    });
    const unlinked = await media(bob.id, "content", {});
    const avatar = await media(bob.id, "avatar", {});

    for (const viewer of [{ id: alice.id }, null]) {
      expect(await getMediaForViewer(viewer, privateCover.id)).toBeNull();
      expect(await getMediaForViewer(viewer, privateBookContent.id)).toBeNull();
      expect(await getMediaForViewer(viewer, draftContent.id)).toBeNull();
      expect(await getMediaForViewer(viewer, unlinked.id)).toBeNull();
      expect(await getMediaForViewer(viewer, publicCover.id)).not.toBeNull();
      expect(
        await getMediaForViewer(viewer, publishedContent.id),
      ).not.toBeNull();
      expect(await getMediaForViewer(viewer, avatar.id)).not.toBeNull();
    }
    for (const id of [
      privateCover.id,
      privateBookContent.id,
      draftContent.id,
      unlinked.id,
    ]) {
      expect(await getMediaForViewer({ id: bob.id }, id)).not.toBeNull();
    }
  });

  it("deleting a book removes its stored files", async () => {
    const book = await createBook(alice.id, {
      ...baseBook,
      title: "Disposable",
    });
    const ch = await createChapter(alice.id, book.id, "c");
    const note = await createNote(alice.id, ch.id);
    const key = buildStorageKey("content", alice.id, "png");
    await getStorage().put(key, new Uint8Array([1, 2, 3]), "image/png");
    await recordMediaAsset(alice.id, {
      kind: "content",
      storageKey: key,
      mimeType: "image/png",
      size: 3,
      originalName: "a.png",
      noteId: note.id,
      bookId: book.id,
    });
    expect(await getStorage().stat(key)).not.toBeNull();
    await deleteBook(alice.id, book.id);
    expect(await getStorage().stat(key)).toBeNull();
  });
});

describe("search input handling", () => {
  it("treats LIKE wildcards literally", async () => {
    await bobsLibrary();
    expect((await searchPublic("%")).books).toHaveLength(0);
    expect((await searchPublic("_")).notes).toHaveLength(0);
  });

  it("slugs are unique per owner, so two users can share a slug", async () => {
    const a = await createBook(alice.id, {
      ...baseBook,
      title: "Shared Title",
      visibility: "public",
    });
    const b = await createBook(bob.id, {
      ...baseBook,
      title: "Shared Title",
      visibility: "public",
    });
    expect(a.slug).toBe(b.slug);
    expect((await getBookForViewer(null, "alice", a.slug))?.book.id).toBe(a.id);
    expect((await getBookForViewer(null, "bob", b.slug))?.book.id).toBe(b.id);
    const again = await createBook(alice.id, {
      ...baseBook,
      title: "Shared Title",
    });
    expect(again.slug).toBe(`${a.slug}-2`);
  });
});

it("creates a first chapter and draft only once for the owner", async () => {
  const book = await createBook(alice.id, { ...baseBook, title: "晨雾" });
  expect(() => startFirstDraft(bob.id, book.id)).toThrow(NotFoundError);
  const id = startFirstDraft(alice.id, book.id);
  expect(() => startFirstDraft(alice.id, book.id)).toThrow(/已有章节/);
  const { chapters } = await getOwnedBookDetail(alice.id, book.id);
  expect(chapters).toHaveLength(1);
  expect(chapters[0].notes).toMatchObject([{ id, status: "draft" }]);
});
