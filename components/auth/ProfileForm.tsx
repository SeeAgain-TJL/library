"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Camera, Check } from "lucide-react";
import { uploadFile } from "@/components/ui/Upload";
import { updateProfileAction } from "@/app/library/_actions/profile";

export default function ProfileForm({
  name,
  bio,
  image,
  username,
}: {
  name: string;
  bio: string;
  image: string | null;
  username: string;
}) {
  const router = useRouter();
  const [nickname, setName] = useState(name),
    [about, setAbout] = useState(bio),
    [avatar, setAvatar] = useState(image);
  const [busy, setBusy] = useState<"upload" | "save" | null>(null),
    [message, say] = useState("");
  const changed = nickname.trim() !== name || about.trim() !== bio;
  return (
    <section className="profile-window">
      <div className="profile-view">
        <Link className="profile-back" href="/library">
          <ArrowLeft size={17} />
          我的书房
        </Link>
        <div className="profile-id">
          <label className="profile-face" title="更换公开头像">
            {avatar?.startsWith("/api/media/") ? (
              <Image alt="" unoptimized src={avatar} width={100} height={100} />
            ) : (
              <span>{Array.from(nickname.trim())[0] || "我"}</span>
            )}
            <i>
              <Camera size={17} />
            </i>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              aria-label="上传公开头像"
              disabled={!!busy}
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (!file) return;
                setBusy("upload");
                say("");
                try {
                  const result = await uploadFile(file, "avatar");
                  setAvatar(result.url);
                  say("公开头像已更新");
                  router.refresh();
                } catch (error) {
                  say(
                    error instanceof Error ? error.message : "上传失败，请重试",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            />
          </label>
          <strong>{nickname.trim() || name}</strong>
          {about.trim() && <p>{about}</p>}
          <Link href={`/u/${username}`}>
            查看公开主页 <ArrowUpRight size={15} />
          </Link>
        </div>
        <a
          className="photo-source"
          href="/art/lake-at-dawn-credits.txt"
          target="_blank"
          rel="noopener"
        >
          摄影署名
        </a>
      </div>
      <form
        className="folio-form profile-fields"
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (e.ctrlKey || e.metaKey) &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!changed || busy) return;
          setBusy("save");
          say("");
          try {
            const result = await updateProfileAction({
              name: nickname,
              bio: about,
            });
            if (result.ok) {
              setName(nickname.trim());
              setAbout(about.trim());
              say("个人资料已保存");
            } else say(result.error);
          } catch {
            say("保存失败，请重试");
          } finally {
            setBusy(null);
          }
        }}
      >
        <h1>个人资料</h1>
        <label>
          昵称
          <input
            name="name"
            value={nickname}
            disabled={!!busy}
            maxLength={40}
            required
            onChange={(event) => {
              setName(event.target.value);
              say("");
            }}
          />
        </label>
        <label>
          个人简介
          <textarea
            rows={4}
            placeholder="写几句介绍自己，或聊聊最近在读的书"
            maxLength={300}
            name="bio"
            value={about}
            disabled={!!busy}
            onChange={(event) => {
              setAbout(event.target.value);
              say("");
            }}
          />
          <small className="bio-length">{about.length} / 300</small>
        </label>
        <div className="form-end">
          <span role="status">
            {busy === "upload" ? "头像上传中…" : message}
          </span>
          <button
            className="folio-btn"
            title="Ctrl / ⌘ + Enter 保存"
            disabled={!changed || !nickname.trim() || !!busy}
          >
            <Check size={17} />
            {busy === "save" ? "保存中…" : "保存资料"}
          </button>
        </div>
      </form>
    </section>
  );
}
