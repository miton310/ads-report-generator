// 媒体（Google / Yahoo / 合計）の区切り見出し。印刷時は新しいページから始める
export default function MediaHeading({ title, note, pageBreak = false }: { title: string; note?: string; pageBreak?: boolean }) {
  return (
    <div className={`border-l-4 border-gray-800 pl-3 pt-2 ${pageBreak ? 'print:break-before-page' : ''}`}>
      <h2 className="text-2xl print:text-lg font-bold text-gray-900">{title}</h2>
      {note && <p className="text-sm print:text-[10px] text-gray-600 mt-1">{note}</p>}
    </div>
  );
}
