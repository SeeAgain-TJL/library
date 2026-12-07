import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  realpathSync,
} from "node:fs";
import { resolve, relative, join, isAbsolute, sep } from "node:path";

// Select files explicitly: Next's standalone directory can include build-time .env files.
const arg = process.argv[2];
if (!arg)
  throw new Error(
    "Usage: node scripts/stage-release.mjs dist-temp/<new-directory>",
  );
const target = resolve(arg);
if (!/^dist-temp[\\/][A-Za-z0-9-]+$/.test(relative(process.cwd(), target))) {
  throw new Error("Stage the release in a fresh, direct child of dist-temp");
}
if (existsSync(target))
  throw new Error(`Release staging directory already exists: ${target}`);
const from = resolve(".next/standalone");
if (!existsSync(join(from, "server.js")))
  throw new Error("Build with LIBRARY_STANDALONE=1 first");
mkdirSync(target, { recursive: true });
for (const name of ["server.js", "package.json", "node_modules", ".next"]) {
  cpSync(join(from, name), join(target, name), {
    recursive: true,
    verbatimSymlinks: true,
  });
}
for (const name of ["public", "drizzle", "deploy"]) {
  cpSync(name, join(target, name), { recursive: true });
}
cpSync(".next/static", join(target, ".next/static"), { recursive: true });
mkdirSync(join(target, "scripts"));
copyFileSync("scripts/migrate.mjs", join(target, "scripts/migrate.mjs"));
copyFileSync(
  "scripts/create-admin.mjs",
  join(target, "scripts/create-admin.mjs"),
);
copyFileSync("deploy/start.sh", join(target, "start.sh"));

// Migration runs outside Next and requires Drizzle's package exports. The bundler
// also cannot infer which prebuilt SQLite addon is selected at runtime.
const sqlite = "node_modules/better-sqlite3";
for (const name of [
  `${sqlite}/lib`,
  `${sqlite}/package.json`,
  `${sqlite}/LICENSE`,
  "node_modules/drizzle-orm",
]) {
  cpSync(name, join(target, name), { recursive: true });
}
const native = `${sqlite}/prebuilds/${process.platform}-${process.arch}.node`;
mkdirSync(join(target, sqlite, "prebuilds"), { recursive: true });
// Prefer a target-native build when the upstream prebuild needs a newer glibc.
const compiled = `${sqlite}/build/Release/better_sqlite3.node`;
copyFileSync(existsSync(compiled) ? compiled : native, join(target, native));
copyFileSync("deploy/BINARY-DEPLOY.md", join(target, "DEPLOY.md"));
// Turbopack links hashed external packages below .next/node_modules. A default
// cpSync would convert them to absolute build-machine paths and hide the issue
// during smoke testing while the build tree still exists.
function verifyLinks(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      if (
        isAbsolute(readlinkSync(file)) ||
        !realpathSync(file).startsWith(realpathSync(target) + sep)
      ) {
        throw new Error(
          `Release link must resolve inside the staged directory: ${file}`,
        );
      }
    } else if (entry.isDirectory()) {
      verifyLinks(file);
    }
  }
}
if (process.platform === "linux") verifyLinks(target);
console.log(`Staged standalone release: ${target}`);
