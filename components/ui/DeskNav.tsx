"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { LibraryBig, NotebookPen, ArrowRight } from "lucide-react";
import { SignOut } from "@/components/auth/SignOut";

// Shared-layout tab highlight, adapted to route links from Aceternity's Tabs interaction.
export function DeskNav({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const items = [
    {
      href: "/#catalogue",
      label: "公共馆藏",
      Icon: LibraryBig,
      active: path === "/" || path.startsWith("/u/"),
    },
    {
      href: "/library",
      label: "我的书房",
      Icon: NotebookPen,
      active: path === "/library" || path.startsWith("/library/"),
    },
  ];
  return (
    <MotionConfig reducedMotion="user">
      <nav className="desk-nav" aria-label="主导航">
        <div className="nav-track">
          {items.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "location" : undefined}
            >
              {active && (
                <motion.span
                  layoutId="nav-current"
                  className="nav-current"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                />
              )}
              <span className="nav-label">
                <Icon size={15} aria-hidden="true" />
                {label}
              </span>
            </Link>
          ))}
        </div>
        {signedIn ? (
          <SignOut />
        ) : (
          <Link href="/login" className="ribbon-login">
            <span className="ribbon-arrow" aria-hidden="true">
              <ArrowRight size={16} />
            </span>
            <span className="ribbon-label">登录</span>
          </Link>
        )}
      </nav>
    </MotionConfig>
  );
}
