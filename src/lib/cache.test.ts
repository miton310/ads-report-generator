import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { cacheTtlFor, getCacheFilePath } from './cache';

describe('getCacheFilePath', () => {
  it('顧客 ID のハイフン有無で同じファイルになる', () => {
    assert.equal(getCacheFilePath('daily', '123-456-7890', 2026, 11), getCacheFilePath('daily', '1234567890', 2026, 11));
    assert.equal(path.basename(getCacheFilePath('daily', '123-456-7890', 2026, 11)), 'daily_1234567890_2026_11.json');
  });

  it('パスを組み立てられない値は拒否する（パストラバーサル対策）', () => {
    assert.throws(() => getCacheFilePath('../x', '123', 2026, 1), /不正なキャッシュキー/);
    assert.throws(() => getCacheFilePath('daily', 'abc', 2026, 1), /不正なキャッシュキー/);
    assert.throws(() => getCacheFilePath('daily', '123', 2026.5, 1), /不正なキャッシュキー/);
  });
});

describe('cacheTtlFor（末日から35日で「確定」扱い）', () => {
  afterEach(() => mock.timers.reset());

  const at = (iso: string) => {
    mock.timers.reset();
    mock.timers.enable({ apis: ['Date'], now: new Date(iso) });
  };

  it('末日から35日以内は短い期限、過ぎたら長い期限', () => {
    // 2026年10月の末日は 10/31 → 35日後は 12/5
    at('2026-12-04T12:00:00');
    const recent = cacheTtlFor(2026, 10);
    at('2026-12-05T00:00:00');
    const settled = cacheTtlFor(2026, 10);
    assert.ok(settled > recent, `${settled} > ${recent}`);
  });

  it('前月は短い期限、半年前は長い期限', () => {
    at('2026-12-04T12:00:00');
    assert.ok(cacheTtlFor(2026, 6) > cacheTtlFor(2026, 11));
  });
});
