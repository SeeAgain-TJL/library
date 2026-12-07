// Never run smoke / browser writes against the user's database or public domain.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
const smoke = process.argv.includes("--smoke"),
  port = smoke ? "10012" : "10011",
  base = `http://127.0.0.1:${port}`;
const { createServer } = await import("node:net");
await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(Number(port), "127.0.0.1", () => probe.close(resolve));
});
const root = mkdtempSync(join(tmpdir(), "living-library-e2e-"));
Object.assign(process.env, {
  DATABASE_PATH: join(root, "db.sqlite"),
  STORAGE_PATH: join(root, "uploads"),
  BETTER_AUTH_URL: base,
  BETTER_AUTH_SECRET: randomBytes(40).toString("hex"),
  NEXT_TELEMETRY_DISABLED: "1",
});
const standalone = process.env.STANDALONE_DIR
  ? resolve(process.env.STANDALONE_DIR)
  : null;
const releaseLauncher = standalone && process.platform === "linux";
const executable = releaseLauncher ? "/bin/sh" : process.execPath;
const migrationArgs = releaseLauncher
  ? ["./start.sh", "--migrate"]
  : ["scripts/migrate.mjs"];
const migrated = spawnSync(executable, migrationArgs, {
  cwd: standalone ?? process.cwd(),
  stdio: "inherit",
});
if (migrated.status !== 0) process.exit(1);
if (!standalone) {
  const seed = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/seed.ts"],
    { stdio: "inherit" },
  );
  if (seed.status !== 0) process.exit(1);
}
// Only the disposable browser-test database gets this random operator.
if (!standalone && !smoke && process.env.E2E_OPERATOR_SECRET) {
  const init = spawnSync(process.execPath, ["scripts/create-admin.mjs"], {
    input: process.env.E2E_OPERATOR_SECRET,
    encoding: "utf8",
  });
  if (init.status !== 0) throw Error(init.stderr);
  for (const line of init.stdout.trim().split(/\r?\n/)) {
    const [key, value] = line.split("=");
    if (key === "LIBRARY_ADMIN_ID") process.env[key] = value;
  }
  delete process.env.E2E_OPERATOR_SECRET;
}
const runArgs = releaseLauncher
  ? ["./start.sh"]
  : standalone
    ? ["server.js"]
    : [
        "node_modules/next/dist/bin/next",
        "start",
        "-p",
        port,
        "-H",
        "127.0.0.1",
      ];
const child = spawn(executable, runArgs, {
  cwd: standalone ?? process.cwd(),
  env: { ...process.env, PORT: port, HOSTNAME: "127.0.0.1" },
  stdio: "inherit",
});
child.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
process.on("SIGTERM", () => child.kill());
process.on("SIGINT", () => child.kill());
child.on("exit", (code) => {
  // In smoke mode, the checks decide the result. SIGTERM can yield 143 on Linux.
  if (!smoke) process.exit(code ?? 0);
});
if (smoke) {
  let result = 1;
  try {
    let ready = false;
    for (let n = 0; n < 100; n++) {
      if (child.exitCode !== null || child.signalCode !== null)
        throw Error("test server exited");
      try {
        const r = await fetch(base);
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    if (!ready) throw new Error("Test server did not become healthy");
    const runner = spawn(process.execPath, ["scripts/smoke.mjs", base], {
      stdio: "inherit",
    });
    result = await new Promise((resolve) =>
      runner.on("exit", (c) => resolve(c ?? 1)),
    );
  } finally {
    child.kill();
    process.exitCode = result;
  }
}
