"use client";
import { useState } from "react";
import Upload from "@/components/ui/Upload";
import { updateProfileAction } from "@/app/library/_actions/profile";
export default function ProfileForm({
  name,
  bio,
}: {
  name: string;
  bio: string;
}) {
  const [msg, set] = useState("");
  return (
    <div className="narrow">
      <Upload kind="avatar" onDone={() => set("公开头像已更新")} />
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            const r = await updateProfileAction(Object.fromEntries(f));
            set(r.ok ? "个人资料已保存" : r.error);
          } catch {
            set("保存失败");
          }
        }}
      >
        <label>
          昵称
          <input name="name" defaultValue={name} maxLength={40} required />
        </label>
        <label>
          个人简介
          <textarea name="bio" defaultValue={bio} maxLength={300} />
        </label>
        <button className="btn">保存资料</button>
      </form>
      <p role="status">{msg}</p>
    </div>
  );
}
