import { z } from "zod";
import {
  COVER_STYLES,
  NOTE_STATUSES,
  VISIBILITIES,
} from "@/lib/db/schema/library";
import { HEX_COLOR } from "@/lib/utils/color";
import { SLUG_PATTERN } from "@/lib/utils/slug";

const id = z.string().regex(/^[0-9a-zA-Z_-]{8,64}$/, { error: "无效的标识" });

export const bookInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "请填写书名" })
    .max(80, { error: "书名最多 80 个字符" }),
  description: z
    .string()
    .trim()
    .max(500, { error: "简介最多 500 个字符" })
    .default(""),
  color: z.string().regex(HEX_COLOR, { error: "颜色格式无效" }),
  coverStyle: z.enum(COVER_STYLES),
  visibility: z.enum(VISIBILITIES).default("private"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60, { error: "链接最多 60 个字符" })
    .refine((s) => s === "" || SLUG_PATTERN.test(s), {
      error: "链接只能包含小写字母、数字和连字符",
    })
    .optional(),
  coverAssetId: id.nullable().optional(),
});
export type BookFormInput = z.infer<typeof bookInputSchema>;

export const chapterTitleSchema = z
  .string()
  .trim()
  .min(1, { error: "请填写章节名" })
  .max(80, { error: "章节名最多 80 个字符" });

export const noteSaveSchema = z.object({
  title: z.string().max(120, { error: "标题最多 120 个字符" }),
  content: z.string().max(200_000, { error: "内容过长（上限 20 万字符）" }),
});

export const noteStatusSchema = z.enum(NOTE_STATUSES);
export const directionSchema = z.enum(["up", "down"]);
export const idSchema = id;

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "请填写昵称" })
    .max(40, { error: "昵称最多 40 个字符" }),
  bio: z.string().trim().max(300, { error: "简介最多 300 个字符" }).default(""),
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "输入无效";
}
