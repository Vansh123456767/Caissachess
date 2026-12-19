import type { BoardState, ChessVariant, PieceColor, PieceType } from '../types/chess';
import { coordToSq, getLegalMoves, parseFen } from '../engine/chessEngine';
import { computeMaterialSummary } from './material';

export interface PositionSnapshot {
  id: string;
  label: string;
  note: string;
  fen: string;
  variant: ChessVariant;
  createdAt: string;
}

const VAULT_STORAGE_KEY = 'caissa_position_vault_v1';

export function loadSnapshots(): PositionSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PositionSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveSnapshots(list: PositionSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore quota errors
  }
}

export function addSnapshot(
  current: PositionSnapshot[],
  entry: Omit<PositionSnapshot, 'id' | 'createdAt'>
): PositionSnapshot[] {
  const next: PositionSnapshot[] = [
    {
      ...entry,
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString().slice(0, 10),
    },
    ...current,
  ].slice(0, 60);
  saveSnapshots(next);
  return next;
}

export function removeSnapshot(
  current: PositionSnapshot[],
  id: string
): PositionSnapshot[] {
  const next = current.filter((s) => s.id !== id);
  saveSnapshots(next);
  return next;
}

export interface PieceMobilityEntry {
  piece: PieceType;
  label: string;
  whiteMoves: number;
  blackMoves: number;
}

export interface MobilityReport {
  whiteTotal: number;
  blackTotal: number;
  byPiece: PieceMobilityEntry[];
  mostActive: { color: PieceColor; piece: PieceType; square: string; moves: number } | null;
  trappedPieces: { color: PieceColor; piece: PieceType; square: string }[];
}

const PIECE_ORDER: { type: PieceType; label: string }[] = [
  { type: 'p', label: 'Pawns' },
  { type: 'n', label: 'Knights' },
  { type: 'b', label: 'Bishops' },
  { type: 'r', label: 'Rooks' },
  { type: 'q', label: 'Queens' },
  { type: 'k', label: 'King' },
];

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export function getPieceDisplayName(p: PieceType): string {
  return PIECE_NAMES[p];
}

function legalMovesForSide(state: BoardState, side: PieceColor) {
  const clone: BoardState = { ...state, turn: side };
  try {
    return getLegalMoves(clone);
  } catch {
    return [];
  }
}

export function computePieceMobility(state: BoardState): MobilityReport {
  const wMoves = legalMovesForSide(state, 'w');
  const bMoves = legalMovesForSide(state, 'b');

  const countsW: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const countsB: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const perSquare = new Map<string, { color: PieceColor; piece: PieceType; square: string; moves: number }>();

  for (const m of wMoves) {
    countsW[m.piece] = (countsW[m.piece] || 0) + 1;
    if (m.from) {
      const sq = coordToSq(m.from[0], m.from[1]);
      const key = `w:${sq}`;
      const existing = perSquare.get(key);
      if (existing) existing.moves += 1;
      else perSquare.set(key, { color: 'w', piece: m.piece, square: sq, moves: 1 });
    }
  }
  for (const m of bMoves) {
    countsB[m.piece] = (countsB[m.piece] || 0) + 1;
    if (m.from) {
      const sq = coordToSq(m.from[0], m.from[1]);
      const key = `b:${sq}`;
      const existing = perSquare.get(key);
      if (existing) existing.moves += 1;
      else perSquare.set(key, { color: 'b', piece: m.piece, square: sq, moves: 1 });
    }
  }

  let mostActive: MobilityReport['mostActive'] = null;
  for (const entry of perSquare.values()) {
    if (!mostActive || entry.moves > mostActive.moves) {
      mostActive = entry;
    }
  }

  // Flag non-pawn, non-king pieces with zero legal moves
  const trappedPieces: MobilityReport['trappedPieces'] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pc = state.board[r]?.[c];
      if (!pc || pc.type === 'p' || pc.type === 'k') continue;
      const sq = coordToSq(r, c);
      const key = `${pc.color}:${sq}`;
      if (!perSquare.has(key)) {
        trappedPieces.push({ color: pc.color, piece: pc.type, square: sq });
      }
    }
  }

  return {
    whiteTotal: wMoves.length,
    blackTotal: bMoves.length,
    byPiece: PIECE_ORDER.map((item) => ({
      piece: item.type,
      label: item.label,
      whiteMoves: countsW[item.type],
      blackMoves: countsB[item.type],
    })),
    mostActive,
    trappedPieces,
  };
}

export interface SnapshotComparison {
  materialDeltaA: number;
  materialDeltaB: number;
  mobilityA: { w: number; b: number };
  mobilityB: { w: number; b: number };
  pieceCountA: number;
  pieceCountB: number;
  changedSquares: string[];
}

export function compareSnapshots(a: PositionSnapshot, b: PositionSnapshot): SnapshotComparison {
  const stA = parseFen(a.fen, a.variant);
  const stB = parseFen(b.fen, b.variant);
  const matA = computeMaterialSummary(stA);
  const matB = computeMaterialSummary(stB);
  const mobA = computePieceMobility(stA);
  const mobB = computePieceMobility(stB);

  let pieceCountA = 0;
  let pieceCountB = 0;
  const changedSquares: string[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pA = stA.board[r]?.[c];
      const pB = stB.board[r]?.[c];
      if (pA) pieceCountA += 1;
      if (pB) pieceCountB += 1;
      const idA = pA ? `${pA.color}${pA.type}` : '';
      const idB = pB ? `${pB.color}${pB.type}` : '';
      if (idA !== idB) changedSquares.push(coordToSq(r, c));
    }
  }

  return {
    materialDeltaA: matA.advantage,
    materialDeltaB: matB.advantage,
    mobilityA: { w: mobA.whiteTotal, b: mobA.blackTotal },
    mobilityB: { w: mobB.whiteTotal, b: mobB.blackTotal },
    pieceCountA,
    pieceCountB,
    changedSquares,
  };
}
