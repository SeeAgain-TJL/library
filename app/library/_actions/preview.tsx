"use server";
import { requireUser } from "@/lib/auth/session";
import { renderMarkdown } from "@/lib/markdown";
export async function preview(content: string) {
  await requireUser();
  if (typeof content !== "string" || content.length > 200000)
    return <p>内容过长，无法预览。</p>;
  return <div className="prose">{renderMarkdown(content).body}</div>;
}
