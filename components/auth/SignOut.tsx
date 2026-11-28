"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
export function SignOut() {
  const router = useRouter();
  const [err, setErr] = useState(false);
  return (
    <button
      className="textbtn"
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
      {err ? "退出失败，重试" : "退出"}
    </button>
  );
}
