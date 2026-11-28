"use client";
import Link from "next/link";
import { Cover } from "@/components/book/Cover";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Mail, Smartphone } from "lucide-react";
import { authClient } from "@/lib/auth/client";

export default function AuthForm({
  register = false,
  next,
}: {
  register?: boolean;
  next?: string;
}) {
  const [method, setMethod] = useState<"phone" | "email">("phone"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [shown, setShown] = useState(false);
  const dest =
    next && /^\/library(?:\/|\?|#|$)/.test(next) && !next.includes("\\")
      ? next
      : "/library";
  const switchHref =
    (register ? "/login" : "/register") +
    (dest === "/library" ? "" : `?next=${encodeURIComponent(dest)}`);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const f = new FormData(event.currentTarget);
    const value = (k: string) => String(f.get(k) ?? "");
    try {
      let status: number;
      if (method === "phone") {
        const r = await fetch(
          `/api/auth/${register ? "sign-up" : "sign-in"}/phone`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              phoneNumber: value("phone"),
              password: value("password"),
            }),
          },
        );
        status = r.status;
      } else {
        const body = {
          email: value("email").trim(),
          password: value("password"),
        };
        const r = register
          ? await authClient.signUp.email({
              ...body,
              name: value("name").trim(),
              username: value("username"),
            })
          : await authClient.signIn.email(body);
        status = r.error?.status ?? 200;
      }
      if (status >= 200 && status < 300) {
        location.assign(dest);
        return;
      }
      setError(
        status === 429
          ? "尝试过于频繁，请稍后再试。"
          : register
            ? method === "phone"
              ? "注册失败。请检查号码是否已注册，以及密码长度。"
              : "注册失败，请检查邮箱、用户名和密码。"
            : `登录失败，请检查${method === "phone" ? "手机号" : "邮箱"}和密码。`,
      );
    } catch {
      setError("暂时无法连接，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reader-pass shell">
      <div className="pass-art" aria-hidden="true">
        <span className="pass-disc" />
        <div className="pass-book back-book">
          <Cover
            book={{
              title: "摘抄",
              color: "#46847a",
              coverStyle: "minimal",
              coverUrl: null,
            }}
          />
        </div>
        <div className="pass-book front-book">
          <Cover
            book={{
              title: "随手记",
              color: "#7459bd",
              coverStyle: "geometric",
              coverUrl: null,
            }}
          />
        </div>
        <span className="pass-pencil" />
      </div>
      <section className="pass-fields">
        <h1>{register ? "注册书房" : "登录书房"}</h1>
        <div className="signin-tabs" aria-label="登录方式">
          {(["phone", "email"] as const).map((m) => (
            <button
              type="button"
              key={m}
              aria-pressed={method === m}
              disabled={busy}
              onClick={() => {
                if (method !== m) {
                  setMethod(m);
                  setError("");
                  setShown(false);
                }
              }}
            >
              {m === "phone" ? <Smartphone size={16} /> : <Mail size={16} />}{" "}
              {m === "phone" ? "手机号" : "邮箱"}
            </button>
          ))}
        </div>
        <form
          className="form admit-fields"
          key={method}
          method="post"
          onSubmit={submit}
        >
          {method === "phone" ? (
            <label>
              手机号
              <div className="admit-phone">
                <span>+86</span>
                <input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  pattern="1[3-9][0-9]{9}"
                  maxLength={11}
                  required
                  placeholder="11 位中国大陆手机号"
                />
              </div>
            </label>
          ) : (
            <>
              {register && (
                <div className="pair">
                  <label>
                    昵称
                    <input
                      name="name"
                      autoComplete="nickname"
                      maxLength={40}
                      required
                    />
                  </label>
                  <label>
                    用户名
                    <input
                      name="username"
                      autoComplete="username"
                      pattern="[a-z0-9_]{3,30}"
                      title="3–30 位小写字母、数字或下划线"
                      placeholder="reader_name"
                      required
                    />
                  </label>
                </div>
              )}
              <label>
                邮箱
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </label>
            </>
          )}
          <div>
            <label htmlFor="reader-password">密码</label>
            <div className="password-wrap">
              <input
                id="reader-password"
                name="password"
                type={shown ? "text" : "password"}
                required
                minLength={register ? 10 : 1}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={register ? "至少 10 个字符" : "输入密码"}
              />
              <button
                type="button"
                aria-label={shown ? "隐藏密码" : "显示密码"}
                onClick={() => setShown(!shown)}
              >
                {shown ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="ink-button" disabled={busy}>
            {busy ? "正在入馆…" : register ? "创建我的图书馆" : "登录书房"}
            <span>
              <ArrowRight size={18} />
            </span>
          </button>
        </form>
        <p className="admit-switch">
          <Link href={switchHref}>{register ? "返回登录" : "登记入馆"} ↗</Link>
        </p>
      </section>
    </div>
  );
}
