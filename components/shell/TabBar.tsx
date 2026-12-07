"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Home, LibraryBig, Plus, Quote, Search } from "lucide-react";
import { openCapture, openSearch } from "@/lib/client/bus";

/** Thumb-reach navigation for phones. The centre button opens the capture sheet. */
export function TabBar() {
  const path = usePathname();
  if (path === "/admin") return null;
  if (/^\/library\/books\/[^/]+\/notes\//.test(path)) return null;
  const tabs = [
    { href: "/", label: "首页", Icon: Home, active: path === "/" },
    {
      href: "/library",
      label: "书房",
      Icon: LibraryBig,
      active:
        path.startsWith("/library") && !path.startsWith("/library/clippings"),
    },
  ];
  const right = [
    {
      href: "/library/clippings",
      label: "摘抄",
      Icon: Quote,
      active: path.startsWith("/library/clippings"),
    },
  ];
  const tab = ({ href, label, Icon, active }: (typeof tabs)[number]) => (
    <Link key={href} href={href} aria-current={active ? "page" : undefined}>
      {active && <motion.span layoutId="tabbar-blob" className="tabbar-blob" />}
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
  return (
    <nav className="tabbar" aria-label="快捷导航">
      {tabs.map(tab)}
      <button
        type="button"
        className="tabbar-fab"
        data-spark
        aria-label="记一笔"
        onClick={() => openCapture()}
      >
        <Plus size={26} strokeWidth={3} aria-hidden="true" />
      </button>
      {right.map(tab)}
      <button type="button" onClick={() => openSearch()}>
        <Search size={20} aria-hidden="true" />
        <span>搜索</span>
      </button>
    </nav>
  );
}
