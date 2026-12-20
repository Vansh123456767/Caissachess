import React, { useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';

type EndCategory = 'All' | 'Pawn' | 'Rook' | 'Minor Pieces';

interface EndgameRule {
  title: string;
  category: Exclude<EndCategory, 'All'>;
  summary: string;
}

const RULES: EndgameRule[] = [
  {
    title: 'Rule of the Square',
    category: 'Pawn',
    summary: 'Draw a square from the pawn to its promotion rank; if the defending king can step inside it on its turn, it catches the pawn.',
  },
  {
    title: 'Key Squares (King + Pawn)',
    category: 'Pawn',
    summary: 'If the attacking king reaches one of the three key squares ahead of its pawn, the pawn promotes regardless of who moves next.',
  },
  {
    title: 'Opposition & Zugzwang',
    category: 'Pawn',
    summary: 'With kings facing each other across one square, the side NOT to move holds opposition and controls the breakthrough.',
  },
  {
    title: 'Lucena Position (Build a Bridge)',
    category: 'Rook',
    summary: 'With your king in front of a 7th-rank pawn, lift the rook to the 4th/5th rank to shield against checks from behind.',
  },
  {
    title: 'Philidor Position (3rd/6th Rank)',
    category: 'Rook',
    summary: 'Defend by keeping your rook on the 6th rank (3rd for White); once the pawn steps there, drop behind and check continuously.',
  },
  {
    title: 'Tarrasch’s Rule',
    category: 'Rook',
    summary: 'Place your rook behind passed pawns—yours to push them forward, your opponent’s to restrict them while gaining scope.',
  },
  {
    title: 'Wrong-Color Rook Pawn',
    category: 'Minor Pieces',
    summary: 'A bishop plus rook pawn (a- or h-file) is a draw if the bishop does not control the promotion corner and the defending king reaches it.',
  },
  {
    title: 'Opposite-Color Bishops',
    category: 'Minor Pieces',
    summary: 'Pure opposite-color bishop endgames often draw even down two pawns because the defender builds a fortress on one square color.',
  },
];

export const EndgameRulesCard: React.FC = () => {
  const [cat, setCat] = useState<EndCategory>('All');
  const visible = useMemo(
    () => (cat === 'All' ? RULES : RULES.filter((r) => r.category === cat)),
    [cat]
  );

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Endgame Rules Cheat Sheet
          </h3>
        </div>
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg overflow-x-auto">
          {(['All', 'Pawn', 'Rook', 'Minor Pieces'] as EndCategory[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCat(item)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                cat === item
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visible.map((r) => (
          <div
            key={r.title}
            className="p-3 rounded-lg border border-stone-200/80 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                {r.title}
              </span>
              <span className="text-[10px] text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                {r.category}
              </span>
            </div>
            <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-relaxed">
              {r.summary}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
