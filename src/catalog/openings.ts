import type { GameRecord } from '../types/chess';

export interface OpeningCatalogEntry {
  eco: string;
  name: string;
  moves: string[];
}

export interface OpeningMoveStat {
  san: string;
  uci: string;
  games: number;
  whiteWins: number;
  draws: number;
  blackWins: number;
  avgRating: number;
}

export const OPENING_CATALOG: OpeningCatalogEntry[] = [
  { eco: 'C50', name: 'Italian Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e4', 'c5'] },
  {
    eco: 'B90',
    name: 'Sicilian Defense: Najdorf',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
  },
  { eco: 'C00', name: 'French Defense', moves: ['e4', 'e6'] },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e4', 'c6'] },
  { eco: 'D06', name: "Queen's Gambit", moves: ['d4', 'd5', 'c4'] },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: ['d4', 'd5', 'c4', 'e6'] },
  { eco: 'D10', name: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6'] },
  { eco: 'D02', name: 'London System', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'] },
  { eco: 'E60', name: "King's Indian Defense", moves: ['d4', 'Nf6', 'c4', 'g6'] },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { eco: 'A10', name: 'English Opening', moves: ['c4'] },
  { eco: 'A04', name: 'Réti Opening', moves: ['Nf3'] },
];

export const GLOBAL_OPENING_TREE: Record<string, { moves: OpeningMoveStat[] }> = {
  '': {
    moves: [
      { san: 'e4', uci: 'e2e4', games: 142000, whiteWins: 54000, draws: 41000, blackWins: 47000, avgRating: 2285 },
      { san: 'd4', uci: 'd2d4', games: 118000, whiteWins: 45500, draws: 37500, blackWins: 35000, avgRating: 2310 },
      { san: 'c4', uci: 'c2c4', games: 34000, whiteWins: 13200, draws: 11200, blackWins: 9600, avgRating: 2320 },
      { san: 'Nf3', uci: 'g1f3', games: 29500, whiteWins: 11400, draws: 10100, blackWins: 8000, avgRating: 2315 },
    ],
  },
  e4: {
    moves: [
      { san: 'c5', uci: 'c7c5', games: 58000, whiteWins: 21200, draws: 16800, blackWins: 20000, avgRating: 2305 },
      { san: 'e5', uci: 'e7e5', games: 43000, whiteWins: 16800, draws: 13400, blackWins: 12800, avgRating: 2275 },
      { san: 'e6', uci: 'e7e6', games: 19500, whiteWins: 7600, draws: 5900, blackWins: 6000, avgRating: 2260 },
      { san: 'c6', uci: 'c7c6', games: 16200, whiteWins: 6200, draws: 5200, blackWins: 4800, avgRating: 2280 },
    ],
  },
  'e4 e5': {
    moves: [
      { san: 'Nf3', uci: 'g1f3', games: 37500, whiteWins: 14800, draws: 11900, blackWins: 10800, avgRating: 2285 },
      { san: 'Bc4', uci: 'f1c4', games: 2900, whiteWins: 1100, draws: 850, blackWins: 950, avgRating: 2180 },
      { san: 'Nc3', uci: 'b1c3', games: 2100, whiteWins: 810, draws: 620, blackWins: 670, avgRating: 2210 },
    ],
  },
  'e4 e5 Nf3': {
    moves: [
      { san: 'Nc6', uci: 'b8c6', games: 31200, whiteWins: 12400, draws: 9900, blackWins: 8900, avgRating: 2290 },
      { san: 'Nf6', uci: 'g8f6', games: 4900, whiteWins: 1850, draws: 1850, blackWins: 1200, avgRating: 2340 },
    ],
  },
  'e4 e5 Nf3 Nc6': {
    moves: [
      { san: 'Bb5', uci: 'f1b5', games: 16400, whiteWins: 6600, draws: 5500, blackWins: 4300, avgRating: 2325 },
      { san: 'Bc4', uci: 'f1c4', games: 11500, whiteWins: 4500, draws: 3400, blackWins: 3600, avgRating: 2265 },
      { san: 'd4', uci: 'd2d4', games: 3100, whiteWins: 1200, draws: 920, blackWins: 980, avgRating: 2270 },
    ],
  },
  'e4 c5': {
    moves: [
      { san: 'Nf3', uci: 'g1f3', games: 44000, whiteWins: 16200, draws: 12800, blackWins: 15000, avgRating: 2315 },
      { san: 'Nc3', uci: 'b1c3', games: 7400, whiteWins: 2700, draws: 2100, blackWins: 2600, avgRating: 2245 },
      { san: 'c3', uci: 'c2c3', games: 4800, whiteWins: 1750, draws: 1450, blackWins: 1600, avgRating: 2230 },
    ],
  },
  d4: {
    moves: [
      { san: 'Nf6', uci: 'g8f6', games: 58000, whiteWins: 22200, draws: 18900, blackWins: 16900, avgRating: 2330 },
      { san: 'd5', uci: 'd7d5', games: 47000, whiteWins: 18500, draws: 15200, blackWins: 13300, avgRating: 2295 },
      { san: 'e6', uci: 'e7e6', games: 6900, whiteWins: 2600, draws: 2100, blackWins: 2200, avgRating: 2270 },
    ],
  },
  'd4 d5': {
    moves: [
      { san: 'c4', uci: 'c2c4', games: 36000, whiteWins: 14400, draws: 11800, blackWins: 9800, avgRating: 2315 },
      { san: 'Nf3', uci: 'g1f3', games: 6800, whiteWins: 2550, draws: 2150, blackWins: 2100, avgRating: 2255 },
      { san: 'Bf4', uci: 'c1f4', games: 3400, whiteWins: 1300, draws: 1050, blackWins: 1050, avgRating: 2220 },
    ],
  },
  'd4 Nf6': {
    moves: [
      { san: 'c4', uci: 'c2c4', games: 44000, whiteWins: 17100, draws: 14400, blackWins: 12500, avgRating: 2335 },
      { san: 'Nf3', uci: 'g1f3', games: 9400, whiteWins: 3500, draws: 3100, blackWins: 2800, avgRating: 2295 },
    ],
  },
};

export function detectOpeningFromMoves(sans: string[]): { eco: string; name: string } {
  if (!sans || sans.length === 0) {
    return { eco: 'A00', name: 'Starting Position' };
  }
  let best: OpeningCatalogEntry | null = null;
  for (const op of OPENING_CATALOG) {
    if (op.moves.length > sans.length) continue;
    let matches = true;
    for (let i = 0; i < op.moves.length; i++) {
      if (sans[i] !== op.moves[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!best || op.moves.length > best.moves.length)) {
      best = op;
    }
  }
  return best ? { eco: best.eco, name: best.name } : { eco: 'A00', name: 'Unclassified Opening' };
}

export function buildPersonalOpeningStats(
  games: GameRecord[],
  prefixSans: string[],
  userColor?: 'w' | 'b'
): OpeningMoveStat[] {
  const map = new Map<
    string,
    { uci: string; games: number; whiteWins: number; draws: number; blackWins: number; ratingSum: number }
  >();
  const plyIdx = prefixSans.length;

  for (const g of games) {
    if (userColor && (g.userColor || 'w') !== userColor) continue;
    if (g.moves.length <= plyIdx) continue;
    let prefixOk = true;
    for (let i = 0; i < plyIdx; i++) {
      if ((g.moves[i]?.san || '') !== prefixSans[i]) {
        prefixOk = false;
        break;
      }
    }
    if (!prefixOk) continue;

    const mv = g.moves[plyIdx];
    const san = mv?.san || mv?.uci || '';
    if (!san) continue;

    const bucket = map.get(san) || {
      uci: mv.uci || san,
      games: 0,
      whiteWins: 0,
      draws: 0,
      blackWins: 0,
      ratingSum: 0,
    };
    bucket.games += 1;
    if (g.result === '1-0') bucket.whiteWins += 1;
    else if (g.result === '0-1') bucket.blackWins += 1;
    else bucket.draws += 1;
    bucket.ratingSum += Math.round(((g.whiteElo || 1500) + (g.blackElo || 1500)) / 2);
    map.set(san, bucket);
  }

  return Array.from(map.entries())
    .map(([san, st]) => ({
      san,
      uci: st.uci,
      games: st.games,
      whiteWins: st.whiteWins,
      draws: st.draws,
      blackWins: st.blackWins,
      avgRating: Math.round(st.ratingSum / Math.max(1, st.games)),
    }))
    .sort((a, b) => b.games - a.games);
}
