import type { getCustomer } from '@/lib/googleAdsClient';

type Customer = Awaited<ReturnType<typeof getCustomer>>;

/**
 * Google 広告の地域 ID（geo target constant）→ 都道府県名
 * ID は JIS 都道府県コード順に 20624（北海道）〜 20670（沖縄県）。
 * 2026-12 に API（geo_target_constant, country_code='JP', target_type='Prefecture'）で 47 件を確認済み
 */
export const JAPAN_PREFECTURES: Record<string, string> = {
  '20624': '北海道',
  '20625': '青森県',
  '20626': '岩手県',
  '20627': '宮城県',
  '20628': '秋田県',
  '20629': '山形県',
  '20630': '福島県',
  '20631': '茨城県',
  '20632': '栃木県',
  '20633': '群馬県',
  '20634': '埼玉県',
  '20635': '千葉県',
  '20636': '東京都',
  '20637': '神奈川県',
  '20638': '新潟県',
  '20639': '富山県',
  '20640': '石川県',
  '20641': '福井県',
  '20642': '山梨県',
  '20643': '長野県',
  '20644': '岐阜県',
  '20645': '静岡県',
  '20646': '愛知県',
  '20647': '三重県',
  '20648': '滋賀県',
  '20649': '京都府',
  '20650': '大阪府',
  '20651': '兵庫県',
  '20652': '奈良県',
  '20653': '和歌山県',
  '20654': '鳥取県',
  '20655': '島根県',
  '20656': '岡山県',
  '20657': '広島県',
  '20658': '山口県',
  '20659': '徳島県',
  '20660': '香川県',
  '20661': '愛媛県',
  '20662': '高知県',
  '20663': '福岡県',
  '20664': '佐賀県',
  '20665': '長崎県',
  '20666': '熊本県',
  '20667': '大分県',
  '20668': '宮崎県',
  '20669': '鹿児島県',
  '20670': '沖縄県',
};

const idOf = (resourceName?: string | null) => (resourceName ?? '').split('/').pop() ?? '';

/**
 * 地域 ID の一覧を、都道府県単位の表示名に変換する。
 * - 都道府県：上の表で変換
 * - 郡（District）など都道府県より細かい地域：API の地域マスタで親をたどり、所属する都道府県名にする
 *   （geo_target_region は一部の実績を郡単位で返すため、県の行に合算できるようにする）
 * - 都道府県にたどり着かない地域（海外など）："Seoul,South Korea" のような正式名
 * - ID が空：「不明」
 */
export async function resolveGeoTargetNames(customer: Customer, ids: string[]): Promise<Record<string, string>> {
  const names: Record<string, string> = {};
  const pending: string[] = [];
  for (const id of new Set(ids)) {
    if (!id) names[id] = '不明';
    else if (JAPAN_PREFECTURES[id]) names[id] = JAPAN_PREFECTURES[id];
    else if (/^\d+$/.test(id)) pending.push(id);
    else names[id] = id;
  }
  if (pending.length === 0) return names;

  // 元の ID → 現在たどっている地域 ID
  const cursor = new Map(pending.map((id) => [id, id]));
  const canonical: Record<string, string> = {};
  try {
    for (let depth = 0; depth < 4 && cursor.size > 0; depth++) {
      const lookup = [...new Set(cursor.values())];
      const rows = await customer.query(`
        SELECT geo_target_constant.id, geo_target_constant.canonical_name, geo_target_constant.parent_geo_target
        FROM geo_target_constant
        WHERE geo_target_constant.resource_name IN (${lookup.map((id) => `'geoTargetConstants/${id}'`).join(', ')})`);
      const parentOf: Record<string, string> = {};
      for (const row of rows) {
        const g = row.geo_target_constant;
        if (!g?.id) continue;
        parentOf[String(g.id)] = idOf(g.parent_geo_target);
        canonical[String(g.id)] ??= g.canonical_name || String(g.id);
      }
      for (const [origin, current] of [...cursor]) {
        const parent = parentOf[current];
        if (parent && JAPAN_PREFECTURES[parent]) {
          names[origin] = JAPAN_PREFECTURES[parent];
          cursor.delete(origin);
        } else if (parent) {
          cursor.set(origin, parent);
        } else {
          cursor.delete(origin); // 親なし（国など）→ 正式名で表示
        }
      }
    }
  } catch (error) {
    // 名前が引けなくても地域別レポート自体は出す
    console.error('Error resolving geo target names:', error);
  }
  for (const id of pending) names[id] ??= canonical[id] ?? id;
  return names;
}
