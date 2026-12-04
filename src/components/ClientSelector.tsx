'use client';

import { useEffect, useState } from 'react';

interface ClientOption {
  customerId: string;
  name: string;
}

// 画面をまたいで選択中のクライアントを覚えておく
const STORAGE_KEY = 'ads-report:selected-customer';

/**
 * クライアント選択プルダウン（/api/clients の一覧から選ぶ）
 */
export default function ClientSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (customerId: string) => void;
}) {
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => res.json())
      .then((json) => {
        if (!json.success) throw new Error(json.error || 'クライアント一覧の取得に失敗しました');
        const list: ClientOption[] = json.data;
        setClients(list);
        setLoaded(true);
        if (list.length === 0) return;

        // 指定済み（URL など）→ 前回選んだクライアント → 先頭
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(STORAGE_KEY);
        } catch {}
        const initial =
          list.find((c) => c.customerId === value)?.customerId ??
          list.find((c) => c.customerId === saved)?.customerId ??
          list[0].customerId;
        onChange(initial);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'クライアント一覧の取得に失敗しました'));
    // 初回のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (customerId: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, customerId);
    } catch {}
    onChange(customerId);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">クライアント</label>
      <select
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        disabled={clients.length === 0}
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 disabled:bg-gray-100"
      >
        {clients.length === 0 && (
          <option value="">{error ? '読み込みエラー' : loaded ? '未登録' : '読み込み中...'}</option>
        )}
        {clients.map((c) => (
          <option key={c.customerId} value={c.customerId}>
            {c.name === c.customerId ? c.customerId : `${c.name}（${c.customerId}）`}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      {loaded && clients.length === 0 && (
        <p className="mt-1 text-xs text-gray-500">data/clients.json にクライアントを登録してください</p>
      )}
    </div>
  );
}
