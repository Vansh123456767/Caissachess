import type { Puzzle } from '../types/chess.ts';

export interface DailyPuzzleEntry extends Puzzle {
  story: string;
}

export const DAILY_PUZZLE_DATABASE: DailyPuzzleEntry[] = [
  {
    id: 'daily-01',
    title: 'Back Rank Rook Finish',
    rating: 1120,
    themes: ['Back Rank Mate', 'Mate in 1'],
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solutionUci: ['d1d8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Spot the undefended back rank and seal checkmate with a clean rook sweep.',
  },
  {
    id: 'daily-02',
    title: 'Royal Family Fork',
    rating: 1180,
    themes: ['Fork', 'Knight Tactic'],
    fen: '5rk1/5ppp/2q5/3N4/8/8/5PPP/3R2K1 w - - 0 1',
    solutionUci: ['d5e7', 'g8h8', 'e7c6'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Leap onto e7 with check to fork Black’s king and queen cleanly.',
  },
  {
    id: 'daily-03',
    title: 'Corner Knight Fork',
    rating: 1210,
    themes: ['Fork', 'Knight Tactic'],
    fen: 'r3kb2/3ppp2/8/3N4/8/8/5PPP/4R1K1 w - - 0 1',
    solutionUci: ['d5c7', 'e8d8', 'c7a8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Use a classical knight fork on c7 to force the king off the corner rook.',
  },
  {
    id: 'daily-04',
    title: 'Arabian Rook & Knight Seal',
    rating: 1260,
    themes: ['Mate in 1', 'Checkmate Pattern'],
    fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1',
    solutionUci: ['b7h7'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Combine knight control over g8/h7 with a classic 7th-rank Arabian rook mate.',
  },
  {
    id: 'daily-05',
    title: 'Counter-Fork on d4',
    rating: 1320,
    themes: ['Fork', 'Endgame'],
    fen: '6k1/5ppp/4n3/8/8/5R2/4K1PP/8 b - - 0 1',
    solutionUci: ['e6d4', 'e2e3', 'd4f3'],
    playerColor: 'b',
    source: 'Curated Daily List',
    story: 'Play as Black and punish White’s loose king-rook alignment with a central fork.',
  },
  {
    id: 'daily-06',
    title: 'Open File Skewer',
    rating: 1360,
    themes: ['Skewer', 'Endgame'],
    fen: '4q3/3pkp2/8/8/8/8/1R3PPP/6K1 w - - 0 1',
    solutionUci: ['b2e2', 'e7f8', 'e2e8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Check the Black king down the e-file to skewer and win the queen behind it.',
  },
  {
    id: 'daily-07',
    title: 'Rook Deflection Back Rank',
    rating: 1450,
    themes: ['Deflection', 'Back Rank Mate', 'Mate in 2'],
    fen: '4r1k1/1p3ppp/p2q4/8/1Q6/7P/P4PP1/4R1K1 w - - 0 1',
    solutionUci: ['e1e8', 'd6f8', 'e8f8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Sacrifice the exchange on e8 to pull the defending queen into an immediate back-rank mate.',
  },
  {
    id: 'daily-08',
    title: 'Bishop Attraction Sac',
    rating: 1510,
    themes: ['Pin', 'Attraction'],
    fen: 'r5k1/5ppp/2q5/8/2B5/7P/5PP1/2R3K1 w - - 0 1',
    solutionUci: ['c4f7', 'g8f7', 'c1c6'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Attract the Black king onto f7 to leave the queen undefended along the c-file.',
  },
  {
    id: 'daily-09',
    title: 'Crisscross Bishops',
    rating: 1540,
    themes: ['Mate in 1', 'Checkmate Pattern'],
    fen: '2kr4/p2p4/8/8/5B2/3B4/8/6K1 w - - 0 1',
    solutionUci: ['d3a6'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Deliver Boden-style crisscross diagonal mate with two harmonious bishops.',
  },
  {
    id: 'daily-10',
    title: 'Opera House Attraction',
    rating: 1620,
    themes: ['Sacrifice', 'Mate in 2'],
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    solutionUci: ['b3b8', 'd7b8', 'd1d8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Recreate Morphy’s immortal queen sacrifice followed by Rd8 checkmate.',
  },
  {
    id: 'daily-11',
    title: 'Overloaded Queen Capture',
    rating: 1650,
    themes: ['Overload', 'Back Rank Mate', 'Mate in 2'],
    fen: '3r2k1/4qppp/8/3Q4/8/7P/5PP1/3R2K1 w - - 0 1',
    solutionUci: ['d5d8', 'e7d8', 'd1d8'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Force the overworked Black queen into an immediate back-rank finish.',
  },
  {
    id: 'daily-12',
    title: "Légal's Mate Checkmating Trap",
    rating: 1710,
    themes: ['Sacrifice', 'Checkmate Pattern', 'Mate in 2'],
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6',
    solutionUci: ['c4f7', 'e8e7', 'c3d5'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Ignore the queen left en prise on d1 and unleash Bxf7+ followed by Nd5#.',
  },
  {
    id: 'daily-13',
    title: 'Classical Greek Gift',
    rating: 1770,
    themes: ['Sacrifice', 'Kingside Attack'],
    fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPPB1PPP/R2Q1RK1 w - - 0 9',
    solutionUci: ['d3h7', 'g8h7', 'f3g5'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'With e5 blocking f6, shatter Black’s castled fortress via Bxh7+ and Ng5+.',
  },
  {
    id: 'daily-14',
    title: 'Philidor Smothered Finale',
    rating: 1850,
    themes: ['Smothered Mate', 'Sacrifice', 'Mate in 2'],
    fen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    solutionUci: ['a2g8', 'f8g8', 'h6f7'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Force the defending rook to block the king’s last escape before Nf7#.',
  },
  {
    id: 'daily-15',
    title: 'Anastasia Rook Switch',
    rating: 1920,
    themes: ['Checkmate Pattern', 'Sacrifice', 'Mate in 2'],
    fen: '5rk1/4Nppp/8/8/8/8/7Q/2K1R3 w - - 0 1',
    solutionUci: ['h2h7', 'g8h7', 'e1h1'],
    playerColor: 'w',
    source: 'Curated Daily List',
    story: 'Sacrifice the queen on h7 to open the h-file for an unstoppable rook mate.',
  },
];

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyPuzzleForDate(dateKey: string): {
  date: string;
  puzzle: DailyPuzzleEntry;
  bonusXp: number;
  bonusCoins: number;
} {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const idx = hash % DAILY_PUZZLE_DATABASE.length;
  const base = DAILY_PUZZLE_DATABASE[idx];
  return {
    date: dateKey,
    puzzle: {
      ...base,
      id: `daily-${dateKey}-${base.id}`,
    },
    bonusXp: 40,
    bonusCoins: 30,
  };
}
