import fs from 'fs';
import path from 'path';

// キャッシュディレクトリのパス
const CACHE_DIR = path.join(process.cwd(), '.cache', 'reports');

// キャッシュの有効期限（ミリ秒）デフォルト：1時間
const CACHE_TTL = parseInt(process.env.CACHE_TTL || '3600000', 10);

// 数値が確定した月のキャッシュ有効期限（ミリ秒）デフォルト：7日
const SETTLED_CACHE_TTL = parseInt(process.env.CACHE_TTL_SETTLED || String(7 * 24 * 3600000), 10);

// コンバージョンは後から計上される（クリック後の計測期間）ので、
// 対象月の末日から この日数が過ぎた月を「確定」とみなす
const SETTLE_DAYS = 35;

/**
 * 対象月に応じたキャッシュ有効期限（確定した月は長く、直近の月は短く）
 */
export function cacheTtlFor(year: number, month: number): number {
  const settledAt = new Date(year, month, SETTLE_DAYS); // 翌月1日の前日（＝末日）+ SETTLE_DAYS 日
  return Date.now() >= settledAt.getTime() ? SETTLED_CACHE_TTL : CACHE_TTL;
}

/**
 * キャッシュファイルのパスを取得
 */
export function getCacheFilePath(type: string, customerId: string, year: number, month: number): string {
  // ファイル名に使うので数字以外を落とす（"123-456-7890" と "1234567890" を同じキャッシュにする）
  const id = customerId.replace(/[^0-9]/g, '');
  if (!id || !/^[\w-]+$/.test(type) || !Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error('Invalid cache key');
  }
  return path.join(CACHE_DIR, `${type}_${id}_${year}_${month}.json`);
}

/**
 * キャッシュが有効かチェック
 */
export function isCacheValid(filePath: string, ttl: number = CACHE_TTL): boolean {
  try {
    // ファイルが存在するかチェック
    if (!fs.existsSync(filePath)) {
      return false;
    }

    // ファイルの更新時刻を取得
    const stats = fs.statSync(filePath);
    const fileAge = Date.now() - stats.mtimeMs;

    // 有効期限内かチェック
    return fileAge < ttl;
  } catch (error) {
    console.error('Error checking cache validity:', error);
    return false;
  }
}

/**
 * キャッシュからデータを読み込む
 */
export function readCache<T>(filePath: string, ttl: number = CACHE_TTL): T | null {
  try {
    if (!isCacheValid(filePath, ttl)) {
      return null;
    }

    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as T;
  } catch (error) {
    console.error('Error reading cache:', error);
    return null;
  }
}

/**
 * キャッシュにデータを書き込む
 */
export function writeCache<T>(filePath: string, data: T): void {
  try {
    // キャッシュディレクトリが存在しない場合は作成
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }

    // データをJSON形式で書き込む
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    console.log(`Cache written: ${filePath}`);
  } catch (error) {
    console.error('Error writing cache:', error);
  }
}

/**
 * キャッシュを削除
 */
export function deleteCache(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`Cache deleted: ${filePath}`);
    }
  } catch (error) {
    console.error('Error deleting cache:', error);
  }
}

/**
 * すべてのキャッシュをクリア
 */
export function clearAllCache(): void {
  try {
    if (fs.existsSync(CACHE_DIR)) {
      const files = fs.readdirSync(CACHE_DIR);
      for (const file of files) {
        if (file.endsWith('.json')) {
          fs.unlinkSync(path.join(CACHE_DIR, file));
        }
      }
      console.log('All cache cleared');
    }
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
}
