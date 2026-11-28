/**
 * Centralised server-side configuration. Values come from .env / .env.local
 * (see .env.example). Paths are resolved relative to the project root.
 */
import path from "node:path";

function int(name: string, fallback: number): number {
  const v = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export const env = {
  get baseUrl() {
    return process.env.BETTER_AUTH_URL || "http://localhost:10001";
  },
  get authSecret() {
    return process.env.BETTER_AUTH_SECRET;
  },
  get storageRoot() {
    return path.resolve(
      /*turbopackIgnore: true*/ process.cwd(),
      process.env.STORAGE_PATH || "./storage/uploads",
    );
  },
  get maxImageBytes() {
    return int("MAX_IMAGE_MB", 8) * 1024 * 1024;
  },
  get maxVideoBytes() {
    return int("MAX_VIDEO_MB", 64) * 1024 * 1024;
  },
  get trustedOrigins() {
    return (process.env.TRUSTED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  },
};
