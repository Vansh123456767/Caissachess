import type { PieceColor } from '../types/chess';

export interface GmScenarioEntry {
  id: string;
  title: string;
  matchLabel: string;
  year: number;
  side: PieceColor;
  goal: 'win' | 'draw';
  elo: number;
  skillLevel: number;
  startFen: string;
  gmBestSan: string;
  tagline: string;
  hint: string;
  rewardXp: number;
  rewardCoins: number;
}

export const GM_SCENARIOS: GmScenarioEntry[] = [
  {
    id: 'gm-kasparov-1999',
    title: "Kasparov's Immortal Rook Sacrifice",
    matchLabel: 'Kasparov vs Topalov · Wijk aan Zee',
    year: 1999,
    side: 'w',
    goal: 'win',
    elo: 2812,
    skillLevel: 6,
    startFen: 'b2r3r/k3qp1p/pn3np1/Npp1p3/3pP3/1P4P1/1BP2PBP/3RQ1K1 w - - 0 24',
    gmBestSan: 'Rxd4',
    tagline: 'Play from White’s launching pad before Kasparov’s famous king hunt across the board.',
    hint: 'Open lines toward the exposed Black king on a7 with a bold Rook sacrifice on d4.',
    rewardXp: 75,
    rewardCoins: 60,
  },
  {
    id: 'gm-morphy-1858',
    title: 'Morphy’s Opera House Brilliancy',
    matchLabel: 'Morphy vs Allies · Paris Opera',
    year: 1858,
    side: 'w',
    goal: 'win',
    elo: 2550,
    skillLevel: 5,
    startFen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
    gmBestSan: 'Qb8+',
    tagline: 'Every piece is developed — convert Paul Morphy’s lethal queen sacrifice on b8.',
    hint: 'Deflect the knight on d7 away from d8 to unleash the rook.',
    rewardXp: 55,
    rewardCoins: 45,
  },
  {
    id: 'gm-tal-smother',
    title: "Tal's Kingside Storm",
    matchLabel: 'Mikhail Tal Tactical Classic',
    year: 1965,
    side: 'w',
    goal: 'win',
    elo: 2705,
    skillLevel: 6,
    startFen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPPB1PPP/R2Q1RK1 w - - 0 9',
    gmBestSan: 'Bxh7+',
    tagline: 'Deliver the classic Greek Gift bishop sacrifice and prove the king-hunt victory.',
    hint: 'Strike h7 immediately with your light-squared bishop followed by Ng5+.',
    rewardXp: 65,
    rewardCoins: 55,
  },
  {
    id: 'gm-fischer-g6',
    title: 'Fischer 1972 Endgame Technique',
    matchLabel: 'Fischer vs Spassky · Reykjavik G6',
    year: 1972,
    side: 'w',
    goal: 'win',
    elo: 2785,
    skillLevel: 6,
    startFen: '2rr2k1/1p3ppp/p3p3/3n4/1P1B4/P3P3/5PPP/2RR2K1 w - - 0 28',
    gmBestSan: 'Bc5',
    tagline: 'Convert a clean positional edge in the endgame with bishop activity and rook control.',
    hint: 'Plant your bishop on an outpost or contest the c-file cleanly before advancing pawns.',
    rewardXp: 70,
    rewardCoins: 55,
  },
  {
    id: 'gm-capablanca-rook',
    title: "Capablanca's Rook Precision",
    matchLabel: 'Capablanca vs Tartakower · New York',
    year: 1924,
    side: 'w',
    goal: 'win',
    elo: 2725,
    skillLevel: 5,
    startFen: '6k1/5p1p/4p1p1/8/4P3/3R4/5PKP/2r5 w - - 0 36',
    gmBestSan: 'Kf3',
    tagline: 'Activate your king aggressively in this rook endgame to shepherd your passed pawn.',
    hint: 'March your king toward the center to contest key squares alongside your rook.',
    rewardXp: 60,
    rewardCoins: 50,
  },
  {
    id: 'gm-philidor-hold',
    title: 'Hold the GM Philidor Fortress',
    matchLabel: 'Theoretical Rook vs Rook+Pawn Defense',
    year: 1777,
    side: 'b',
    goal: 'draw',
    elo: 2680,
    skillLevel: 6,
    startFen: '4k3/8/4P3/4K3/8/8/5r2/3R4 b - - 0 52',
    gmBestSan: 'Rf1',
    tagline: 'You are down a dangerous central pawn. Switch to checking from behind to hold the draw!',
    hint: 'Drop your rook to the 1st rank so you can give vertical checks from behind White’s king.',
    rewardXp: 70,
    rewardCoins: 60,
  },
];
