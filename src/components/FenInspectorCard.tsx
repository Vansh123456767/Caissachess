import React, { useMemo, useState } from 'react';
import { Check, ClipboardCopy, Code2 } from 'lucide-react';

interface FenInspectorCardProps {
  fen: string;
}

export const FenInspectorCard: React.FC<FenInspectorCardProps> = ({ fen }) => {
  const [copied, setCopied] = useState(false);

  const parsed = useMemo(() => {
    const parts = fen.trim().split(/\s+/);
    const placement = parts[0] || '';
    const turn = parts[1] === 'b' ? 'Black to move' : 'White to move';
    const castlingRaw = parts[2] || '-';
    const castlingLabels: string[] = [];
    if (castlingRaw.includes('K')) castlingLabels.push('W O-O');
    if (castlingRaw.includes('Q')) castlingLabels.push('W O-O-O');
    if (castlingRaw.includes('k')) castlingLabels.push('B O-O');
    if (castlingRaw.includes('q')) castlingLabels.push('B O-O-O');
    const ep = parts[3] && parts[3] !== '-' ? parts[3] : 'None';
    const halfmove = Number(parts[4] || 0);
    const fullmove = Number(parts[5] || 1);
    const fiftyPct = Math.min(100, Math.round((halfmove / 100) * 100));
    return { placement, turn, castlingLabels, ep, halfmove, fullmove, fiftyPct };
  }, [fen]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(fen).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            FEN Inspector &amp; 50-Move Clock
          </h3>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[10px] font-semibold flex items-center gap-1 hover:bg-stone-100 dark:hover:bg-zinc-800"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <ClipboardCopy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy FEN'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800">
          <div className="text-stone-500 dark:text-zinc-400">Turn</div>
          <div className="font-semibold text-stone-900 dark:text-zinc-100">{parsed.turn}</div>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800">
          <div className="text-stone-500 dark:text-zinc-400">Fullmove #</div>
          <div className="font-mono font-bold text-stone-900 dark:text-zinc-100">{parsed.fullmove}</div>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800">
          <div className="text-stone-500 dark:text-zinc-400">Castling Rights</div>
          <div className="font-mono font-semibold text-stone-900 dark:text-zinc-100 truncate">
            {parsed.castlingLabels.length ? parsed.castlingLabels.join(', ') : 'None'}
          </div>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800">
          <div className="text-stone-500 dark:text-zinc-400">En Passant</div>
          <div className="font-mono font-semibold text-stone-900 dark:text-zinc-100">{parsed.ep}</div>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          <span className="font-sans">50-Move Draw Rule</span>
          <span>{parsed.halfmove} / 100 halfmoves</span>
        </div>
        <div className="h-1.5 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all ${
              parsed.halfmove >= 80 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
            style={{ width: `${parsed.fiftyPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
