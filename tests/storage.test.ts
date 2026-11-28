import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectFileType } from "@/lib/storage/file-type";
import { buildStorageKey, isValidStorageKey } from "@/lib/storage/keys";
import { LocalDiskStorage } from "@/lib/storage/local";

const userId = "3f1c2a90-1111-4222-8333-444455556666";

async function readAll(stream: ReadableStream<Uint8Array>) {
  const chunks: number[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(...value);
  }
  return chunks;
}

describe("storage keys", () => {
  it("rejects traversal and absolute paths", () => {
    for (const bad of [
      "../secret",
      "content/../../etc/passwd",
      "/etc/passwd",
      "C:\\Windows\\win.ini",
      "content\\..\\..\\x.png",
      `content/${userId}/202611/../../../../x.png`,
      "",
    ]) {
      expect(isValidStorageKey(bad), bad).toBe(false);
    }
    expect(isValidStorageKey(buildStorageKey("content", userId, "png"))).toBe(
      true,
    );
  });

  it("the adapter refuses to resolve invalid keys", () => {
    const storage = new LocalDiskStorage(
      fs.mkdtempSync(path.join(os.tmpdir(), "ll-store-")),
    );
    expect(() => storage.resolve("../../outside.png")).toThrow();
    expect(() => storage.resolve("avatar/x/../../y.png")).toThrow();
  });

  it("round-trips data, supports byte ranges, and never overwrites", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ll-store-"));
    const storage = new LocalDiskStorage(root);
    const key = buildStorageKey("content", userId, "mp4");
    await storage.put(key, new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(storage.resolve(key).startsWith(path.resolve(root) + path.sep)).toBe(
      true,
    );

    const whole = await storage.read(key);
    expect(await readAll(whole!.stream)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    const part = await storage.read(key, { start: 2, end: 4 });
    expect(await readAll(part!.stream)).toEqual([2, 3, 4]);

    await expect(storage.put(key, new Uint8Array([1]))).rejects.toThrow();
    await storage.delete(key);
    expect(await storage.stat(key)).toBeNull();
  });
});

describe("file type detection uses content, not names", () => {
  const pad = (head: number[]) =>
    new Uint8Array([...head, ...new Array(16).fill(0)]);

  it("recognises allowed formats", () => {
    expect(
      detectFileType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        ?.mime,
    ).toBe("image/png");
    expect(detectFileType(pad([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe(
      "image/jpeg",
    );
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(detectFileType(webp)?.mime).toBe("image/webp");
    const mp4 = new Uint8Array([
      0,
      0,
      0,
      0x18,
      ...new TextEncoder().encode("ftypisom"),
      0,
      0,
      0,
      0,
    ]);
    expect(detectFileType(mp4)?.mime).toBe("video/mp4");
  });

  it("rejects SVG, HTML and scripts", () => {
    for (const text of [
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "<!doctype html><script>x</script>",
      "#!/bin/sh\nrm -rf /",
    ]) {
      expect(detectFileType(new TextEncoder().encode(text))).toBeNull();
    }
  });
});
