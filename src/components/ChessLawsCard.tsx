import React, { useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';

const LAWS = [
  { title: '50-Move Rule', tag: 'Draw', text: 'A draw can be claimed if 50 consecutive moves pass by each side with no pawn move and no capture.' },
  { title: 'Threefold Repetition', tag: 'Draw', text: 'If the exact same position (including turn, castling, and en passant rights) occurs three times, a draw can be claimed.' },
  { title: 'Stalemate', tag: 'Draw', text: 'When the side to move has no legal moves and is NOT in check, the game ends immediately in a draw.' },
  { title: 'Insufficient Material', tag: 'Draw', text: 'K vs K, K+B vs K, K+N vs K, and same-color bishops alone cannot force checkmate.' },
  { title: 'Castling Rules', tag: 'Special', text: 'Neither king nor rook may have moved, squares between must be empty, and the king cannot start in, pass through, or land in check.' },
  { title: 'En Passant', tag: 'Special', text: 'Only legal on the immediate reply after an opponent pawn advances two squares landing adjacent to your pawn.' },
  { title: 'Underpromotion', tag: 'Special', text: 'A pawn reaching the last rank may promote to a Queen, Rook, Bishop, or Knight — even if you already have one on the board.' },
  { title: 'Piece Values', tag: 'Guide', text: 'Pawn = 1, Knight = 3, Bishop = 3 (Bishop pair ≈ +0.5), Rook = 5, Queen = 9.' },
  { title: 'SAN Symbols', tag: 'Notation', text: 'x = capture, + = check, # = checkmate, O-O = short castle, O-O-O = long castle, ! = strong, ?? = blunder.' },
];

export const ChessLawsCard: React.FC = () => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LAWS;
    return LAWS.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.tag.toLowerCase().includes(q) ||
        l.text.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Official Chess Laws &amp; Quick Reference
          </h3>
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search rules..."
          className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs w-44"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {filtered.map((law) => (
          <div
            key={law.title}
            className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 space-y-1 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-stone-900 dark:text-zinc-100">{law.title}</span>
              <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                {law.tag}
              </span>
            </div>
            <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-relaxed">
              {law.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
