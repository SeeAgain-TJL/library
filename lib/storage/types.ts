/**
 * Storage boundary. Business code only ever sees opaque keys; swapping local disk for
 * S3/OSS/R2 means writing another StorageAdapter and returning it from getStorage().
 */
export type ByteRange = { start: number; end: number }; // inclusive

export interface StorageAdapter {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  /** Stream a whole object or an inclusive byte range. Returns null if missing. */
  read(
    key: string,
    range?: ByteRange,
  ): Promise<{ stream: ReadableStream<Uint8Array>; size: number } | null>;
  stat(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
}
