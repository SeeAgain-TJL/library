import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema/auth";
import { env } from "@/lib/env";

// Only a phone registration can supply this private field to the user-create hook.
const registeringPhone = new AsyncLocalStorage<string>();
function init() {
  if (!env.authSecret || env.authSecret.length < 32)
    throw Error("BETTER_AUTH_SECRET must be set (at least 32 characters).");
  return betterAuth({
    baseURL: env.baseUrl,
    secret: env.authSecret,
    trustedOrigins: env.trustedOrigins,
    database: drizzleAdapter(getDb(), { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    user: {
      additionalFields: {
        phoneNumber: {
          type: "string",
          required: false,
          input: false,
          returned: false,
          unique: true,
        },
      },
    },
    rateLimit: { customRules: { "/sign-in/username": { window: 60, max: 6 } } },
    databaseHooks: {
      user: {
        update: {
          before: async (data) => {
            // Reserve the operator handle on updates as well as on registration.
            if (
              "username" in data &&
              typeof data.username === "string" &&
              data.username.toLowerCase() === "admin"
            )
              throw new APIError("BAD_REQUEST", { message: "不能修改用户名" });
          },
        },
        create: {
          before: async (data) => {
            const phoneNumber = registeringPhone.getStore();
            if (!phoneNumber && data.email.endsWith("@phone.invalid"))
              throw new APIError("BAD_REQUEST", { message: "请使用真实邮箱" });
            // Public profile URLs never contain the email address or the phone number.
            const handle =
              ("username" in data &&
                typeof data.username === "string" &&
                data.username) ||
              `reader_${randomUUID().replaceAll("-", "").slice(0, 18)}`;
            if (
              handle.toLowerCase() === "admin" ||
              data.email.toLowerCase().endsWith("@admin.invalid")
            )
              throw new APIError("BAD_REQUEST", { message: "保留账号" });
            return {
              data: {
                ...data,
                username: handle,
                ...(phoneNumber && { phoneNumber }),
              },
            };
          },
        },
      },
    },
    plugins: [
      username({
        usernameValidator: (v) => /^[a-z0-9_]{3,30}$/.test(v),
        displayUsername: false,
      }),
    ],
  });
}
let instance: ReturnType<typeof init> | undefined;
export function getAuth() {
  return (instance ??= init());
}

/** Use the existing credential service for hashing, rate limiting, sessions and cookies. */
export async function handleAuthPost(request: Request) {
  const url = new URL(request.url);
  const signup = url.pathname === "/api/auth/sign-up/phone";
  if (!signup && url.pathname !== "/api/auth/sign-in/phone")
    return getAuth().handler(request);
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  )
    return new Response(null, { status: 415 });
  const origin = request.headers.get("origin");
  if (
    (origin &&
      ![new URL(env.baseUrl).origin, ...env.trustedOrigins].includes(origin)) ||
    (!origin && request.headers.get("sec-fetch-site") === "cross-site")
  )
    return new Response(null, { status: 403 });
  const input = await request.json().catch(() => null);
  const phone =
    typeof input?.phoneNumber === "string"
      ? input.phoneNumber.replace(/[\s-]/g, "").replace(/^(?:\+86|0086)/, "")
      : "";
  if (!/^1[3-9]\d{9}$/.test(phone) || typeof input?.password !== "string")
    return Response.json(
      { message: "请输入有效的手机号和密码" },
      { status: 400 },
    );
  const canonical = `+86${phone}`;
  const existing = getDb()
    .select({ email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.phoneNumber, canonical))
    .get();
  const opaqueId = randomUUID().replaceAll("-", "");
  const email = existing?.email ?? `${opaqueId}@phone.invalid`;
  url.pathname = signup ? "/api/auth/sign-up/email" : "/api/auth/sign-in/email";
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  const body = {
    email,
    password: input.password,
    ...(signup && {
      name: "新读者",
      username: `reader_${opaqueId.slice(0, 18)}`,
    }),
  };
  const delegated = new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return signup
    ? registeringPhone.run(canonical, () => getAuth().handler(delegated))
    : getAuth().handler(delegated);
}
