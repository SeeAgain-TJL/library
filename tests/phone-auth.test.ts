import { randomBytes } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { handleAuthPost } from "@/lib/auth/server";
import { getDb } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";
import { migrateTestDb } from "./helpers";
const origin = "http://localhost:10001",
  password = "long-test-password",
  phoneNumber = "13900001122";
function post(path: string, body: Record<string, unknown>, source = origin) {
  return handleAuthPost(
    new Request(`${origin}/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: source },
      body: JSON.stringify(body),
    }),
  );
}
beforeAll(() => {
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
  migrateTestDb();
});
test("password-only registration keeps the number private and unverified, and reopens the same account", async () => {
  expect(
    (await post("sign-up/phone", { phoneNumber, password: "weak" })).ok,
  ).toBe(false);
  const first = await post("sign-up/phone", { phoneNumber, password });
  expect(first.status).toBe(200);
  expect(first.headers.get("set-cookie")).toContain("session_token");
  const data = (await first.json()).user;
  expect(JSON.stringify(data)).not.toContain(phoneNumber);
  const stored = getDb().select().from(user).where(eq(user.id, data.id)).get();
  expect(stored?.phoneNumber).toBe("+86" + phoneNumber);
  expect(stored?.phoneNumberVerified).toBe(false);
  const again = await post("sign-in/phone", {
    phoneNumber: "+86 139-0000-1122",
    password,
  });
  expect(again.status).toBe(200);
  expect((await again.json()).user.id).toBe(data.id);
  expect(
    (
      await post("sign-up/phone", {
        phoneNumber,
        password: "a-different-secret",
      })
    ).ok,
  ).toBe(false);
  expect(
    (
      await post("sign-in/phone", {
        phoneNumber,
        password: "a-different-secret",
      })
    ).ok,
  ).toBe(false);
  expect(
    (await post("sign-in/phone", { phoneNumber: "13900001123", password })).ok,
  ).toBe(false);
});
test("rejects malformed phones and cross-origin credential requests", async () => {
  expect(
    (await post("sign-up/phone", { phoneNumber: "not a phone", password }))
      .status,
  ).toBe(400);
  expect(
    (
      await post(
        "sign-up/phone",
        { phoneNumber: "13900001156", password },
        "https://elsewhere.example",
      )
    ).ok,
  ).toBe(false);
});

test("email registration without a username assigns independent private-safe profile handles", async () => {
  const handles = new Set<string>();
  for (const email of ["may@example.test", "lin@example.test"]) {
    const res = await post("sign-up/email", {
      email,
      password,
      name: "新读者",
    });
    expect(res.status).toBe(200);
    const reader = (await res.json()).user;
    expect(reader.username).toMatch(/^reader_[0-9a-f]{18}$/);
    handles.add(reader.username);
    const login = await post("sign-in/email", { email, password });
    expect((await login.json()).user.id).toBe(reader.id);
  }
  expect(handles.size).toBe(2);
});
