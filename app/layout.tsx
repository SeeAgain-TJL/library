import type { Metadata } from "next";
import "@fontsource/zcool-kuaile/400.css";
import { ArrowUp } from "lucide-react";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "lxgw-wenkai-webfont/lxgwwenkai-regular.css";
import "./globals.css";
import "./journal.css";
import "./reading-room.css";
import { isOperator } from "@/lib/auth/operator";
import { getCurrentUser } from "@/lib/auth/session";
import "./studio.css";
import { TopBar } from "@/components/shell/TopBar";
import { TabBar } from "@/components/shell/TabBar";
import { DeskTools } from "@/components/shell/DeskTools";
import { FxLayer } from "@/components/shell/FxLayer";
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
      <head>
        {[
          "/art/CREDITS.txt",
          "/art/landscapes/CREDITS.txt",
          "/art/fuji-blue-hour-credits.txt",
          "/art/lake-at-dawn-credits.txt",
        ].map((href) => (
          <link key={href} rel="license" href={href} type="text/plain" />
        ))}
      </head>
      <body>
        <a className="skip" href="#main">
          跳至正文
        </a>
        <TopBar
          viewer={
            user
              ? {
                  operator: isOperator(user.id),
                  name: user.name,
                  username: user.username,
                  image: user.image,
                }
              : null
          }
        />
        <main id="main">{children}</main>
        <TabBar />
        <DeskTools key={user?.id ?? "guest"} viewer={user?.id ?? null} />
        <FxLayer />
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
