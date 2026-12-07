import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { operatorAccess } from "@/lib/auth/operator";
import { catalogue } from "@/lib/dal/admin";
import { AdminDesk } from "./desk";
import "./admin.css";
export const metadata = {
  title: "管理后台",
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  await requireUser("/admin");
  const admin = await operatorAccess();
  if (!admin) notFound();
  const initial = await catalogue({
    section: "users",
    q: "",
    page: 1,
    visibility: "all",
  });
  if (!initial) notFound();
  return <AdminDesk initial={initial} />;
}
