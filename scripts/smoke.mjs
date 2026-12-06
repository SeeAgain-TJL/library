// End-to-end HTTP smoke test against a running server (npm run build && npm start).
// Usage: node scripts/smoke.mjs [baseUrl]
const BASE = process.argv[2] || "http://localhost:10001";
const H = { "Content-Type": "application/json", Origin: BASE };
const stamp = Date.now().toString(36);
let failures = 0;

function check(label, cond, detail = "") {
  console.log(
    `${cond ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`,
  );
  if (!cond) failures++;
}
const cookieOf = (res) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const form = (bytes, name, kind = "avatar") => {
  const f = new FormData();
  f.append("file", new Blob([bytes]), name);
  f.append("kind", kind);
  return f;
};

async function signUp(prefix) {
  const res = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({
      name: prefix,
      email: `${prefix}${stamp}@ex.test`,
      password: "correct-horse-1",
      username: `${prefix}_${stamp}`,
    }),
  });
  return { res, body: await res.text(), cookie: cookieOf(res) };
}

const a = await signUp("alice");
check(
  "sign up with username",
  a.res.status === 200 && a.cookie.includes("session_token"),
  `${a.res.status}`,
);

let r = await fetch(`${BASE}/api/auth/sign-up/email`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({
    name: "x",
    email: `nouser${stamp}@ex.test`,
    password: "correct-horse-1",
  }),
});
const noUsername = await r.json().catch(() => null);
check(
  "sign up without username assigns a generated handle and issues a session",
  r.ok &&
    /^reader_[0-9a-f]{18}$/.test(noUsername?.user?.username ?? "") &&
    cookieOf(r).includes("session_token"),
  String(r.status),
);

r = await fetch(`${BASE}/api/auth/sign-in/email`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({
    email: `alice${stamp}@ex.test`,
    password: "wrong-password",
  }),
});
check("wrong password is rejected", r.status === 401, String(r.status));
r = await fetch(`${BASE}/api/auth/sign-in/email`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({
    email: `alice${stamp}@ex.test`,
    password: "correct-horse-1",
  }),
});
check("sign in with email", r.status === 200, String(r.status));

r = await fetch(`${BASE}/library`, {
  headers: { Cookie: a.cookie },
  redirect: "manual",
});
check("/library with session", r.status === 200, String(r.status));
r = await fetch(`${BASE}/library`, { redirect: "manual" });
check(
  "/library anonymous redirects to /login",
  r.status >= 300 &&
    r.status < 400 &&
    (r.headers.get("location") || "").startsWith("/login"),
  `${r.status} ${r.headers.get("location")}`,
);

r = await fetch(`${BASE}/api/uploads`, {
  method: "POST",
  headers: { Origin: BASE },
  body: form(png, "a.png"),
});
check("upload requires login", r.status === 401, String(r.status));
r = await fetch(`${BASE}/api/uploads`, {
  method: "POST",
  headers: { Origin: "http://evil.example", Cookie: a.cookie },
  body: form(png, "a.png"),
});
check("cross-origin upload is rejected", r.status === 403, String(r.status));
r = await fetch(`${BASE}/api/uploads`, {
  method: "POST",
  headers: { Origin: BASE, Cookie: a.cookie },
  body: form(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    ),
    "evil.png",
  ),
});
check("SVG disguised as .png is rejected", r.status === 415, String(r.status));

r = await fetch(`${BASE}/api/uploads`, {
  method: "POST",
  headers: { Origin: BASE, Cookie: a.cookie },
  body: form(png, "me.png"),
});
const up = await r.json().catch(() => ({}));
check(
  "real PNG avatar upload",
  r.status === 200 && typeof up.url === "string",
  `${r.status} ${JSON.stringify(up)}`,
);

if (up.url) {
  r = await fetch(`${BASE}${up.url}`);
  check(
    "avatar is publicly readable",
    r.status === 200 && r.headers.get("content-type") === "image/png",
    `${r.status} ${r.headers.get("content-type")}`,
  );
  check(
    "media response is sandboxed",
    (r.headers.get("content-security-policy") || "").includes("sandbox"),
  );
  r = await fetch(`${BASE}${up.url}`, { headers: { Range: "bytes=0-3" } });
  const body = Buffer.from(await r.arrayBuffer());
  check(
    "range request returns 206 with 4 bytes",
    r.status === 206 && body.length === 4,
    `${r.status} ${r.headers.get("content-range")}`,
  );
}

for (const bad of ["..%2F..%2Fetc%2Fpasswd", "notarealid00000.png", "%2e%2e"]) {
  r = await fetch(`${BASE}/api/media/${bad}`);
  check(
    `traversal / unknown media id 404: ${bad}`,
    r.status === 404,
    String(r.status),
  );
}

const phoneCredentials = {
  phoneNumber: "139" + String(Date.now()).slice(-8),
  password: "test-phone-library",
};
for (const action of ["sign-up", "sign-in"]) {
  const result = await fetch(`${BASE}/api/auth/${action}/phone`, {
    method: "POST",
    headers: H,
    body: JSON.stringify(phoneCredentials),
  });
  check(
    `phone password ${action} issues a session`,
    result.ok && cookieOf(result).includes("session_token"),
    String(result.status),
  );
}
let b = await signUp("bob");
if (b.res.status === 429) {
  const seconds = Number(b.res.headers.get("X-Retry-After"));
  if (seconds >= 0 && seconds <= 60) {
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    b = await signUp("bob");
  }
}
check("second user signs up", b.res.status === 200, String(b.res.status));

console.log(
  failures ? `\n${failures} check(s) FAILED` : "\nAll smoke checks passed",
);
process.exit(failures ? 1 : 0);
