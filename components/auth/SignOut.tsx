"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth/client";
export function SignOut() {
  const router = useRouter();
  const [err, setErr] = useState(false);
  return (
    <button
      type="button"
      className="signout"
      title={err ? "退出失败，点此重试" : "退出登录"}
      onClick={async () => {
        try {
          const r = await authClient.signOut();
          if (r.error) throw Error();
          router.replace("/");
          router.refresh();
        } catch {
          setErr(true);
        }
      }}
    >
      <LogOut size={16} aria-hidden="true" />
      <span>{err ? "重试退出" : "退出"}</span>
    </button>
  );
}
