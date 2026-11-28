import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import ProfileForm from "@/components/auth/ProfileForm";
export default async function Settings() {
  const u = await requireUser();
  return (
    <>
      <Link className="back" href="/library">
        ← 返回书房
      </Link>
      <h1>个人资料</h1>
      <ProfileForm name={u.name} bio={u.bio} />
    </>
  );
}
