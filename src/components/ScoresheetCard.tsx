import React, { useMemo, useState } from 'react';
import type { Move } from '../types/chess';
import { Check, ClipboardCopy, Printer } from 'lucide-react';

interface ScoresheetCardProps {
  moves: Move[];
  title?: string;
}

export const ScoresheetCard: React.FC<ScoresheetCardProps> = ({
  moves,
  title = 'Caissa Game Scoresheet',
}) => {
  const [copied, setCopied] = useState(false);

  const pairs = useMemo(() => {
    const out: { num: number; w: string; b: string }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      out.push({
        num: Math.floor(i / 2) + 1,
        w: moves[i]?.san || moves[i]?.uci || '',
        b: moves[i + 1]?.san || moves[i + 1]?.uci || '',
      });
    }
    return out;
  }, [moves]);

  if (pairs.length === 0) return null;

  const plainText = pairs
    .map((p) => `${String(p.num).padStart(2, ' ')}. ${p.w.padEnd(8, ' ')} ${p.b}`)
    .join('\n');

  const handleCopy = () => {
    navigator.clipboard?.writeText(plainText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadHtml = () => {
    const rowsHtml = pairs
      .map(
        (p) =>
          `<tr><td style="border:1px solid #d6d3d1;padding:4px 8px;color:#78716c;">${p.num}</td><td style="border:1px solid #d6d3d1;padding:4px 10px;font-weight:600;">${p.w}</td><td style="border:1px solid #d6d3d1;padding:4px 10px;font-weight:600;">${p.b}</td></tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;max-width:560px;margin:24px auto;padding:16px;"><h2 style="margin:0 0 8px;">${title}</h2><p style="font-size:12px;color:#78716c;margin:0 0 16px;">${new Date().toISOString().slice(0, 10)} · ${pairs.length} moves</p><table style="width:100%;border-collapse:collapse;font-family:ui-monospace,monospace;font-size:13px;"><thead><tr style="background:#f5f5f4;"><th style="border:1px solid #d6d3d1;padding:6px 8px;text-align:left;">#</th><th style="border:1px solid #d6d3d1;padding:6px 10px;text-align:left;">White</th><th style="border:1px solid #d6d3d1;padding:6px 10px;text-align:left;">Black</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caissa-scoresheet-${pairs.length}-moves.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Printer className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Paper Scoresheet ({pairs.length} moves)
          </h3>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[10px] font-semibold flex items-center gap-1 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <ClipboardCopy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold"
          >
            Printable .html
          </button>
        </div>
      </div>

      <div className="max-h-36 overflow-y-auto thin-scroll rounded border border-stone-200/70 dark:border-zinc-800">
        <table className="w-full text-[11px] font-mono tabular-nums">
          <thead className="bg-stone-50 dark:bg-zinc-950 text-stone-500 dark:text-zinc-400 sticky top-0">
            <tr>
              <th className="py-1 px-2 text-left w-10">#</th>
              <th className="py-1 px-2 text-left">White</th>
              <th className="py-1 px-2 text-left">Black</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70">
            {pairs.map((p) => (
              <tr key={p.num}>
                <td className="py-1 px-2 text-stone-400">{p.num}.</td>
                <td className="py-1 px-2 font-semibold text-stone-900 dark:text-zinc-100">{p.w}</td>
                <td className="py-1 px-2 font-semibold text-stone-900 dark:text-zinc-100">{p.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
