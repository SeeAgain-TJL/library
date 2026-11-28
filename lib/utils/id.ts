const ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** 16-char base62 random id (~95 bits). Works in Node and the browser. */
export function createId(size = 16): string {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % 62];
  return out;
}

export const ID_PATTERN = /^[0-9a-zA-Z_-]{8,64}$/;
