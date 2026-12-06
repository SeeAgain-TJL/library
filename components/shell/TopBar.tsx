"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { ArrowUpRight, PenLine, Search } from "lucide-react";
import { openCapture, openSearch } from "@/lib/client/bus";
import { SignOut } from "@/components/auth/SignOut";
import { MascotMark } from "@/components/ui/Mascot";

export type Viewer = {
  name: string;
  username: string;
  image: string | null;
} | null;

const sections = [
  { href: "/", label: "首页", match: (path: string) => path === "/" },
  {
    href: "/library",
    label: "我的书房",
    match: (path: string) =>
      path.startsWith("/library") && !path.startsWith("/library/clippings"),
  },
  {
    href: "/library/clippings",
    label: "摘抄本",
    match: (path: string) => path.startsWith("/library/clippings"),
  },
];

export function TopBar({ viewer }: { viewer: Viewer }) {
  const path = usePathname();
  const roomSearch = path === "/library" || path === "/library/clippings";
  return (
    <header className="topbar" data-room-search={roomSearch || undefined}>
      <div className="topbar-inner">
        <Link href="/" className="brand" aria-label="知识图书馆首页">
          <MascotMark />
          <span>知识图书馆</span>
        </Link>
        <nav className="topnav" aria-label="主导航">
          {sections.map(({ href, label, match }) => {
            const active = match(path);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="topnav-pill"
                    className="topnav-pill"
                    transition={{ type: "spring", stiffness: 520, damping: 36 }}
                  />
                )}
                <span className="topnav-label">{label}</span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="search-trigger"
          aria-label="搜索笔记、书和句子"
          onClick={() => openSearch()}
        >
          <Search size={17} aria-hidden="true" />
          <span className="search-trigger-text">
            {roomSearch ||
            path === "/" ||
            path === "/login" ||
            path === "/register"
              ? "搜索书籍、笔记和句子"
              : "搜索"}
          </span>
          <kbd>/</kbd>
        </button>
        <button
          type="button"
          className="sticker sun capture-trigger"
          data-spark
          onClick={() => openCapture()}
        >
          <PenLine size={17} aria-hidden="true" />
          <span>记一笔</span>
        </button>
        {viewer ? (
          <div className="me">
            <Link
              href="/library/settings"
              className="avatar-chip"
              aria-label="编辑个人资料"
            >
              {viewer.image?.startsWith("/api/media/") ? (
                <Image
                  src={viewer.image}
                  width={36}
                  height={36}
                  alt=""
                  unoptimized
                />
              ) : (
                <span aria-hidden="true">{viewer.name.slice(0, 1)}</span>
              )}
            </Link>
            <SignOut />
          </div>
        ) : (
          <Link href="/login" className="sticker sky login-link">
            登录 <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  );
}
