import { randomBytes } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
const prod = process.argv.includes("--production"),
  target = prod ? ".env.production.local" : ".env.local";
if (existsSync(target)) {
  console.log(`${target} already exists; nothing changed.`);
} else {
  writeFileSync(
    target,
    `BETTER_AUTH_URL=${prod ? "https://library.tingjieli.shop" : "http://localhost:10001"}\nBETTER_AUTH_SECRET=${randomBytes(48).toString("base64url")}\nDATABASE_PATH=./data/library.sqlite\nSTORAGE_PATH=./storage/uploads\nMAX_IMAGE_MB=8\nMAX_VIDEO_MB=64\n`,
    { flag: "wx", mode: 0o600 },
  );
  console.log(`Created ${target} with a new secret.`);
}
