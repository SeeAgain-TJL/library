import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "lxgw-wenkai-webfont/lxgwwenkai-regular.css";
import "./globals.css";
import "./journal.css";
import "./reading-room.css";
import { getCurrentUser } from "@/lib/auth/session";
import { DeskNav } from "@/components/ui/DeskNav";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "The Living Library · 知识图书馆",
    template: "%s · The Living Library",
  },
  description: "每个人，都有一座属于自己的知识图书馆。",
};
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <html lang="zh-CN">
      <body>
        <a className="skip" href="#main">
          跳至正文
        </a>
        <header className="mast">
          <div className="shell mast-inner">
            <Link href="/" className="brand" aria-label="知识图书馆首页">
              知识图书馆
            </Link>
            <DeskNav signedIn={Boolean(user)} />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="foot shell">
          <span>知识图书馆</span>
          <a href="#main">
            返回顶部 <ArrowUp size={14} />
          </a>
        </footer>
      </body>
    </html>
  );
}
