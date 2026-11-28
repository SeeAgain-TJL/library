import "server-only";
import { env } from "@/lib/env";
import { LocalDiskStorage } from "./local";
import type { StorageAdapter } from "./types";

let instance: StorageAdapter | undefined;

/** The single place that chooses a storage backend. */
export function getStorage(): StorageAdapter {
  instance ??= new LocalDiskStorage(env.storageRoot);
  return instance;
}

export type { StorageAdapter, ByteRange } from "./types";
