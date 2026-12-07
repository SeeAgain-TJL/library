import { landscapes } from "@/lib/landscapes";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const VISIBILITIES = ["private", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const NOTE_STATUSES = ["draft", "published"] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];

export const COVER_STYLES = [
  ...landscapes,
  "classic",
  "minimal",
  "arcade",
  "weave",
  "folio",
  "geometric",
  "image",
] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];

export const MEDIA_KINDS = ["avatar", "cover", "content"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

const createdAt = integer("created_at", { mode: "timestamp_ms" })
  .notNull()
  .$defaultFn(() => new Date());
const updatedAt = integer("updated_at", { mode: "timestamp_ms" })
  .notNull()
  .$defaultFn(() => new Date());

export const books = sqliteTable(
  "books",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Unique per owner; used in public URLs. */
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    color: text("color").notNull().default("#7a2e2a"),
    coverStyle: text("cover_style", { enum: COVER_STYLES })
      .notNull()
      .default("classic"),
    coverAssetId: text("cover_asset_id").references(
      (): AnySQLiteColumn => mediaAssets.id,
      {
        onDelete: "set null",
      },
    ),
    /** New books are private by default. */
    visibility: text("visibility", { enum: VISIBILITIES })
      .notNull()
      .default("private"),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex("books_user_slug_uq").on(t.userId, t.slug),
    index("books_user_updated_idx").on(t.userId, t.updatedAt),
    index("books_visibility_updated_idx").on(t.visibility, t.updatedAt),
  ],
);

export const chapters = sqliteTable(
  "chapters",
  {
    id: text("id").primaryKey(),
    bookId: text("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    position: integer("position").notNull().default(0),
    createdAt,
    updatedAt,
  },
  (t) => [index("chapters_book_position_idx").on(t.bookId, t.position)],
);

export const notes = sqliteTable(
  "notes",
  {
    id: text("id").primaryKey(),
    /** Denormalised owner + book for cheap permission checks and queries. */
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: text("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    chapterId: text("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
    status: text("status", { enum: NOTE_STATUSES }).notNull().default("draft"),
    position: integer("position").notNull().default(0),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    createdAt,
    updatedAt,
  },
  (t) => [
    index("notes_chapter_position_idx").on(t.chapterId, t.position),
    index("notes_book_status_idx").on(t.bookId, t.status),
    index("notes_status_published_idx").on(t.status, t.publishedAt),
  ],
);

export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Access to cover/content media follows the linked book (and note). */
    bookId: text("book_id").references((): AnySQLiteColumn => books.id, {
      onDelete: "cascade",
    }),
    noteId: text("note_id").references(() => notes.id, {
      onDelete: "set null",
    }),
    kind: text("kind", { enum: MEDIA_KINDS }).notNull(),
    /** Opaque key understood only by the storage adapter. Never an absolute path. */
    storageKey: text("storage_key").notNull().unique(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    originalName: text("original_name").notNull().default(""),
    createdAt,
  },
  (t) => [
    index("media_user_idx").on(t.userId),
    index("media_book_idx").on(t.bookId),
    index("media_note_idx").on(t.noteId),
  ],
);

export type BookRow = typeof books.$inferSelect;
export type ChapterRow = typeof chapters.$inferSelect;
export type NoteRow = typeof notes.$inferSelect;
export type MediaAssetRow = typeof mediaAssets.$inferSelect;
export const clippings = sqliteTable(
  "clippings",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    source: text("source").notNull().default(""),
    createdAt,
  },
  (t) => [index("clippings_owner_date_idx").on(t.userId, t.createdAt, t.id)],
);
