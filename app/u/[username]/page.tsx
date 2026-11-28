import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getPublicProfile, listPublicBooksByOwner } from "@/lib/dal";
import { Catalogue } from "@/components/book/Catalogue";
export default async function Author({ params }: PageProps<"/u/[username]">) {
  const { username } = await params,
    p = await getPublicProfile(username);
  if (!p) notFound();
  return (
    <div className="shell workspace">
      <Link className="back" href="/#catalogue">
        ← 公共馆藏
      </Link>
      <p className="eyebrow">AUTHOR’S COLLECTION ／ 作者馆藏</p>
      {p.image?.startsWith("/api/media/") && (
        <Image
          className="avatar"
          src={p.image}
          width={60}
          height={60}
          alt="作者头像"
          unoptimized
        />
      )}
      <h1>{p.name}的图书馆</h1>
      <p>
        @{p.username}　{p.bio}
      </p>
      <Catalogue books={await listPublicBooksByOwner(p.id)} />
    </div>
  );
}
