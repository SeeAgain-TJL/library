"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="narrow">
      <p className="eyebrow">READING INTERRUPTED</p>
      <h1>暂时无法调阅</h1>
      <p>请稍后重试；你的馆藏不会因这次错误被删除。</p>
      <button className="btn" onClick={reset}>
        重新调阅
      </button>
    </div>
  );
}
