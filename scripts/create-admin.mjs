import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

// Provision offline, never via a public registration request or by promoting an existing username.
if (process.stdin.isTTY)
  throw Error(
    "Pipe a temporary password on stdin. Do not pass passwords as arguments.",
  );
const input = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (input.length < 12 || input.includes("\n"))
  throw Error("Expected a single line of at least 12 characters.");
const prehashed = process.argv.includes("--from-hash");
if (!prehashed && input.length > 128) throw Error("Password too long");
const password = prehashed
  ? input
  : await (await import("better-auth/crypto")).hashPassword(input);
if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(password))
  throw Error("Unexpected credential format");
if (process.argv.includes("--hash-only")) {
  process.stdout.write(password); // for securely piping into the standalone installer
} else {
  const id = randomUUID(),
    now = Date.now();
  const db = new Database(
    process.env.DATABASE_PATH || "./data/library.sqlite",
    { fileMustExist: true },
  );
  try {
    db.transaction(() => {
      if (db.prepare("SELECT 1 FROM user WHERE lower(username)='admin'").get())
        throw Error(
          "admin already exists; refusing to modify any existing account.",
        );
      db.prepare(
        `INSERT INTO user(id,name,email,username,created_at,updated_at) VALUES(?, '管理员', ?, 'admin', ?, ?)`,
      ).run(id, `${randomUUID()}@admin.invalid`, now, now);
      db.prepare(
        `INSERT INTO account(id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES(?,?,'credential',?,?,?,?)`,
      ).run(randomUUID(), id, id, password, now, now);
    }).immediate();
    console.log(`LIBRARY_ADMIN_ID=${id}`);
  } finally {
    db.close();
  }
}
