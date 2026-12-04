'use client';

import { useEffect, useState } from 'react';

// ログインを使っているときだけ右下にログアウトを出す（印刷には出さない）。
// 画面はビルド時に静的に作られるため、表示するかは実行時に API で確かめる
export default function LogoutButton() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (window.location.pathname === '/login') return;
    fetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setShow(Boolean(json?.data?.authEnabled)))
      .catch(() => setShow(false));
  }, []);

  if (!show) return null;
  return (
    <form action="/api/auth/logout" method="post" className="fixed bottom-3 right-3 print:hidden">
      <button
        type="submit"
        className="text-xs text-gray-600 bg-white/90 border border-gray-300 rounded px-3 py-1 hover:bg-gray-100"
      >
        ログアウト
      </button>
    </form>
  );
}
