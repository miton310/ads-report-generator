/**
 * 例外から画面に出すメッセージを取り出す。
 * google-ads-api のエラー（GoogleAdsFailure）は Error ではなく { errors: [{ message }] } の形なので、それにも対応する
 */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'errors' in error && Array.isArray(error.errors)) {
    const messages = error.errors
      .map((e: unknown) => (e && typeof e === 'object' && 'message' in e ? String(e.message) : ''))
      .filter(Boolean);
    if (messages.length > 0) return messages.join(' / ');
  }
  return '不明なエラーが発生しました';
}
