import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { ByteRange, StorageAdapter } from "./types";
import { isValidStorageKey } from "./keys";

/** Local-disk adapter. The root directory is private (never under /public). */
export class LocalDiskStorage implements StorageAdapter {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  /** Map a key to a path inside root, rejecting anything that could escape it. */
  resolve(key: string): string {
    if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
    const full = path.resolve(this.root, ...key.split("/"));
    if (!full.startsWith(this.root + path.sep))
      throw new Error("Invalid storage key");
    return full;
  }

  async put(key: string, data: Uint8Array): Promise<void> {
    const file = this.resolve(key);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.writeFile(file, data, { flag: "wx" }); // never overwrite
  }

  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const s = await fsp.stat(this.resolve(key));
      return s.isFile() ? { size: s.size } : null;
    } catch {
      return null;
    }
  }

  async read(key: string, range?: ByteRange) {
    const info = await this.stat(key);
    if (!info) return null;
    const node = fs.createReadStream(
      this.resolve(key),
      range ? { start: range.start, end: range.end } : undefined,
    );
    return {
      stream: Readable.toWeb(node) as ReadableStream<Uint8Array>,
      size: info.size,
    };
  }

  async delete(key: string): Promise<void> {
    await fsp.rm(this.resolve(key), { force: true });
  }
}
