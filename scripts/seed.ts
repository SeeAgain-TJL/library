// Optional editorial collection, not demo users. Never adopt or overwrite an existing account.
import { exercises } from "./editorial-exercises";
import { eq, and } from "drizzle-orm";
import { getDb, closeDb } from "../lib/db/client";
import { user, books, chapters, notes } from "../lib/db/schema";
import { createId } from "../lib/utils/id";
import { excerpt, countWords } from "../lib/utils/text";
const volumes = [
  {
    title: "山野手记",
    slug: "field-notes",
    description: "沿一条小径，记录叶片、风向与一天里缓慢移动的光。",
    color: "#324b39",
    style: "classic",
    chapter: "林间观察",
    note: "如何记录一株植物",
    text: "## 先画轮廓\n\n在纸上画三条线：主茎的方向、最长的叶柄、树冠的边界。暂时不知道名字也没关系，尺度和位置比猜测更有用。\n\n## 留下坐标\n\n记下观察时间、天气、叶序和土壤湿度。下周回到同一个地点，再用另一种颜色补记变化。\n\n> 一页可靠的观察，胜过十个仓促的命名。",
  },
  {
    title: "天体与尺度",
    slug: "celestial-measures",
    description: "从一段影子开始，理解时间、角度与遥远的距离。",
    color: "#38495c",
    style: "geometric",
    chapter: "一日天文台",
    note: "给影子做一份日记",
    text: "## 准备\n\n在平整的地面竖起一根短杆，每隔一段时间标记影尖。写下标记的时刻，把它们连成一条曲线。\n\n## 比较\n\n哪一次影子最短？记录杆长和影长，用同一把尺子，避免单位误差。明天在相同位置再做一次。",
  },
  {
    title: "纸上建筑",
    slug: "paper-architecture",
    description: "以手绘的线条，读懂房间、门廊和城市的留白。",
    color: "#874c39",
    style: "minimal",
    chapter: "空间练习",
    note: "用负形画一扇窗",
    text: "## 暂时忘记窗框\n\n不要先画木条，而是画透过玻璃看见的几块天空。用线框出这些空白，窗的厚度就自然出现了。\n\n## 观察光线\n\n用一层轻灰区分朝光面和背光面。最后只给最暗的交界处加深一次，保留纸张本身的亮度。",
  },
] as const;
try {
  process.loadEnvFile(".env.local");
} catch {
  /* deployment injects environment */
}
const owner = "livinglibraryeditorial",
  db = getDb(),
  now = Date.now();
db.transaction((tx) => {
  const existing = tx
    .select()
    .from(user)
    .where(eq(user.username, "library_press"))
    .get();
  if (existing && existing.id !== owner)
    throw Error("编辑部用户名已被使用；为保护既有用户，未写入任何内容。");
  if (!existing)
    tx.insert(user)
      .values({
        id: owner,
        name: "图书馆编辑部",
        username: "library_press",
        email: "editorial@living-library.invalid",
        bio: "为开馆展柜编选的观察与实践手记。",
      })
      .run();
  volumes.forEach((v, i) => {
    if (
      tx
        .select({ id: books.id })
        .from(books)
        .where(and(eq(books.userId, owner), eq(books.slug, v.slug)))
        .get()
    )
      return;
    const id = createId(),
      ch = createId(),
      date = new Date(now - i * 1000);
    tx.insert(books)
      .values({
        id,
        userId: owner,
        title: v.title,
        slug: v.slug,
        description: v.description,
        color: v.color,
        coverStyle: v.style,
        visibility: "public",
        createdAt: date,
        updatedAt: date,
      })
      .run();
    tx.insert(chapters)
      .values({ id: ch, bookId: id, title: v.chapter, position: 0 })
      .run();
    tx.insert(notes)
      .values({
        id: createId(),
        userId: owner,
        bookId: id,
        chapterId: ch,
        title: v.note,
        content: v.text,
        excerpt: excerpt(v.text),
        wordCount: countWords(v.text),
        status: "published",
        position: 0,
        publishedAt: date,
      })
      .run();
  });
  for (const v of volumes) {
    const book = tx
      .select({ id: books.id })
      .from(books)
      .where(and(eq(books.userId, owner), eq(books.slug, v.slug)))
      .get();
    if (!book) continue;
    const entry = exercises[v.slug];
    const chapterId = `atlas-ch-${v.slug}`;
    const noteId = `atlas-note-${v.slug}`;
    tx.insert(chapters)
      .values({
        id: chapterId,
        bookId: book.id,
        title: "图版观察课",
        position: 1,
      })
      .onConflictDoNothing()
      .run();
    tx.insert(notes)
      .values({
        id: noteId,
        userId: owner,
        bookId: book.id,
        chapterId,
        title: entry.title,
        content: entry.body,
        excerpt: excerpt(entry.body),
        wordCount: countWords(entry.body),
        status: "published",
        position: 0,
        publishedAt: new Date(now),
      })
      .onConflictDoNothing()
      .run();
  }
});
closeDb();
console.log("Editorial volumes ready.");
