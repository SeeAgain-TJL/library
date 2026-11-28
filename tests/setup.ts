import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Every test file gets its own throwaway database and upload directory.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "living-library-test-"));
process.env.DATABASE_PATH = path.join(dir, "test.sqlite");
process.env.STORAGE_PATH = path.join(dir, "uploads");
