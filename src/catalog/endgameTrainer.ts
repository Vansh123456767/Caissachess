export type EndgameCategoryId =
  | 'kq_k'
  | 'kr_k'
  | 'kbb_k'
  | 'kp_k'
  | 'lucena'
  | 'philidor'
  | 'kq_kr';

export interface EndgameCategoryMeta {
  id: EndgameCategoryId;
  name: string;
  code: string;
  difficulty: 'Fundamental' | 'Intermediate' | 'Master';
  goal: string;
  tip: string;
}

export const ENDGAME_CATEGORIES: EndgameCategoryMeta[] = [
  {
    id: 'kq_k',
    name: 'Queen & King vs King',
    code: 'KQ vs K',
    difficulty: 'Fundamental',
    goal: 'Drive the defending king to the edge and deliver checkmate without stalemating.',
    tip: 'Keep a knight-move distance with the Queen to shrink the king’s box safely, then bring your King in.',
  },
  {
    id: 'kr_k',
    name: 'Rook & King vs King',
    code: 'KR vs K',
    difficulty: 'Fundamental',
    goal: 'Cut off ranks or files with your Rook and seize opposition to force checkmate.',
    tip: 'Use a quiet Rook waiting move whenever both kings face each other so Black is forced to yield ground.',
  },
  {
    id: 'kbb_k',
    name: 'Two Bishops vs King',
    code: 'KBB vs K',
    difficulty: 'Intermediate',
    goal: 'Coordinate both bishops on adjacent diagonals to herd the lone king into a corner.',
    tip: 'Push your King alongside your bishops toward the corner square before closing the mate net.',
  },
  {
    id: 'kp_k',
    name: 'King & Pawn Opposition',
    code: 'KP vs K',
    difficulty: 'Fundamental',
    goal: 'Maintain King opposition in front of your pawn to guarantee safe promotion.',
    tip: 'Always outflank diagonally onto the key squares ahead of the pawn before pushing it.',
  },
  {
    id: 'lucena',
    name: 'Lucena Rook Bridge',
    code: 'KRP vs KR',
    difficulty: 'Master',
    goal: 'Free your King from in front of the 7th-rank pawn and shield checks via the 4th-rank bridge.',
    tip: 'Step your Rook to the 4th rank first so you can interpose when vertical checks begin.',
  },
  {
    id: 'philidor',
    name: 'Philidor Rook Defense',
    code: 'KRP vs KR',
    difficulty: 'Master',
    goal: 'Navigate the active Rook and King endgame with accurate 3rd/6th-rank technique.',
    tip: 'Keep your Rook active along ranks until the pawn pushes, then switch to long checks behind it.',
  },
  {
    id: 'kq_kr',
    name: 'Queen vs Rook Precision',
    code: 'KQ vs KR',
    difficulty: 'Master',
    goal: 'Separate the Black Rook from its King using Philidor’s checking triangle and forks.',
    tip: 'Watch out for stalemate pins along the edge; triangulate checks until the Rook drops or steps too far.',
  },
];

const ENDGAME_POOLS: Record<EndgameCategoryId, { fen: string; note: string }[]> = {
  kq_k: [
    {
      fen: '7k/8/5K2/8/8/8/4Q3/8 w - - 0 1',
      note: 'Coordinate your Queen and King without causing stalemate to mate Black on the edge.',
    },
    {
      fen: '4k3/8/8/4K3/8/8/1Q6/8 w - - 0 1',
      note: 'Shrink the defending king box row by row until checkmate is forced on the 8th rank.',
    },
  ],
  kr_k: [
    {
      fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
      note: 'Cut off the Black king along ranks and use opposition to force a back-rank mate.',
    },
    {
      fen: '8/8/3k4/8/8/3K4/8/6R1 w - - 0 1',
      note: 'Restrict the opponent king toward the corner edge step by step.',
    },
  ],
  kbb_k: [
    {
      fen: '4k3/8/4K3/8/8/2BB4/8/8 w - - 0 1',
      note: 'Sweep adjacent diagonals with both bishops and escort with your king.',
    },
  ],
  kp_k: [
    {
      fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
      note: 'Hold the opposition in front of the pawn and march toward promotion.',
    },
    {
      fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',
      note: 'Step diagonally onto e7 or c7 after outflanking the defending king.',
    },
  ],
  lucena: [
    {
      fen: '1K1k4/1P6/8/8/8/8/1r6/3R4 w - - 0 1',
      note: 'Build the 4th-rank rook bridge to shield your king from vertical checks and promote.',
    },
  ],
  philidor: [
    {
      fen: '4k3/8/4P3/4K3/8/8/1r6/5R2 w - - 0 1',
      note: 'Press the advantage with active king support and careful rook checks.',
    },
  ],
  kq_kr: [
    {
      fen: '6k1/8/5K2/8/8/8/4Q3/3r4 w - - 0 1',
      note: 'Use Philidor’s checking triangle to separate the Black rook from its king.',
    },
  ],
};

export function generateEndgamePosition(cat: EndgameCategoryId): { fen: string; note: string } {
  const pool = ENDGAME_POOLS[cat] || ENDGAME_POOLS.kq_k;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}
