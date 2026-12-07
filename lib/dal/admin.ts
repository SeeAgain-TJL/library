import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { operatorAccess } from "@/lib/auth/operator";
import { db } from "@/lib/db/client";
import { books, user, mediaAssets } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";
import { landscapeUrl, naturalJacket } from "@/lib/landscapes";

const key = z.string().min(1).max(128);
const filter = z.object({
  section: z.enum(["users", "books"]),
  q: z.string().trim().max(100),
  page: z.number().int().positive().max(10000000),
  owner: key.optional(),
  visibility: z.enum(["all", "private", "public"]),
});
export type DeskFilter = z.infer<typeof filter>;
const pageSize = 10;
const targetSchema = z.object({
  kind: z.enum(["user", "book"]),
  id: key,
  version: z.string().max(200),
  confirm: z.literal("删除"),
});
export type DeleteTarget = z.infer<typeof targetSchema>;

function contact(email: string, phone: string | null) {
  if (phone) return `${phone.slice(-11, -8)} **** ${phone.slice(-4)}`;
  if (email.endsWith(".invalid")) return "";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}•••@${domain}`;
}
// Read just the catalogue metadata, never private text, credentials or uploaded files.
const userFields = sql`u.id, u.name, u.username, u.email, u.phone_number phone, u.created_at created, u.updated_at updated,
  (select count(*) from books where user_id=u.id) volumes,
  (select count(*) from notes where user_id=u.id) pages,
  (select count(*) from clippings where user_id=u.id) clips`;
const bookFields = sql`b.id,b.title,b.visibility,b.cover_style style,b.user_id owner,b.updated_at updated,
  (select count(*) from notes where book_id=b.id) pages,
  (select count(*) from chapters where book_id=b.id) chapters`;
type UserRow = {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string | null;
  created: number;
  updated: number;
  volumes: number;
  pages: number;
  clips: number;
};
type BookRow = {
  id: string;
  title: string;
  visibility: "public" | "private";
  style: string;
  owner: string;
  updated: number;
  pages: number;
  chapters: number;
};
function version(r: UserRow | BookRow) {
  return "clips" in r
    ? [r.updated, r.volumes, r.pages, r.clips].join(":")
    : [r.updated, r.chapters, r.pages].join(":");
}

export async function catalogue(input: DeskFilter) {
  const operator = await operatorAccess();
  if (!operator) return null;
  const f = filter.parse(input);
  const byBooks = f.section === "books";
  const query = f.q.toLowerCase();
  const owner =
    byBooks && f.owner
      ? db
          .select({ id: user.id, name: user.name })
          .from(user)
          .where(eq(user.id, f.owner))
          .get()
      : undefined;
  const matches = query
    ? sql`(instr(lower(u.name),${query}) or instr(lower(u.username),${query}) or instr(lower(u.email),${query}) or instr(u.phone_number,${query}) ${byBooks ? sql`or instr(lower(b.title),${query})` : sql``})`
    : sql`1`;
  const source = byBooks
    ? sql`from books b join user u on u.id=b.user_id where ${matches}
    ${f.owner ? sql`and b.user_id=${f.owner}` : sql``}
    ${f.visibility !== "all" ? sql`and b.visibility=${f.visibility}` : sql``}`
    : sql`from user u where ${matches}`;
  const counts = db.get<{
    users: number;
    books: number;
    notes: number;
    total: number;
  }>(
    sql`select (select count(*) from user) users, (select count(*) from books) books, (select count(*) from notes) notes, (select count(*) ${source}) total`,
  )!;
  const pages = Math.max(1, Math.ceil(counts.total / pageSize));
  const page = Math.min(pages, f.page);
  const range = sql`limit ${pageSize} offset ${(page - 1) * pageSize}`;
  const rows = byBooks
    ? db
        .all<BookRow & { name: string; username: string }>(
          sql`select ${bookFields}, u.name,u.username ${source} order by b.updated_at desc,b.id ${range}`,
        )
        .map((r) => ({
          kind: "book" as const,
          id: r.id,
          title: r.title,
          owner: r.name,
          handle: r.username,
          date: r.updated,
          visible: r.visibility === "public",
          notes: r.pages,
          chapters: r.chapters,
          cover:
            r.style === "image"
              ? null
              : landscapeUrl(naturalJacket(r.style, r.title)),
          version: version(r),
        }))
    : db
        .all<UserRow>(
          sql`select ${userFields} ${source} order by u.created_at desc,u.id ${range}`,
        )
        .map((r) => ({
          kind: "user" as const,
          id: r.id,
          title: r.name,
          handle: r.username,
          self: r.id === operator.id,
          contact: contact(r.email, r.phone),
          date: r.created,
          volumes: r.volumes,
          clips: r.clips,
          notes: r.pages,
          version: version(r),
        }));
  return { counts, rows, pages, owner, filter: { ...f, page } };
}
export type Catalogue = NonNullable<Awaited<ReturnType<typeof catalogue>>>;
export type DeskRow = Catalogue["rows"][number];

export async function removeEntry(input: DeleteTarget) {
  const actor = await operatorAccess();
  const parsed = targetSchema.safeParse(input);
  if (!actor || !parsed.success) return { error: "操作未授权，请重新登录。" };
  const { kind, id, version: expected } = parsed.data;
  if (kind === "user" && id === actor.id)
    return { error: "不能删除当前管理员。" };
  // Check the displayed impact and collect opaque file keys under the same write lock as the cascade.
  const removed = db.transaction(
    (tx) => {
      const row =
        kind === "user"
          ? tx.get<UserRow>(
              sql`select ${userFields} from user u where u.id=${id}`,
            )
          : tx.get<BookRow>(
              sql`select ${bookFields} from books b where b.id=${id}`,
            );
      if (!row || version(row) !== expected) return null;
      const files = tx
        .select({ key: mediaAssets.storageKey })
        .from(mediaAssets)
        .where(
          kind === "user"
            ? eq(mediaAssets.userId, id)
            : eq(mediaAssets.bookId, id),
        )
        .all();
      if (kind === "user") tx.delete(user).where(eq(user.id, id)).run();
      else tx.delete(books).where(eq(books.id, id)).run();
      return files;
    },
    { behavior: "immediate" },
  );
  if (!removed) return { error: "记录已变化，请刷新后重新确认。" };
  let failed = 0;
  for (const file of removed) {
    try {
      await getStorage().delete(file.key);
    } catch {
      failed++;
      console.error("admin: file cleanup failed", file.key);
    }
  }
  console.info(
    "admin: deleted",
    JSON.stringify({
      actor: actor.id,
      kind,
      id,
      files: removed.length,
      failed,
    }),
  );
  return { error: null, failed };
}
