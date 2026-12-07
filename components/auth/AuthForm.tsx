"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import "./auth-pass.css";

export default function AuthForm({
  register = false,
  next,
}: {
  register?: boolean;
  next?: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [shown, setShown] = useState(false);
  const confirm = useRef<HTMLInputElement>(null);
  const dest =
    next &&
    (/^\/library(?:\/|\?|#|$)/.test(next) ||
      /^\/\?capture=[a-zA-Z0-9]{16}$/.test(next)) &&
    !next.includes("\\")
      ? next
      : "/library";
  const query = dest === "/library" ? "" : `?next=${encodeURIComponent(dest)}`;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const account = String(form.get("account") ?? "").trim(),
      password = String(form.get("password") ?? "");
    const isAdmin = !register && account.toLowerCase() === "admin";
    const isEmail = account.includes("@");
    const canonicalPhone = account
      .replace(/[\s-]/g, "")
      .replace(/^(?:\+86|0086)/, "");
    if (
      !isAdmin &&
      !(isEmail
        ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)
        : /^1[3-9]\d{9}$/.test(canonicalPhone))
    ) {
      setError("请输入有效邮箱或 11 位中国大陆手机号。");
      e.currentTarget
        .querySelector<HTMLInputElement>("[name=account]")
        ?.focus();
      return;
    }
    if (register && password !== form.get("confirmation")) {
      setError("两次密码不一致，请重新确认。");
      confirm.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      let status: number;
      if (isAdmin) {
        const response = await authClient.signIn.username({
          username: "admin",
          password,
          rememberMe: false,
        });
        status = response.error?.status ?? 200;
      } else if (isEmail) {
        const body = { email: account, password };
        const response = register
          ? await authClient.signUp.email({ ...body, name: "新读者" })
          : await authClient.signIn.email(body);
        status = response.error?.status ?? 200;
      } else {
        const response = await fetch(
          `/api/auth/${register ? "sign-up" : "sign-in"}/phone`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phoneNumber: canonicalPhone, password }),
          },
        );
        status = response.status;
      }
      if (status >= 200 && status < 300) {
        location.assign(isAdmin ? "/admin" : dest);
        return;
      }
      setError(
        status === 429
          ? "尝试过于频繁，请稍后再试。"
          : register
            ? "未能注册，请检查账号是否已使用，以及密码长度。"
            : "登录失败，请检查账号和密码。",
      );
    } catch {
      setError("暂时无法连接，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grove-pass">
      <div
        className="grove-pass-art"
        role="img"
        aria-label="富士山与河口湖日出"
      />
      <section className="grove-pass-panel">
        <header className="grove-pass-heading">
          <h1>{register ? "注册书房" : "登录书房"}</h1>
        </header>
        <nav className="grove-tabs" aria-label="读者账号">
          <Link
            href={"/login" + query}
            scroll={false}
            aria-current={!register ? "page" : undefined}
            aria-label="返回登录"
          >
            登录
          </Link>
          <Link
            href={"/register" + query}
            scroll={false}
            aria-current={register ? "page" : undefined}
            aria-label="注册书房"
          >
            注册
          </Link>
        </nav>
        <form
          key={register ? "register" : "login"}
          onSubmit={submit}
          method="post"
          className="grove-form"
          onChange={() => {
            if (error) setError("");
          }}
        >
          <label className="grove-field" htmlFor="reader-account">
            {register ? "邮箱或手机号" : "邮箱或手机号 / 账号"}
            <input
              id="reader-account"
              name="account"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              placeholder={
                register ? "邮箱 / 中国大陆手机号" : "邮箱 / 手机号 / 账号"
              }
            />
          </label>
          <div className="grove-field">
            <label htmlFor="reader-password">密码</label>
            <div className="grove-secret">
              <input
                id="reader-password"
                name="password"
                type={shown ? "text" : "password"}
                minLength={register ? 10 : 1}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
                required
                placeholder={register ? "至少 10 个字符" : "输入你的密码"}
              />
              <button
                type="button"
                aria-label={shown ? "隐藏密码" : "显示密码"}
                onClick={() => setShown(!shown)}
              >
                {shown ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          {register && (
            <label className="grove-field" htmlFor="reader-confirmation">
              确认密码
              <input
                ref={confirm}
                id="reader-confirmation"
                name="confirmation"
                type={shown ? "text" : "password"}
                autoComplete="new-password"
                maxLength={128}
                required
                placeholder="再次输入密码"
              />
            </label>
          )}
          <div className="grove-submit">
            <p role="alert">{error}</p>
            <button type="submit" disabled={busy}>
              {busy ? "正在提交…" : register ? "创建我的图书馆" : "登录书房"}
              <ArrowRight size={18} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
