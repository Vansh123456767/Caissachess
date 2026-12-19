import React, { useState } from 'react';
import { Check, Copy, ScrollText } from 'lucide-react';

interface FamousGame {
  id: string;
  title: string;
  players: string;
  year: number;
  opening: string;
  result: string;
  motif: string;
  keyMoves: string;
}

const FAMOUS_GAMES: FamousGame[] = [
  {
    id: 'immortal-1851',
    title: 'The Immortal Game',
    players: 'Adolf Anderssen vs Lionel Kieseritzky',
    year: 1851,
    opening: "King's Gambit Accepted",
    result: '1-0',
    motif: 'Two rooks, a bishop, and a queen sacrificed for a minor-piece checkmate.',
    keyMoves: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6',
  },
  {
    id: 'evergreen-1852',
    title: 'The Evergreen Game',
    players: 'Adolf Anderssen vs Jean Dufresne',
    year: 1852,
    opening: 'Evans Gambit',
    result: '1-0',
    motif: 'Stunning queen deflection (21. Qxd7+) leading to a double-bishop mate.',
    keyMoves: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4',
  },
  {
    id: 'opera-1858',
    title: 'The Opera Game',
    players: 'Paul Morphy vs Duke Karl / Count Isouard',
    year: 1858,
    opening: 'Philidor Defense',
    result: '1-0',
    motif: 'Textbook rapid development, pin exploitation, and Qb8+ deflection mate.',
    keyMoves: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6',
  },
  {
    id: 'polish-immortal-1907',
    title: "Rubinstein's Immortal",
    players: 'Gersz Rotlewi vs Akiba Rubinstein',
    year: 1907,
    opening: 'Tarrasch Defense',
    result: '0-1',
    motif: 'Famous 22... Rxc3! followed by 23... Qxd2 and 24... Rd3 deflection masterpiece.',
    keyMoves: '1. d4 d5 2. Nf3 e6 3. e3 c5 4. c4 Nc6 5. Nc3 Nf6 6. dxc5 Bxc5',
  },
  {
    id: 'century-1956',
    title: 'Game of the Century',
    players: 'Donald Byrne vs Bobby Fischer',
    year: 1956,
    opening: 'Grünfeld Defense',
    result: '0-1',
    motif: 'Thirteen-year-old Fischer’s iconic 17... Be6!! queen sacrifice and windmill.',
    keyMoves: '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5',
  },
  {
    id: 'fischer-spassky-g6',
    title: '1972 Match Game 6',
    players: 'Bobby Fischer vs Boris Spassky',
    year: 1972,
    opening: "Queen's Gambit Declined (Tartakower)",
    result: '1-0',
    motif: 'Rare 1. c4 transposition into seamless positional domination; Spassky applauded.',
    keyMoves: '1. c4 e6 2. Nf3 d5 3. d4 Nf6 4. Nc3 Be7 5. Bg5 O-O 6. e3 h6',
  },
  {
    id: 'short-timman-1991',
    title: 'The King Walk Game',
    players: 'Nigel Short vs Jan Timman',
    year: 1991,
    opening: "Alekhine's Defense",
    result: '1-0',
    motif: 'White marches his own king from g1 all the way to h6 to assist checkmate.',
    keyMoves: '1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 g6 5. Bc4 Nb6 6. Bb3 Bg7',
  },
  {
    id: 'kasparov-immortal-1999',
    title: "Kasparov's Immortal",
    players: 'Garry Kasparov vs Veselin Topalov',
    year: 1999,
    opening: 'Pirc Defense',
    result: '1-0',
    motif: 'Electric 24. Rxd4!! rook sacrifice hunting Black’s king across the entire board.',
    keyMoves: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5',
  },
];

export const FamousGamesCard: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (g: FamousGame) => {
    const text = `${g.title} (${g.year}) — ${g.players} [${g.opening}] ${g.result}\n${g.keyMoves}\nNote: ${g.motif}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(g.id);
    setTimeout(() => setCopiedId((prev) => (prev === g.id ? null : prev)), 1600);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Famous Historic Games
          </h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {FAMOUS_GAMES.length} classics
        </span>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-zinc-800/70">
        {FAMOUS_GAMES.map((g) => (
          <div
            key={g.id}
            className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                {g.title}
                <span className="font-normal font-mono tabular-nums text-stone-500 dark:text-zinc-400 ml-2">
                  {g.year} · {g.result}
                </span>
              </div>
              <div className="text-[11px] text-stone-600 dark:text-zinc-300">
                {g.players} · {g.opening}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                {g.motif}
              </p>
              <div className="text-[10px] font-mono tabular-nums text-stone-500 dark:text-zinc-500">
                {g.keyMoves}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(g)}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
            >
              {copiedId === g.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === g.id ? 'Copied' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
