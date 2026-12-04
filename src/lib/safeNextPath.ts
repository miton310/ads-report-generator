// ログイン後の戻り先は同じサイト内のパスだけ（外部サイトへのリダイレクトに使われないように）。画面とサーバーで共用
export function safeNextPath(next: string | null | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}
