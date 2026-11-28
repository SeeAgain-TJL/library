import { createId } from "@/lib/utils/id";

/** Keys look like "content/<userId>/202611/<random>.png" and are generated server-side only. */
export const STORAGE_KEY_PATTERN =
  /^(avatar|cover|content)\/[0-9a-zA-Z-]{8,64}\/\d{6}\/[0-9a-zA-Z]{16,64}\.[a-z0-9]{2,5}$/;

export function isValidStorageKey(key: string): boolean {
  return STORAGE_KEY_PATTERN.test(key) && !key.includes("..");
}

export function buildStorageKey(
  kind: "avatar" | "cover" | "content",
  userId: string,
  ext: string,
  now = new Date(),
): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const key = `${kind}/${userId}/${ym}/${createId(24)}.${ext}`;
  if (!isValidStorageKey(key))
    throw new Error("Refusing to build an invalid storage key");
  return key;
}
