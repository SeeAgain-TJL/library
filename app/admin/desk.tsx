"use client";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LockKeyhole,
  Search,
  ShieldCheck,
  Trash2,
  UsersRound,
  X,
  RefreshCw,
  Globe2,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import type { Catalogue, DeskFilter, DeskRow } from "@/lib/dal/admin";
import { findEntries, deleteEntry } from "./actions";

function PasswordPanel({ close }: { close: () => void }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      currentPassword = String(f.get("current")),
      newPassword = String(f.get("next"));
    if (newPassword !== f.get("confirm"))
      return setError("两次输入的新密码不一致。");
    if (newPassword.normalize("NFKC") === currentPassword.normalize("NFKC"))
      return setError("请设置不同于原密码的新密码。");
    setBusy(true);
    setError("");
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) setError("未能修改，请检查当前密码或重新登录。");
      else location.replace("/admin");
    } catch {
      setError("连接失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="op-pass" onSubmit={submit} method="post">
      <div className="op-emblem">
        <KeyRound size={23} />
      </div>
      <h2 id="op-title">修改管理员密码</h2>
      <p>保存后将退出其他设备上的登录。</p>
      {(
        [
          ["current", "当前密码"],
          ["next", "新密码"],
          ["confirm", "确认新密码"],
        ] as const
      ).map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            type="password"
            autoComplete={
              key === "current" ? "current-password" : "new-password"
            }
            name={key}
            required
            minLength={key === "current" ? 1 : 12}
            maxLength={128}
            placeholder={key === "next" ? "至少 12 个字符" : undefined}
          />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      <div className="op-actions">
        {
          <button type="button" onClick={close}>
            取消
          </button>
        }
        <button className="op-main" disabled={busy}>
          {busy ? "保存中…" : "保存密码"}
          <ArrowRight size={16} />
        </button>
      </div>
    </form>
  );
}

function Overlay({
  children,
  close,
  locked,
}: {
  children: ReactNode;
  close: () => void;
  locked: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="op-modal"
      ref={dialog}
      aria-labelledby="op-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <button
        type="button"
        aria-label="关闭"
        className="op-icon op-close"
        disabled={locked}
        onClick={close}
      >
        <X size={18} />
      </button>
      {children}
    </dialog>
  );
}
const date = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Shanghai",
});
function Identity({ row }: { row: DeskRow }) {
  return (
    <div className="op-identity">
      {row.kind === "user" ? (
        <span
          className="op-seal"
          data-tone={row.id.charCodeAt(0) % 5}
          aria-hidden="true"
        >
          {row.self ? (
            <ShieldCheck size={22} />
          ) : (
            Array.from(row.title)[0] || "读"
          )}
        </span>
      ) : (
        <span
          className="op-spine"
          aria-hidden="true"
          style={
            row.cover ? { backgroundImage: `url(${row.cover})` } : undefined
          }
        >
          {!row.cover && <BookOpen size={17} />}
        </span>
      )}
      <span>
        <strong>{row.title}</strong>
        <small>
          {row.kind === "user" ? (
            row.self ? (
              "@admin"
            ) : (
              row.contact || `@${row.handle}`
            )
          ) : (
            <>
              {row.owner} · @{row.handle}
            </>
          )}
        </small>
      </span>
    </div>
  );
}

export function AdminDesk({ initial }: { initial: Catalogue }) {
  const [data, setData] = useState(initial),
    [query, setQuery] = useState(""),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<DeskRow | "password" | null>(null),
    [confirmation, setConfirmation] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const { counts, rows, pages, owner, filter } = data,
    users = filter.section === "users";
  const search = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  async function load(changes: Partial<DeskFilter>, message = "") {
    const id = ++request.current;
    const next = { ...filter, page: 1, ...changes };
    setLoading(true);
    setNotice("");
    setQuery(next.q);
    try {
      const result = await findEntries(next);
      if (id !== request.current) return;
      if (!result) {
        location.replace("/login?next=/admin");
        return;
      }
      setData(result);
      setNotice(message);
    } catch {
      if (id === request.current)
        setNotice(
          message ? `${message} 请刷新列表。` : "加载失败，请刷新重试。",
        );
    } finally {
      if (id === request.current) setLoading(false);
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !modal &&
        !e.ctrlKey &&
        !e.metaKey &&
        document.activeElement !== search.current
      ) {
        e.preventDefault();
        e.stopPropagation();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [modal]);
  function section(section: DeskFilter["section"], owner?: string) {
    void load({ section, owner, visibility: "all", q: "" });
  }
  function close() {
    setModal(null);
    setConfirmation("");
    setError("");
  }
  async function remove(e: FormEvent) {
    e.preventDefault();
    if (busy || !modal || modal === "password" || confirmation !== "删除")
      return;
    setBusy(true);
    setError("");
    try {
      const result = await deleteEntry({
        kind: modal.kind,
        id: modal.id,
        version: modal.version,
        confirm: confirmation,
      });
      if (result.error !== null) {
        setError(result.error);
        return;
      }
      close();
      await load(
        { page: filter.page },
        result.failed
          ? "记录已删除，部分文件清理失败。"
          : `已删除${modal.kind === "user" ? "用户" : "书籍"}「${modal.title}」`,
      );
    } catch {
      setError("未能确认操作结果，请刷新后检查。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="curator">
      <div className="op-horizon">
        <div className="op-wrap op-banner">
          <div>
            <button
              className="op-account"
              onClick={() => setModal("password")}
              aria-label="修改管理员密码"
              title="修改管理员密码"
            >
              <ShieldCheck size={16} /> admin <KeyRound size={14} />
            </button>
            <h1>管理后台</h1>
          </div>
          <dl>
            {(["users", "books", "notes"] as const).map((k, i) => (
              <div key={k}>
                <dt>{["用户", "书籍", "笔记"][i]}</dt>
                <dd>{counts[k].toLocaleString("zh-CN")}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="op-wrap op-sheet">
        <div className="op-tools">
          <nav aria-label="管理分类">
            {(["users", "books"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={filter.section === k}
                onClick={() => section(k)}
              >
                {k === "users" ? (
                  <>
                    <UsersRound />
                    用户管理
                  </>
                ) : (
                  <>
                    <BookOpen />
                    书籍管理
                  </>
                )}
              </button>
            ))}
          </nav>
          <div className="op-controls">
            {!users && (
              <select
                value={filter.visibility}
                aria-label="可见范围"
                onChange={(e) =>
                  void load({
                    visibility: e.target.value as DeskFilter["visibility"],
                    q: query,
                  })
                }
              >
                <option value="all">全部</option>
                <option value="public">公开</option>
                <option value="private">私有</option>
              </select>
            )}
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                void load({ q: query.trim() });
              }}
            >
              <button aria-label="提交搜索">
                <Search size={17} />
              </button>
              <input
                type="search"
                placeholder="搜索"
                aria-label={users ? "搜索用户" : "搜索书籍"}
                maxLength={100}
                value={query}
                ref={search}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value && filter.q) void load({ q: "" });
                }}
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => {
                    void load({ q: "" });
                    search.current?.focus();
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </form>
            <button
              className="op-icon op-refresh"
              aria-label="刷新列表"
              onClick={() => void load({ page: filter.page, q: query })}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
        {filter.owner && (
          <div className="op-scope">
            <button onClick={() => section("users")}>
              <ChevronLeft size={15} />
              用户管理
            </button>
            <span>{owner?.name ?? "用户已移除"}的书籍</span>
            <button onClick={() => section("books")}>
              全部书籍
              <X size={14} />
            </button>
          </div>
        )}
        {notice && (
          <p className="op-notice" role="status">
            {notice}
          </p>
        )}
        <div aria-busy={loading} className="op-index">
          <div className="op-row op-header" aria-hidden="true">
            <span>{users ? "用户" : "书名与作者"}</span>
            <span>{users ? "藏书" : "可见范围"}</span>
            <span>笔记</span>
            <span>{users ? "注册日期" : "更新日期"}</span>
            <span>操作</span>
          </div>
          {rows.map((row) => (
            <article className="op-row" key={row.kind + row.id}>
              <Identity row={row} />
              {row.kind === "user" ? (
                <button
                  className="op-books"
                  onClick={() => section("books", row.id)}
                  aria-label={`查看${row.title}的书籍`}
                >
                  {row.volumes} 本<ChevronRight size={14} />
                </button>
              ) : (
                <span className="op-state" data-open={row.visible}>
                  {row.visible ? (
                    <>
                      <Globe2 />
                      公开
                    </>
                  ) : (
                    <>
                      <LockKeyhole />
                      私有
                    </>
                  )}
                </span>
              )}
              <span className="op-notes">
                {row.notes} <span>篇</span>
              </span>
              <time
                className="op-date"
                dateTime={new Date(row.date).toISOString()}
              >
                {date.format(row.date)}
              </time>
              {row.kind === "user" && row.self ? (
                <span className="op-self">管理员</span>
              ) : (
                <button
                  className="op-remove"
                  disabled={loading}
                  aria-label={`删除${row.kind === "user" ? "用户" : "书籍"}${row.title}`}
                  onClick={() => setModal(row)}
                >
                  <Trash2 size={16} />
                  <span>删除</span>
                </button>
              )}
            </article>
          ))}
          {!rows.length && (
            <div className="op-empty">
              <BookOpen size={32} />
              <p>
                {filter.q
                  ? "没有找到匹配的记录"
                  : users
                    ? "暂无用户"
                    : "暂无书籍"}
              </p>
              {(filter.q || filter.visibility !== "all") && (
                <button onClick={() => void load({ q: "", visibility: "all" })}>
                  清除筛选
                </button>
              )}
            </div>
          )}
        </div>
        <div className="op-paging">
          <span>
            共 {counts.total} {users ? "位用户" : "本书"}
          </span>
          <button
            className="op-icon"
            aria-label="上一页"
            disabled={loading || filter.page === 1}
            onClick={() => void load({ page: filter.page - 1 })}
          >
            <ChevronLeft />
          </button>
          {filter.page} / {pages}
          <button
            className="op-icon"
            aria-label="下一页"
            disabled={loading || filter.page === pages}
            onClick={() => void load({ page: filter.page + 1 })}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {modal && (
        <Overlay close={close} locked={busy}>
          {modal === "password" ? (
            <PasswordPanel close={close} />
          ) : (
            <form className="op-confirm" onSubmit={remove}>
              <div className="op-emblem">
                <Trash2 size={21} />
              </div>
              <h2 id="op-title">
                删除{modal.kind === "user" ? "用户" : "书籍"}？
              </h2>
              <Identity row={modal} />
              <p>
                {modal.kind === "user"
                  ? `该账号将立即退出所有设备，同时删除 ${modal.volumes} 本书、${modal.notes} 篇笔记、${modal.clips} 条摘抄及相关附件。`
                  : `将一并删除书中的 ${modal.chapters} 个章节、${modal.notes} 篇笔记及相关附件，保留作者账号。`}
                此操作无法撤销。
              </p>
              <label>
                输入「删除」以确认
                <input
                  value={confirmation}
                  autoComplete="off"
                  maxLength={4}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <div className="op-actions">
                <button type="button" disabled={busy} onClick={close}>
                  取消
                </button>
                <button
                  className="op-main"
                  disabled={busy || confirmation !== "删除"}
                >
                  {busy ? "删除中…" : "永久删除"}
                </button>
              </div>
            </form>
          )}
        </Overlay>
      )}
    </div>
  );
}
