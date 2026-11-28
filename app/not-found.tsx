import Link from "next/link";
export default function NotFound() {
  return (
    <div className="narrow">
      <p className="eyebrow">404 ／ MISSING VOLUME</p>
      <h1>未找到藏品</h1>
      <p>这本书或笔记不存在，或未向你开放。</p>
      <Link className="under" href="/">
        返回公共馆藏 →
      </Link>
    </div>
  );
}
