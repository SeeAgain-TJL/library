import { relations } from "drizzle-orm";
import { user } from "./auth";
import { books, chapters, mediaAssets, notes } from "./library";

export const userRelations = relations(user, ({ many }) => ({
  books: many(books),
}));

export const bookRelations = relations(books, ({ one, many }) => ({
  owner: one(user, { fields: [books.userId], references: [user.id] }),
  chapters: many(chapters),
  notes: many(notes),
  coverAsset: one(mediaAssets, {
    fields: [books.coverAssetId],
    references: [mediaAssets.id],
  }),
}));

export const chapterRelations = relations(chapters, ({ one, many }) => ({
  book: one(books, { fields: [chapters.bookId], references: [books.id] }),
  notes: many(notes),
}));

export const noteRelations = relations(notes, ({ one }) => ({
  book: one(books, { fields: [notes.bookId], references: [books.id] }),
  chapter: one(chapters, {
    fields: [notes.chapterId],
    references: [chapters.id],
  }),
}));
