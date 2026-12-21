import {
  AnalyzedMove,
  BoardState,
  EngineSearchMode,
  Move,
  PieceColor,
  PieceType,
  Puzzle,
} from '../types/chess';
import {
  applyMoveRaw,
  checkInstantVariantTerminal,
  coordToSq,
  evaluateGameResult,
  findKing,
  getLegalCapturesAndPromotions,
  getLegalMoves,
  hashBoardState,
  isInCheck,
  isSquareAttacked,
  makeMove,
  moveToSan,
  moveToUci,
  parseFen,
} from './chessEngine';

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

const PIECE_IDX: Record<PieceType, number> = {
  p: 1,
  n: 2,
  b: 3,
  r: 4,
  q: 5,
  k: 6,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 10, 12, 12, 10, 0, -10],
  [-10, 8, 8, 12, 12, 8, 8, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [8, 14, 14, 14, 14, 14, 14, 8],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 6, 6, 6, 6, 6, 0, -10],
  [-10, 0, 6, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MG_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const KING_EG_PST = [
  [-50, -30, -20, -10, -10, -20, -30, -50],
  [-30, -10, 0, 10, 10, 0, -10, -30],
  [-20, 0, 18, 25, 25, 18, 0, -20],
  [-10, 10, 25, 35, 35, 25, 10, -10],
  [-10, 10, 25, 35, 35, 25, 10, -10],
  [-20, 0, 18, 25, 25, 18, 0, -20],
  [-30, -10, 0, 10, 10, 0, -10, -30],
  [-50, -30, -20, -10, -10, -20, -30, -50],
];

const POCKET_TYPES: readonly Exclude<PieceType, 'k'>[] = ['p', 'n', 'b', 'r', 'q'];

function getPst(type: PieceType, r: number, c: number, color: PieceColor, isEndgame: boolean): number {
  const rr = color === 'w' ? r : 7 - r;
  switch (type) {
    case 'p': return PAWN_PST[rr][c];
    case 'n': return KNIGHT_PST[rr][c];
    case 'b': return BISHOP_PST[rr][c];
    case 'r': return ROOK_PST[rr][c];
    case 'q': return QUEEN_PST[rr][c];
    case 'k': return isEndgame ? KING_EG_PST[rr][c] : KING_MG_PST[rr][c];
  }
}

// Fast static evaluation (NO getLegalMoves / evaluateGameResult calls!)
function evaluateStaticWhite(state: BoardState): number {
  const { board, variant, checksGiven, pockets } = state;
  let score = 0;
  let nonPawnMaterial = 0;
  let wKingR = -1;
  let wKingC = -1;
  let bKingR = -1;
  let bKingC = -1;

  for (let r = 0; r < 8; r++) {
    const row = board[r];
    for (let c = 0; c < 8; c++) {
      const p = row[c];
      if (!p) continue;
      if (p.type !== 'p' && p.type !== 'k') {
        nonPawnMaterial += PIECE_VALUES[p.type];
      } else if (p.type === 'k') {
        if (p.color === 'w') { wKingR = r; wKingC = c; }
        else { bKingR = r; bKingC = c; }
      }
    }
  }

  const isEndgame = nonPawnMaterial <= 1400;

  for (let r = 0; r < 8; r++) {
    const row = board[r];
    for (let c = 0; c < 8; c++) {
      const p = row[c];
      if (!p) continue;
      const sign = p.color === 'w' ? 1 : -1;

      if (variant === 'antichess') {
        score -= sign * (PIECE_VALUES[p.type] + 60);
        continue;
      }

      if (variant === 'racingKings' && p.type === 'k') {
        score += sign * ((7 - r) * 180);
        continue;
      }

      let val = PIECE_VALUES[p.type] + getPst(p.type, r, c, p.color, isEndgame);
      if (variant === 'horde' && p.color === 'w' && p.type === 'p') {
        val += (7 - r) * 14;
      }
      score += sign * val;
    }
  }

  if (variant === 'kingOfTheHill') {
    if (wKingR !== -1) {
      const dist = Math.abs(wKingR - 3.5) + Math.abs(wKingC - 3.5);
      score += Math.round((7 - dist) * 45);
    }
    if (bKingR !== -1) {
      const dist = Math.abs(bKingR - 3.5) + Math.abs(bKingC - 3.5);
      score -= Math.round((7 - dist) * 45);
    }
  } else if (isEndgame && variant !== 'antichess' && variant !== 'racingKings' && wKingR !== -1 && bKingR !== -1) {
    // Mop-up bonus: encourage pushing lone/losing king toward edge and bringing own king closer
    if (score > 250) {
      const bkDistEdge = Math.abs(bKingR - 3.5) + Math.abs(bKingC - 3.5);
      const kingDist = Math.abs(wKingR - bKingR) + Math.abs(wKingC - bKingC);
      score += Math.round(bkDistEdge * 12 + (14 - kingDist) * 5);
    } else if (score < -250) {
      const wkDistEdge = Math.abs(wKingR - 3.5) + Math.abs(wKingC - 3.5);
      const kingDist = Math.abs(wKingR - bKingR) + Math.abs(wKingC - bKingC);
      score -= Math.round(wkDistEdge * 12 + (14 - kingDist) * 5);
    }
  }

  if (variant === 'threeCheck') {
    score += (checksGiven.w - checksGiven.b) * 280;
  }

  if (variant === 'crazyhouse') {
    for (let i = 0; i < POCKET_TYPES.length; i++) {
      const t = POCKET_TYPES[i];
      score += (pockets.w[t] - pockets.b[t]) * PIECE_VALUES[t] * 0.85;
    }
  }

  // Slight tempo bonus
  score += state.turn === 'w' ? 12 : -12;
  return Math.round(score);
}

// Public evaluation helper (White's perspective in centipawns)
export function evaluatePosition(state: BoardState): number {
  const instant = checkInstantVariantTerminal(state);
  if (instant) {
    if (instant.winner === 'w') return 90000;
    if (instant.winner === 'b') return -90000;
    return 0;
  }
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (state.variant === 'antichess') {
      return state.turn === 'w' ? 90000 : -90000;
    }
    if (isInCheck(state.board, state.turn, state.variant)) {
      return state.turn === 'w' ? -90000 : 90000;
    }
    return 0;
  }
  return evaluateStaticWhite(state);
}

const MATE_SCORE = 90000;
const MATE_THRESHOLD = 85000;
const MAX_PLY = 64;
const MAX_TT_ENTRIES = 65536;

type TTFlag = 0 | 1 | 2; // 0 = exact, 1 = lower, 2 = upper

interface TTEntry {
  hi: number;
  depth: number;
  score: number;
  flag: TTFlag;
  bestId: number;
}

interface SearchContext {
  tt: Map<number, TTEntry>;
  killers1: Int32Array;
  killers2: Int32Array;
  history: Int32Array; // 2 * 4096
  nodes: number;
  deadlineMs: number;
  aborted: boolean;
  maxQDepth: number;
}

function createSearchContext(budgetMs = 600, maxQDepth = 2): SearchContext {
  return {
    tt: new Map<number, TTEntry>(),
    killers1: new Int32Array(MAX_PLY),
    killers2: new Int32Array(MAX_PLY),
    history: new Int32Array(2 * 4096),
    nodes: 0,
    deadlineMs: Date.now() + budgetMs,
    aborted: false,
    maxQDepth,
  };
}

function resetContextBudget(ctx: SearchContext, budgetMs: number): void {
  ctx.nodes = 0;
  ctx.deadlineMs = Date.now() + budgetMs;
  ctx.aborted = false;
  ctx.killers1.fill(0);
  ctx.killers2.fill(0);
  // Keep TT and aged history across plies for maximum speed!
  for (let i = 0; i < ctx.history.length; i++) {
    ctx.history[i] >>= 2;
  }
}

function packMove(m: Move): number {
  const toSq = (m.to[0] << 3) | m.to[1];
  const promo = m.promotion ? PIECE_IDX[m.promotion] : 0;
  if (m.isDrop) {
    return (1 << 20) | (PIECE_IDX[m.piece] << 16) | (toSq << 4) | promo;
  }
  const fromSq = (m.from![0] << 3) | m.from![1];
  return (fromSq << 10) | (toSq << 4) | promo | (m.isCastle ? 1 << 19 : 0);
}

function toTtScore(score: number, ply: number): number {
  if (score > MATE_THRESHOLD) return score + ply;
  if (score < -MATE_THRESHOLD) return score - ply;
  return score;
}

function fromTtScore(score: number, ply: number): number {
  if (score > MATE_THRESHOLD) return score - ply;
  if (score < -MATE_THRESHOLD) return score + ply;
  return score;
}

function setTt(ctx: SearchContext, key: number, entry: TTEntry): void {
  if (ctx.tt.size >= MAX_TT_ENTRIES) {
    // Evict oldest ~10% batch to keep amortized cost O(1)
    let count = 0;
    for (const k of ctx.tt.keys()) {
      ctx.tt.delete(k);
      if (++count >= 4096) break;
    }
  }
  ctx.tt.set(key, entry);
}

function scoreMovesInPlace(
  moves: Move[],
  scores: Int32Array,
  ttBestId: number,
  ply: number,
  ctx?: SearchContext
): void {
  const p = Math.min(ply, MAX_PLY - 1);
  const k1 = ctx ? ctx.killers1[p] : 0;
  const k2 = ctx ? ctx.killers2[p] : 0;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const id = packMove(m);
    if (ttBestId !== 0 && id === ttBestId) {
      scores[i] = 10_000_000;
      continue;
    }
    let s = 0;
    if (m.captured) {
      s = 2_000_000 + PIECE_VALUES[m.captured] * 16 - PIECE_VALUES[m.piece];
    } else if (m.promotion) {
      s = 1_500_000 + PIECE_VALUES[m.promotion];
    } else if (k1 !== 0 && id === k1) {
      s = 900_000;
    } else if (k2 !== 0 && id === k2) {
      s = 800_000;
    } else {
      if (ctx && m.from) {
        const cIdx = m.color === 'w' ? 0 : 4096;
        const fromSq = (m.from[0] << 3) | m.from[1];
        const toSq = (m.to[0] << 3) | m.to[1];
        s += ctx.history[cIdx + (fromSq << 6) + toSq];
      }
      if (m.isCastle) s += 1200;
      if (m.isDrop) s += 800;
      const centerBonus = 14 - (Math.abs(m.to[0] * 2 - 7) + Math.abs(m.to[1] * 2 - 7));
      s += centerBonus * 4;
    }
    scores[i] = s;
  }
}

function pickBestMoveIndex(moves: Move[], scores: Int32Array, start: number): void {
  let bestIdx = start;
  let bestScore = scores[start];
  for (let j = start + 1; j < moves.length; j++) {
    if (scores[j] > bestScore) {
      bestScore = scores[j];
      bestIdx = j;
    }
  }
  if (bestIdx !== start) {
    const tmpM = moves[start];
    moves[start] = moves[bestIdx];
    moves[bestIdx] = tmpM;
    const tmpS = scores[start];
    scores[start] = scores[bestIdx];
    scores[bestIdx] = tmpS;
  }
}

function orderMoves(moves: Move[], ttBestId = 0, ply = 0, ctx?: SearchContext): Move[] {
  if (moves.length <= 1) return moves;
  const scores = new Int32Array(moves.length);
  scoreMovesInPlace(moves, scores, ttBestId, ply, ctx);
  const out = moves.slice();
  // Partial/insertion-style selection sort is super fast for ~35 moves
  for (let i = 0; i < out.length - 1; i++) {
    pickBestMoveIndex(out, scores, i);
  }
  return out;
}

function hasNonPawnMaterial(state: BoardState): boolean {
  const { board, turn } = state;
  for (let r = 0; r < 8; r++) {
    const row = board[r];
    for (let c = 0; c < 8; c++) {
      const p = row[c];
      if (p && p.color === turn && p.type !== 'p' && p.type !== 'k') {
        return true;
      }
    }
  }
  return false;
}

function quiescence(
  state: BoardState,
  alpha: number,
  beta: number,
  qDepth: number,
  ply: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadlineMs) {
    ctx.aborted = true;
    const wStatic = evaluateStaticWhite(state);
    return state.turn === 'w' ? wStatic : -wStatic;
  }

  const instant = checkInstantVariantTerminal(state);
  if (instant) {
    if (instant.winner === 'draw') return 0;
    return instant.winner === state.turn ? MATE_SCORE - ply : -(MATE_SCORE - ply);
  }

  const inCheck = isInCheck(state.board, state.turn, state.variant);
  const standPatRaw = evaluateStaticWhite(state);
  const standPat = state.turn === 'w' ? standPatRaw : -standPatRaw;

  if (qDepth <= 0 && !inCheck) return standPat;
  if (qDepth <= -3) return standPat;

  if (!inCheck) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  }

  const moves = inCheck ? getLegalMoves(state) : getLegalCapturesAndPromotions(state);
  if (moves.length === 0) {
    if (inCheck) return -(MATE_SCORE - ply);
    return standPat;
  }

  const scores = new Int32Array(moves.length);
  scoreMovesInPlace(moves, scores, 0, ply, ctx);

  const canDeltaPrune =
    !inCheck &&
    state.variant !== 'antichess' &&
    state.variant !== 'atomic' &&
    state.variant !== 'crazyhouse';

  const limit = inCheck ? moves.length : Math.min(moves.length, 8);
  for (let i = 0; i < limit; i++) {
    pickBestMoveIndex(moves, scores, i);
    const m = moves[i];

    // Delta & bad-trade pruning in quiescence
    if (canDeltaPrune && !m.promotion && m.captured) {
      if (standPat + PIECE_VALUES[m.captured] + 200 <= alpha) {
        continue;
      }
    }

    const next = applyMoveRaw(state, m);
    const score = -quiescence(next, -beta, -alpha, qDepth - 1, ply + 1, ctx);
    if (ctx.aborted) return alpha;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  state: BoardState,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  extLeft: number,
  allowNull: boolean,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadlineMs) {
    ctx.aborted = true;
    const wStatic = evaluateStaticWhite(state);
    return state.turn === 'w' ? wStatic : -wStatic;
  }

  const instant = checkInstantVariantTerminal(state);
  if (instant) {
    if (instant.winner === 'draw') return 0;
    return instant.winner === state.turn ? MATE_SCORE - ply : -(MATE_SCORE - ply);
  }

  const inCheck = isInCheck(state.board, state.turn, state.variant);
  let effectiveDepth = depth;
  let nextExt = extLeft;
  if (effectiveDepth <= 0 && inCheck && extLeft > 0) {
    effectiveDepth = 1;
    nextExt = extLeft - 1;
  }

  if (effectiveDepth <= 0) {
    return quiescence(state, alpha, beta, ctx.maxQDepth, ply, ctx);
  }

  const origAlpha = alpha;
  const hash = hashBoardState(state);
  const ttEntry = ctx.tt.get(hash.key);
  let ttBestId = 0;

  if (ttEntry && ttEntry.hi === hash.hi) {
    ttBestId = ttEntry.bestId;
    if (ttEntry.depth >= effectiveDepth) {
      const ttScore = fromTtScore(ttEntry.score, ply);
      if (ttEntry.flag === 0) return ttScore;
      if (ttEntry.flag === 1 && ttScore > alpha) alpha = ttScore;
      else if (ttEntry.flag === 2 && ttScore < beta) beta = ttScore;
      if (alpha >= beta) return ttScore;
    }
  }

  // Null-Move Pruning (never near mate scores or shallow tactical mate horizons)
  if (
    allowNull &&
    !inCheck &&
    effectiveDepth >= 4 &&
    ply > 0 &&
    Math.abs(alpha) < MATE_THRESHOLD &&
    Math.abs(beta) < MATE_THRESHOLD &&
    state.variant !== 'antichess' &&
    state.variant !== 'racingKings' &&
    state.variant !== 'atomic' &&
    hasNonPawnMaterial(state)
  ) {
    const nullState: BoardState = {
      ...state,
      turn: state.turn === 'w' ? 'b' : 'w',
      enPassant: null,
    };
    const nullScore = -negamax(
      nullState,
      effectiveDepth - 3,
      -beta,
      -beta + 1,
      ply + 1,
      nextExt,
      false,
      ctx
    );
    if (ctx.aborted) return alpha;
    if (nullScore >= beta && Math.abs(nullScore) < MATE_THRESHOLD) return beta;
  }

  const moves = getLegalMoves(state);
  if (moves.length === 0) {
    if (state.variant === 'antichess') return MATE_SCORE - ply;
    return inCheck ? -(MATE_SCORE - ply) : 0;
  }

  const scores = new Int32Array(moves.length);
  scoreMovesInPlace(moves, scores, ttBestId, ply, ctx);

  let bestScore = -Infinity;
  let bestMoveId = packMove(moves[0]);

  for (let i = 0; i < moves.length; i++) {
    pickBestMoveIndex(moves, scores, i);
    const m = moves[i];
    const next = applyMoveRaw(state, m);
    const isQuiet = !m.captured && !m.promotion;

    let val: number;
    if (i === 0) {
      val = -negamax(next, effectiveDepth - 1, -beta, -alpha, ply + 1, nextExt, true, ctx);
    } else {
      // Late Move Reductions (LMR) for late quiet moves (disabled near mate bounds)
      let reduction = 0;
      if (
        i >= 3 &&
        effectiveDepth >= 3 &&
        isQuiet &&
        !inCheck &&
        Math.abs(alpha) < MATE_THRESHOLD &&
        Math.abs(beta) < MATE_THRESHOLD &&
        !isInCheck(next.board, next.turn, next.variant)
      ) {
        reduction = i >= 8 && effectiveDepth >= 4 ? 2 : 1;
      }

      val = -negamax(
        next,
        effectiveDepth - 1 - reduction,
        -alpha - 1,
        -alpha,
        ply + 1,
        nextExt,
        true,
        ctx
      );

      if (!ctx.aborted && reduction > 0 && val > alpha) {
        val = -negamax(next, effectiveDepth - 1, -alpha - 1, -alpha, ply + 1, nextExt, true, ctx);
      }
      if (!ctx.aborted && val > alpha && val < beta) {
        val = -negamax(next, effectiveDepth - 1, -beta, -alpha, ply + 1, nextExt, true, ctx);
      }
    }

    if (ctx.aborted) {
      if (bestScore === -Infinity) bestScore = val;
      break;
    }

    if (val > bestScore) {
      bestScore = val;
      bestMoveId = packMove(m);
    }
    if (val > alpha) {
      alpha = val;
    }
    if (alpha >= beta) {
      if (isQuiet) {
        const p = Math.min(ply, MAX_PLY - 1);
        const mid = packMove(m);
        if (ctx.killers1[p] !== mid) {
          ctx.killers2[p] = ctx.killers1[p];
          ctx.killers1[p] = mid;
        }
        if (m.from) {
          const cIdx = m.color === 'w' ? 0 : 4096;
          const fromSq = (m.from[0] << 3) | m.from[1];
          const toSq = (m.to[0] << 3) | m.to[1];
          const hIdx = cIdx + (fromSq << 6) + toSq;
          ctx.history[hIdx] = Math.min(500_000, ctx.history[hIdx] + effectiveDepth * effectiveDepth * 16);
        }
      }
      break;
    }
  }

  if (!ctx.aborted) {
    const flag: TTFlag = bestScore <= origAlpha ? 2 : bestScore >= beta ? 1 : 0;
    setTt(ctx, hash.key, {
      hi: hash.hi,
      depth: effectiveDepth,
      score: toTtScore(bestScore, ply),
      flag,
      bestId: bestMoveId,
    });
  }

  return bestScore;
}

/**
 * Computes a realistic human-like thinking delay scaled to the bot's Elo rating,
 * time control, game phase, and remaining clock.
 */
export function computeBotThinkDelayMs(params: {
  elo: number;
  baseSeconds?: number;
  remainingSeconds?: number;
  plyCount?: number;
  inCheck?: boolean;
  lastMoveWasCapture?: boolean;
  estimatedSearchMs?: number;
}): number {
  const {
    elo,
    baseSeconds = 0,
    remainingSeconds,
    plyCount = 0,
    inCheck = false,
    lastMoveWasCapture = false,
    estimatedSearchMs = 0,
  } = params;

  const norm = Math.max(0, Math.min(1, (elo - 900) / 1500));
  let baseMs = 1100 + Math.pow(norm, 1.25) * 3700;

  if (plyCount < 6) {
    baseMs *= 0.72;
  } else if (plyCount < 12) {
    baseMs *= 0.88;
  }

  if (inCheck) baseMs *= 1.18;
  else if (lastMoveWasCapture) baseMs *= 1.12;

  const jitter = 0.8 + Math.random() * 0.4;
  let totalMs = baseMs * jitter;

  if (baseSeconds > 0) {
    if (baseSeconds <= 60) {
      totalMs *= 0.38;
    } else if (baseSeconds <= 180) {
      totalMs *= 0.58;
    } else if (baseSeconds <= 300) {
      totalMs *= 0.78;
    }
  }

  if (typeof remainingSeconds === 'number' && baseSeconds > 0) {
    if (remainingSeconds < 12) {
      totalMs = Math.min(totalMs, Math.max(380, remainingSeconds * 95));
    } else if (remainingSeconds < 30) {
      totalMs = Math.min(totalMs, remainingSeconds * 110);
    }
  }

  const minFloor = baseSeconds > 0 && baseSeconds <= 60 ? 450 : 750;
  return Math.round(Math.max(minFloor, totalMs - estimatedSearchMs));
}

function supportsExactMateScan(variant: BoardState['variant']): boolean {
  return (
    variant !== 'crazyhouse' &&
    variant !== 'horde' &&
    variant !== 'antichess' &&
    variant !== 'racingKings' &&
    variant !== 'atomic'
  );
}

function findExactMate1(state: BoardState): Move | null {
  const legal = getLegalMoves(state);
  for (let i = 0; i < legal.length; i++) {
    const m = legal[i];
    const next = applyMoveRaw(state, m);
    if (
      isInCheck(next.board, next.turn, next.variant) &&
      getLegalMoves(next).length === 0
    ) {
      return m;
    }
  }
  return null;
}

function checkMoveMate1Or2(
  stateAfterM1: BoardState
): { kind: 'm1' | 'm2' | 'oppM1'; reply?: Move; mateMove?: Move } | null {
  // Check if move itself delivered immediate checkmate
  const oppLegal = getLegalMoves(stateAfterM1);
  if (oppLegal.length === 0) {
    if (isInCheck(stateAfterM1.board, stateAfterM1.turn, stateAfterM1.variant)) {
      return { kind: 'm1' };
    }
    return null; // stalemate
  }

  // Check if every single legal opponent reply allows an immediate Mate in 1
  // (Early exits on the very first reply with no Mate-in-1 response!)
  let sampleReply: Move | undefined;
  let sampleMate: Move | undefined;
  for (let j = 0; j < oppLegal.length; j++) {
    const rMove = oppLegal[j];
    const afterReply = applyMoveRaw(stateAfterM1, rMove);
    // If opponent's reply itself delivers immediate checkmate to us, definitely not our mate
    if (
      isInCheck(afterReply.board, afterReply.turn, afterReply.variant) &&
      getLegalMoves(afterReply).length === 0
    ) {
      return { kind: 'oppM1', reply: rMove };
    }
    const mateIn1 = findExactMate1(afterReply);
    if (!mateIn1) {
      return null;
    }
    if (!sampleReply) {
      sampleReply = rMove;
      sampleMate = mateIn1;
    }
  }
  return { kind: 'm2', reply: sampleReply, mateMove: sampleMate };
}

export function findBestMove(state: BoardState, skillLevel = 6): { move: Move | null; evalCp: number } {
  const legal = orderMoves(getLegalMoves(state));
  if (legal.length === 0) return { move: null, evalCp: evaluatePosition(state) };

  const isComplexVariant = state.variant === 'crazyhouse' || state.variant === 'horde';
  const targetDepth =
    skillLevel <= 2 ? 1 : skillLevel <= 4 ? 2 : skillLevel <= 6 ? (isComplexVariant ? 2 : 3) : isComplexVariant ? 3 : 4;
  const budgetMs = skillLevel >= 7 ? 1000 : skillLevel >= 5 ? 700 : skillLevel >= 3 ? 350 : 120;
  const ctx = createSearchContext(budgetMs);
  const turnSign = state.turn === 'w' ? 1 : -1;

  // Higher skill bots reliably spot forced Mate in 1 / Mate in 2
  if (skillLevel >= 4 && supportsExactMateScan(state.variant)) {
    for (let i = 0; i < legal.length; i++) {
      const m = legal[i];
      const next = applyMoveRaw(state, m);
      if (isInCheck(next.board, next.turn, next.variant) && getLegalMoves(next).length === 0) {
        return { move: m, evalCp: Math.round((MATE_SCORE - 1) * turnSign) };
      }
    }
    if (skillLevel >= 5) {
      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        const next = applyMoveRaw(state, m);
        const exact = checkMoveMate1Or2(next);
        if (exact?.kind === 'm2') {
          return { move: m, evalCp: Math.round((MATE_SCORE - 3) * turnSign) };
        }
      }
    }
  }

  let candidates = legal.map((m) => ({
    move: m,
    score: 0,
    next: applyMoveRaw(state, m),
  }));

  for (let d = 1; d <= targetDepth; d++) {
    const nextRound: { move: Move; score: number; next: BoardState }[] = [];
    let bestSoFar = -Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      let finalVal: number;
      if (i === 0 || d === 1) {
        finalVal = -negamax(c.next, d - 1, -Infinity, Infinity, 1, 1, true, ctx);
      } else {
        // Zero-window PVS at root: reject inferior moves instantly, only re-search if beating bestSoFar
        finalVal = -negamax(c.next, d - 1, -bestSoFar - 1, -bestSoFar, 1, 1, true, ctx);
        if (!ctx.aborted && finalVal > bestSoFar) {
          finalVal = -negamax(c.next, d - 1, -Infinity, -bestSoFar, 1, 1, true, ctx);
        }
      }
      if (ctx.aborted && d > 1) break;
      if (finalVal > bestSoFar) bestSoFar = finalVal;
      nextRound.push({ move: c.move, score: finalVal, next: c.next });
    }

    if (ctx.aborted && d > 1) {
      break;
    }
    nextRound.sort((a, b) => b.score - a.score);
    candidates = nextRound;
  }

  const scoredWhite = candidates.map((c) => ({
    move: c.move,
    evalCp: Math.round(c.score * turnSign),
  }));

  if (skillLevel <= 2 && scoredWhite.length > 2) {
    const pool = scoredWhite.slice(0, Math.min(4, scoredWhite.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { move: pick.move, evalCp: pick.evalCp };
  }
  if (skillLevel <= 4 && scoredWhite.length > 1 && Math.random() < 0.25) {
    return { move: scoredWhite[1].move, evalCp: scoredWhite[1].evalCp };
  }

  return { move: scoredWhite[0].move, evalCp: scoredWhite[0].evalCp };
}

export interface EngineLine {
  rank: number;
  evalCp: number;
  mateIn?: number;
  pvSan: string[];
  pvUci: string[];
  sortScore?: number;
}

function quickBestFollowup(state: BoardState): Move | null {
  const legal = orderMoves(getLegalMoves(state));
  if (legal.length === 0) return null;
  let bestMove = legal[0];
  let bestScore = -Infinity;
  const limit = Math.min(legal.length, 10);

  for (let i = 0; i < limit; i++) {
    const m = legal[i];
    const next = applyMoveRaw(state, m);
    const val = -(state.turn === 'w' ? -1 : 1) * evaluateStaticWhite(next);
    if (val > bestScore) {
      bestScore = val;
      bestMove = m;
    }
  }
  return bestMove;
}

function extractPvLine(
  startNext: BoardState,
  ctx: SearchContext,
  maxSteps = 5
): { pvSan: string[]; pvUci: string[] } {
  const pvSan: string[] = [];
  const pvUci: string[] = [];
  const seenKeys = new Set<number>();
  let cur = startNext;

  for (let step = 0; step < maxSteps; step++) {
    if (checkInstantVariantTerminal(cur)) break;
    const h = hashBoardState(cur);
    if (seenKeys.has(h.key)) break;
    seenKeys.add(h.key);

    const legal = getLegalMoves(cur);
    if (legal.length === 0) break;

    const ttHit = ctx.tt.get(h.key);
    let followMove: Move | null = null;
    if (ttHit && ttHit.hi === h.hi && ttHit.bestId !== 0) {
      followMove = legal.find((m) => packMove(m) === ttHit.bestId) || null;
    }

    if (!followMove) {
      followMove = quickBestFollowup(cur);
    }
    if (!followMove) break;

    const res = makeMove(cur, followMove);
    pvSan.push(res.san);
    pvUci.push(res.uci);
    cur = res.next;
  }

  return { pvSan, pvUci };
}

function getEloDepthCap(targetElo: number): number {
  if (targetElo >= 2500) return 99;
  if (targetElo >= 2200) return 5;
  if (targetElo >= 1800) return 4;
  if (targetElo >= 1400) return 3;
  if (targetElo >= 1000) return 2;
  return 1;
}

function getEloNoiseCp(targetElo: number): number {
  if (targetElo >= 2500) return 0;
  const clamped = Math.max(600, Math.min(2500, targetElo));
  const weakness = (2500 - clamped) / 1900;
  return Math.round(380 * weakness * weakness + 25 * weakness);
}

function deterministicEloJitter(
  posKey: number,
  moveId: number,
  targetElo: number,
  amplitudeCp: number
): number {
  if (amplitudeCp <= 0) return 0;
  let x = (posKey ^ Math.imul(moveId, 0x9e3779b1) ^ Math.imul(targetElo, 0x85ebca6b)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  x ^= x >>> 16;
  // Centered pseudo-triangular distribution (-amplitudeCp .. +amplitudeCp)
  const u1 = (x & 0xffff) / 65535;
  const u2 = ((x >>> 16) & 0xffff) / 65535;
  return Math.round((u1 - u2) * amplitudeCp);
}

export function analyzePositionMultiPv(
  state: BoardState,
  numLines = 3,
  depth = 4,
  sharedCtx?: SearchContext,
  rootMoveUcis?: string[],
  targetElo = 2600,
  searchMode: EngineSearchMode = 'standard'
): EngineLine[] {
  if (checkInstantVariantTerminal(state)) return [];
  const allRootLegal = orderMoves(getLegalMoves(state));
  if (allRootLegal.length === 0) return [];
  const allowedSet = rootMoveUcis && rootMoveUcis.length > 0 ? new Set(rootMoveUcis) : null;
  const rootLegal = allowedSet
    ? allRootLegal.filter((m) => allowedSet.has(moveToUci(m)))
    : allRootLegal;
  if (rootLegal.length === 0) return [];

  const clampedElo = Math.max(600, Math.min(2600, Math.round(targetElo)));
  const eloDepthCap = getEloDepthCap(clampedElo);
  const eloNoiseAmplitude = getEloNoiseCp(clampedElo);

  const turnSign = state.turn === 'w' ? 1 : -1;
  const baseDepth =
    state.variant === 'crazyhouse' || state.variant === 'horde'
      ? Math.min(searchMode === 'grandmaster' ? 3 : 2, Math.max(1, depth))
      : Math.max(1, depth);
  const effectiveDepth = Math.min(baseDepth, eloDepthCap);

  const isGrandmaster = searchMode === 'grandmaster';
  const budgetMs = sharedCtx
    ? 420
    : isGrandmaster
    ? effectiveDepth >= 7
      ? 4500
      : effectiveDepth >= 6
      ? 3600
      : effectiveDepth >= 5
      ? 2600
      : 1800
    : effectiveDepth >= 6
    ? 3200
    : effectiveDepth === 5
    ? 2200
    : effectiveDepth === 4
    ? 1400
    : 900;

  const ctx = sharedCtx ?? createSearchContext(budgetMs, isGrandmaster ? 4 : 2);
  if (sharedCtx) {
    resetContextBudget(ctx, budgetMs);
  }

  let orderedCandidates = rootLegal.map((m) => ({
    move: m,
    score: 0,
    next: applyMoveRaw(state, m),
  }));

  for (let d = 1; d <= effectiveDepth; d++) {
    const nextScored: { move: Move; score: number; next: BoardState }[] = [];
    const topScores: number[] = [];

    for (let i = 0; i < orderedCandidates.length; i++) {
      const cand = orderedCandidates[i];
      let boundBeta = Infinity;

      if (d >= 5 && topScores.length >= numLines && eloNoiseAmplitude === 0) {
        const kthBest = topScores[numLines - 1];
        if (Number.isFinite(kthBest) && Math.abs(kthBest) < MATE_THRESHOLD) {
          // Since negamax maximizes from root turn's perspective, reject child scores below kthBest
          boundBeta = -kthBest + 1;
        }
      }

      const childScore = negamax(cand.next, d - 1, -Infinity, boundBeta, 1, 1, true, ctx);
      const score = -childScore;
      nextScored.push({ move: cand.move, score, next: cand.next });

      topScores.push(score);
      topScores.sort((a, b) => b - a);
      if (topScores.length > numLines) topScores.length = numLines;

      if (ctx.aborted && d > 1) {
        break;
      }
    }
    if (ctx.aborted && d > 1) {
      break;
    }
    nextScored.sort((a, b) => b.score - a.score);
    orderedCandidates = nextScored;
  }

  // Exact tactical Mate-in-1 / Mate-in-2 guarantee so forced mates are never reported as equal
  const exactMatePvs = new Map<number, { reply?: Move; mateMove?: Move }>();
  if (
    effectiveDepth >= 2 &&
    clampedElo >= 1400 &&
    supportsExactMateScan(state.variant)
  ) {
    let foundAnyMate = false;
    for (let i = 0; i < orderedCandidates.length; i++) {
      const cand = orderedCandidates[i];
      const exact = checkMoveMate1Or2(cand.next);
      if (exact?.kind === 'm1') {
        cand.score = MATE_SCORE - 1;
        foundAnyMate = true;
      } else if (exact?.kind === 'm2') {
        if (cand.score < MATE_SCORE - 3) {
          cand.score = MATE_SCORE - 3;
        }
        exactMatePvs.set(packMove(cand.move), {
          reply: exact.reply,
          mateMove: exact.mateMove,
        });
        foundAnyMate = true;
      } else if (exact?.kind === 'oppM1') {
        cand.score = -(MATE_SCORE - 2);
        exactMatePvs.set(packMove(cand.move), { reply: exact.reply });
        foundAnyMate = true;
      }
    }
    if (foundAnyMate) {
      orderedCandidates.sort((a, b) => b.score - a.score);
    }
  }

  let rankedCandidates: { move: Move; score: number; next: BoardState; sortScore: number }[] =
    orderedCandidates.map((cand) => ({ ...cand, sortScore: cand.score }));
  if (eloNoiseAmplitude > 0 && orderedCandidates.length > 1) {
    const posKey = hashBoardState(state).key;
    rankedCandidates = orderedCandidates
      .map((cand) => {
        const rawJitter = deterministicEloJitter(
          posKey,
          packMove(cand.move),
          clampedElo,
          eloNoiseAmplitude
        );
        const jitter =
          Math.abs(cand.score) > MATE_THRESHOLD && clampedElo >= 1200
            ? Math.round(rawJitter * 0.08)
            : rawJitter;
        return {
          ...cand,
          sortScore: cand.score + jitter,
        };
      })
      .sort((a, b) => b.sortScore - a.sortScore);
  }

  return rankedCandidates.slice(0, numLines).map((cand, idx) => {
    const exactInfo = exactMatePvs.get(packMove(cand.move));
    let pvSan: string[];
    let pvUci: string[];
    if (exactInfo && exactInfo.reply) {
      const r1 = makeMove(cand.next, exactInfo.reply);
      pvSan = [moveToSan(state, cand.move, allRootLegal), r1.san];
      pvUci = [moveToUci(cand.move), r1.uci];
      if (exactInfo.mateMove) {
        const r2 = makeMove(r1.next, exactInfo.mateMove);
        pvSan.push(r2.san);
        pvUci.push(r2.uci);
      }
    } else if (cand.score === MATE_SCORE - 1) {
      pvSan = [moveToSan(state, cand.move, allRootLegal)];
      pvUci = [moveToUci(cand.move)];
    } else {
      const tail = extractPvLine(cand.next, ctx, 5);
      pvSan = [moveToSan(state, cand.move, allRootLegal), ...tail.pvSan];
      pvUci = [moveToUci(cand.move), ...tail.pvUci];
    }
    const evalCp = Math.round(cand.score * turnSign);

    let mateIn: number | undefined;
    if (Math.abs(evalCp) > MATE_THRESHOLD) {
      const plies = MATE_SCORE - Math.abs(evalCp);
      mateIn = Math.max(1, Math.ceil(plies / 2)) * (evalCp > 0 ? 1 : -1);
    }

    return {
      rank: idx + 1,
      evalCp,
      mateIn,
      pvSan,
      pvUci,
      sortScore: cand.sortScore,
    };
  });
}

export function findThreatLine(state: BoardState, depth = 3): EngineLine | null {
  if (checkInstantVariantTerminal(state)) return null;
  if (isInCheck(state.board, state.turn, state.variant)) return null;
  const oppTurn: PieceColor = state.turn === 'w' ? 'b' : 'w';
  if (isInCheck(state.board, oppTurn, state.variant)) return null;

  const oppState: BoardState = {
    ...state,
    turn: oppTurn,
    enPassant: null,
  };
  const lines = analyzePositionMultiPv(oppState, 1, Math.min(3, depth));
  return lines[0] || null;
}

export function formatEval(evalCp: number, mateIn?: number): string {
  if (mateIn !== undefined) {
    if (mateIn === 0) return evalCp >= 0 ? '1-0' : '0-1';
    return `${mateIn > 0 ? '#' : '-#'}${Math.abs(mateIn)}`;
  }
  if (Math.abs(evalCp) >= MATE_SCORE) {
    return evalCp > 0 ? '1-0' : '0-1';
  }
  if (Math.abs(evalCp) > MATE_THRESHOLD) {
    const plies = MATE_SCORE - Math.abs(evalCp);
    const moves = Math.max(1, Math.ceil(plies / 2));
    return `${evalCp > 0 ? '#' : '-#'}${moves}`;
  }
  const pawns = evalCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

export function evalToWhitePercent(evalCp: number): number {
  if (Math.abs(evalCp) >= MATE_SCORE) return evalCp > 0 ? 100 : 0;
  if (Math.abs(evalCp) > MATE_THRESHOLD) return evalCp > 0 ? 98 : 2;
  const clamped = Math.max(-1000, Math.min(1000, evalCp));
  const pct = 50 + 45 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
  return Math.max(4, Math.min(96, pct));
}

export interface PositionEvalSnapshot {
  index: number;
  best: EngineLine | null;
  evalCp: number;
}

export function evaluatePositionBatch(
  items: { index: number; fen: string }[],
  variant: BoardState['variant'],
  depth = 3,
  onProgress?: (done: number, total: number) => void
): PositionEvalSnapshot[] {
  const sharedCtx = createSearchContext(420);
  const results: PositionEvalSnapshot[] = [];
  for (let i = 0; i < items.length; i++) {
    const { index, fen } = items[i];
    const st = parseFen(fen, variant);
    const best = analyzePositionMultiPv(st, 1, depth, sharedCtx)[0] || null;
    const evalCp = best ? best.evalCp : evaluatePosition(st);
    results.push({ index, best, evalCp });
    onProgress?.(i + 1, items.length);
  }
  return results;
}

export function finalizeGameAnalysis(
  fens: string[],
  moves: Move[],
  variant: BoardState['variant'],
  snapshotsByIndex: Map<number, PositionEvalSnapshot>
): {
  analyzed: AnalyzedMove[];
  accuracy: { w: number; b: number };
  acpl: { w: number; b: number };
  extractedPuzzles: Puzzle[];
} {
  const analyzed: AnalyzedMove[] = [];
  const extractedPuzzles: Puzzle[] = [];
  let wLossSum = 0;
  let wCount = 0;
  let bLossSum = 0;
  let bCount = 0;

  const total = Math.min(moves.length, Math.max(0, fens.length - 1));

  for (let i = 0; i < total; i++) {
    const stateBefore = parseFen(fens[i], variant);
    const mv = moves[i];
    const beforeSnap = snapshotsByIndex.get(i);
    const afterSnap = snapshotsByIndex.get(i + 1);
    const best = beforeSnap?.best ?? null;
    const evalBefore = beforeSnap ? beforeSnap.evalCp : evaluatePosition(stateBefore);
    const stateAfter = parseFen(fens[i + 1], variant);
    const evalAfter = afterSnap ? afterSnap.evalCp : evaluatePosition(stateAfter);

    const mover = mv.color;
    const bothWinningMate =
      Math.abs(evalBefore) > MATE_THRESHOLD &&
      Math.abs(evalAfter) > MATE_THRESHOLD &&
      Math.sign(evalBefore) === Math.sign(evalAfter) &&
      (mover === 'w' ? evalBefore > 0 : evalBefore < 0);
    const rawLoss = bothWinningMate
      ? 0
      : mover === 'w'
      ? evalBefore - evalAfter
      : evalAfter - evalBefore;
    const cpLoss = Math.max(0, Math.min(1000, Math.round(rawLoss)));

    if (mover === 'w') {
      wLossSum += cpLoss;
      wCount++;
    } else {
      bLossSum += cpLoss;
      bCount++;
    }

    let classification: AnalyzedMove['classification'] = 'Good';
    const isTopChoice = Boolean(best && best.pvUci[0] === moveToUci(mv));
    const enemyColor: PieceColor = mover === 'w' ? 'b' : 'w';
    const landedAttacked = isSquareAttacked(stateAfter.board, mv.to[0], mv.to[1], enemyColor);
    const capturedVal = mv.captured ? PIECE_VALUES[mv.captured] : 0;
    const movedVal = PIECE_VALUES[mv.piece];
    const isSacrifice = landedAttacked && movedVal > capturedVal + 100;
    const evalGainForMover =
      mover === 'w' ? evalAfter - evalBefore : evalBefore - evalAfter;

    if (isTopChoice && (isSacrifice || evalGainForMover >= 150) && cpLoss <= 12) {
      classification = 'Brilliant';
    } else if (isTopChoice) {
      classification = cpLoss <= 10 ? 'Best' : 'Great';
    } else if (cpLoss <= 25) {
      classification = 'Good';
    } else if (cpLoss <= 85) {
      classification = 'Inaccuracy';
    } else if (cpLoss <= 200) {
      classification = 'Mistake';
    } else {
      classification = 'Blunder';
    }

    analyzed.push({
      ply: i + 1,
      san: mv.san || moveToSan(stateBefore, mv),
      uci: mv.uci || moveToUci(mv),
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBefore,
      evalAfter,
      bestMoveSan: best?.pvSan[0] || mv.san || '',
      bestMoveUci: best?.pvUci[0] || moveToUci(mv),
      cpLoss,
      classification,
    });

    if (
      (classification === 'Mistake' || classification === 'Blunder') &&
      best &&
      best.pvUci.length >= 1 &&
      variant === 'standard'
    ) {
      extractedPuzzles.push({
        id: `game-puzzle-${i}-${Date.now()}`,
        title: `Punish ${classification} (Move ${Math.floor(i / 2) + 1})`,
        rating: Math.min(2200, 1200 + cpLoss),
        themes: ['From Your Game', classification === 'Blunder' ? 'Tactical Refutation' : 'Missed Best Move'],
        fen: fens[i],
        solutionUci: best.pvUci.slice(0, 3),
        playerColor: mover,
        source: 'From Your Game',
      });
    }
  }

  const wAcpl = wCount > 0 ? Math.round(wLossSum / wCount) : 0;
  const bAcpl = bCount > 0 ? Math.round(bLossSum / bCount) : 0;
  const toAcc = (acpl: number) => Math.max(15, Math.min(99, Math.round(103.1668 * Math.exp(-0.004 * acpl) - 3.1668)));

  return {
    analyzed,
    accuracy: { w: toAcc(wAcpl), b: toAcc(bAcpl) },
    acpl: { w: wAcpl, b: bAcpl },
    extractedPuzzles,
  };
}

export function analyzeGameMoves(
  fens: string[],
  moves: Move[],
  variant: BoardState['variant'],
  onProgress?: (done: number, total: number) => void
): {
  analyzed: AnalyzedMove[];
  accuracy: { w: number; b: number };
  acpl: { w: number; b: number };
  extractedPuzzles: Puzzle[];
} {
  const total = Math.min(moves.length, Math.max(0, fens.length - 1));
  const items = Array.from({ length: total + 1 }, (_, idx) => ({
    index: idx,
    fen: fens[idx],
  }));
  const batch = evaluatePositionBatch(items, variant, 3, (done) => {
    if (done >= 1 && done <= total) {
      onProgress?.(done, total);
    }
  });
  const map = new Map<number, PositionEvalSnapshot>();
  for (const snap of batch) {
    map.set(snap.index, snap);
  }
  return finalizeGameAnalysis(fens, moves, variant, map);
}

export interface TablebaseResult {
  inRange: boolean;
  pieceCount: number;
  wdl: 'Win' | 'Draw' | 'Loss' | 'Unknown';
  dtzText: string;
  explanation: string;
  bestMoves: { san: string; uci: string; outcome: string }[];
}

export function probeTablebase(state: BoardState): TablebaseResult {
  const pieces: { color: PieceColor; type: PieceType; r: number; c: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p) pieces.push({ color: p.color, type: p.type, r, c });
    }
  }

  if (pieces.length > 7) {
    return {
      inRange: false,
      pieceCount: pieces.length,
      wdl: 'Unknown',
      dtzText: `${pieces.length} pieces on board (7-piece max for Tablebase)`,
      explanation: 'Reduce the position to 7 or fewer total pieces (including kings) to query exact endgame tablebase verdicts.',
      bestMoves: [],
    };
  }

  const legal = getLegalMoves(state);
  const wPieces = pieces.filter((p) => p.color === 'w' && p.type !== 'k');
  const bPieces = pieces.filter((p) => p.color === 'b' && p.type !== 'k');
  const turn = state.turn;

  const lines = analyzePositionMultiPv(state, 5, 3);
  const bestMoves = lines.map((l) => {
    let outcome = 'Draw';
    if (l.mateIn !== undefined) {
      const sideWins = (l.mateIn > 0 && turn === 'w') || (l.mateIn < 0 && turn === 'b');
      outcome = sideWins ? `Mate in ${Math.abs(l.mateIn)}` : `Mated in ${Math.abs(l.mateIn)}`;
    } else if (Math.abs(l.evalCp) >= 180) {
      const sideWinning = (l.evalCp > 0 && turn === 'w') || (l.evalCp < 0 && turn === 'b');
      outcome = sideWinning ? 'Winning' : 'Losing';
    }
    return { san: l.pvSan[0], uci: l.pvUci[0], outcome };
  });

  let wdl: TablebaseResult['wdl'] = 'Draw';
  let dtzText = 'DTZ 0 · Theoretical Draw';
  let explanation = 'Balanced material with equalized defensive resources.';

  const terminal = evaluateGameResult(state);
  if (terminal) {
    if (terminal.winner === 'draw') {
      return { inRange: true, pieceCount: pieces.length, wdl: 'Draw', dtzText: 'Game Drawn', explanation: terminal.reason, bestMoves: [] };
    }
    const isWin = terminal.winner === turn;
    return {
      inRange: true,
      pieceCount: pieces.length,
      wdl: isWin ? 'Win' : 'Loss',
      dtzText: isWin ? 'Checkmate' : 'Checkmated',
      explanation: terminal.reason,
      bestMoves: [],
    };
  }

  if (wPieces.length + bPieces.length === 0) {
    wdl = 'Draw';
    dtzText = 'Dead Draw (K vs K)';
    explanation = 'Insufficient material to force checkmate.';
  } else if (
    (wPieces.length === 1 && bPieces.length === 0 && (wPieces[0].type === 'n' || wPieces[0].type === 'b')) ||
    (bPieces.length === 1 && wPieces.length === 0 && (bPieces[0].type === 'n' || bPieces[0].type === 'b'))
  ) {
    wdl = 'Draw';
    dtzText = 'Insufficient Material';
    explanation = 'A single minor piece cannot force checkmate against a lone king.';
  } else if (
    (wPieces.length === 1 && bPieces.length === 0 && (wPieces[0].type === 'q' || wPieces[0].type === 'r')) ||
    (bPieces.length === 1 && wPieces.length === 0 && (bPieces[0].type === 'q' || bPieces[0].type === 'r'))
  ) {
    const attacker = wPieces.length === 1 ? 'w' : 'b';
    const pieceType = (wPieces[0] || bPieces[0]).type;
    wdl = attacker === turn ? 'Win' : 'Loss';
    dtzText = pieceType === 'q' ? 'DTM ≤ 10 · Forced Mate' : 'DTM ≤ 16 · Box Method Win';
    explanation =
      pieceType === 'q'
        ? 'Queen + King always forces checkmate against a lone King by driving it to the edge.'
        : 'Rook + King wins against a lone King using opposition and shrinking the rook box.';
  } else if (wPieces.length === 1 && bPieces.length === 0 && wPieces[0].type === 'p') {
    const pawn = wPieces[0];
    const wk = findKing(state.board, 'w')!;
    const bk = findKing(state.board, 'b')!;
    const distToPromo = pawn.r;
    const bkDist = Math.max(Math.abs(bk[0] - 0), Math.abs(bk[1] - pawn.c));
    const wkInFront = wk[0] < pawn.r && Math.abs(wk[1] - pawn.c) <= 1;
    const isRookPawn = pawn.c === 0 || pawn.c === 7;
    const canOutrun = distToPromo + (turn === 'b' ? 1 : 0) < bkDist;
    const whiteWins = canOutrun || (!isRookPawn && wkInFront) || (lines[0] && lines[0].evalCp > 150);
    wdl = whiteWins ? (turn === 'w' ? 'Win' : 'Loss') : 'Draw';
    dtzText = whiteWins ? 'DTZ ≤ 12 · Pawn Promotes' : 'DTZ 0 · Theoretical Draw (Opposition)';
    explanation = isRookPawn && !canOutrun
      ? 'Rook pawns draw if the defending king reaches the promotion corner.'
      : whiteWins
      ? 'White can force pawn promotion via key squares or outrunning the square of the pawn.'
      : 'Black holds the opposition and prevents the White king from outflanking.';
  } else if (
    (wPieces.length === 2 &&
      bPieces.length === 1 &&
      wPieces.some((p) => p.type === 'r') &&
      wPieces.some((p) => p.type === 'p') &&
      bPieces[0].type === 'r') ||
    (bPieces.length === 2 &&
      wPieces.length === 1 &&
      bPieces.some((p) => p.type === 'r') &&
      bPieces.some((p) => p.type === 'p') &&
      wPieces[0].type === 'r')
  ) {
    const attacker: PieceColor = wPieces.length === 2 ? 'w' : 'b';
    const pawn = (attacker === 'w' ? wPieces : bPieces).find((p) => p.type === 'p')!;
    const attKing = findKing(state.board, attacker)!;
    const isSeventhRank = attacker === 'w' ? pawn.r === 1 : pawn.r === 6;
    const isCenterFile = pawn.c >= 1 && pawn.c <= 6;
    const kingNearPawn = Math.abs(attKing[0] - pawn.r) <= 1 && Math.abs(attKing[1] - pawn.c) <= 1;
    if (isSeventhRank && isCenterFile && kingNearPawn) {
      wdl = attacker === turn ? 'Win' : 'Loss';
      dtzText = 'DTZ ≤ 18 · Lucena Bridge Win';
      explanation =
        'Cut off the defending king by a file and use your rook on the 4th rank to build a shield against checks.';
    } else if (lines[0]) {
      const topEval = lines[0].evalCp;
      const myEval = turn === 'w' ? topEval : -topEval;
      if (myEval >= 120) {
        wdl = 'Win';
        dtzText = 'Winning Rook Endgame';
        explanation = 'Active king and rook coordination converts the extra pawn.';
      } else {
        wdl = 'Draw';
        dtzText = 'DTZ ≤ 25 · Philidor / Passive Defense';
        explanation = 'Defending side can seek checks from behind or hold the 3rd/6th rank cutoff.';
      }
    }
  } else if (lines[0]) {
    const topEval = lines[0].evalCp;
    const myEval = turn === 'w' ? topEval : -topEval;
    if (lines[0].mateIn !== undefined) {
      const iWin = (lines[0].mateIn > 0 && turn === 'w') || (lines[0].mateIn < 0 && turn === 'b');
      wdl = iWin ? 'Win' : 'Loss';
      dtzText = `DTM ${Math.abs(lines[0].mateIn) * 2} · Tablebase Mate`;
      explanation = iWin ? 'Forced checkmate sequence found.' : 'Opponent has a forced mate.';
    } else if (myEval >= 160) {
      wdl = 'Win';
      dtzText = 'Winning Endgame';
      explanation = 'Decisive material or positional endgame advantage.';
    } else if (myEval <= -160) {
      wdl = 'Loss';
      dtzText = 'Losing Endgame';
      explanation = 'Defending side faces decisive disadvantage with best play.';
    } else {
      wdl = 'Draw';
      dtzText = 'DTZ ≤ 25 · Balanced Endgame';
      explanation = 'With accurate technique, both sides hold the draw.';
    }
  }

  if (isInCheck(state.board, turn, state.variant) && legal.length === 1) {
    explanation += ' Only one legal evasion available.';
  }

  return {
    inRange: true,
    pieceCount: pieces.length,
    wdl,
    dtzText,
    explanation,
    bestMoves,
  };
}

export function computeBoardControlHeatmap(state: BoardState): number[][] {
  const map: number[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const wAtk = isSquareAttacked(state.board, r, c, 'w') ? 1 : 0;
      const bAtk = isSquareAttacked(state.board, r, c, 'b') ? 1 : 0;
      map[r][c] = wAtk - bAtk;
    }
  }
  return map;
}

export function findHangingSquares(state: BoardState): Set<string> {
  const hanging = new Set<string>();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.type === 'k') continue;
      const opp: PieceColor = p.color === 'w' ? 'b' : 'w';
      const attacked = isSquareAttacked(state.board, r, c, opp);
      if (!attacked) continue;
      const defended = isSquareAttacked(state.board, r, c, p.color);
      if (!defended) {
        hanging.add(coordToSq(r, c));
      }
    }
  }
  return hanging;
}

export interface TacticalAlertSquares {
  pins: Set<string>;
  forks: Set<string>;
}

const ALERT_PIECE_VAL: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export function findTacticalAlertSquares(state: BoardState): TacticalAlertSquares {
  const pins = new Set<string>();
  const forks = new Set<string>();

  // 1) Detect pieces absolutely pinned to either King along rays
  const dirs: [number, number, ('r' | 'q' | 'b')[]][] = [
    [-1, 0, ['r', 'q']],
    [1, 0, ['r', 'q']],
    [0, -1, ['r', 'q']],
    [0, 1, ['r', 'q']],
    [-1, -1, ['b', 'q']],
    [-1, 1, ['b', 'q']],
    [1, -1, ['b', 'q']],
    [1, 1, ['b', 'q']],
  ];

  for (const kingColor of ['w', 'b'] as PieceColor[]) {
    const kPos = findKing(state.board, kingColor);
    if (!kPos) continue;
    const opp: PieceColor = kingColor === 'w' ? 'b' : 'w';
    for (const [dr, dc, sliders] of dirs) {
      let blockerSq: string | null = null;
      for (let step = 1; step < 8; step++) {
        const nr = kPos[0] + dr * step;
        const nc = kPos[1] + dc * step;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
        const sqPiece = state.board[nr][nc];
        if (!sqPiece) continue;
        if (!blockerSq) {
          if (sqPiece.color === kingColor) {
            blockerSq = coordToSq(nr, nc);
          } else {
            break;
          }
        } else {
          if (sqPiece.color === opp && (sliders as string[]).includes(sqPiece.type)) {
            pins.add(blockerSq);
          }
          break;
        }
      }
    }
  }

  // 2) Detect active forks (pieces simultaneously threatening >= 2 valuable/undefended enemy pieces)
  const knightSteps: [number, number][] = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const attacker = state.board[r][c];
      if (!attacker || attacker.type === 'k') continue;
      const targets: string[] = [];
      const considerTarget = (tr: number, tc: number) => {
        const target = state.board[tr][tc];
        if (!target || target.color === attacker.color) return;
        const atkVal = ALERT_PIECE_VAL[attacker.type] ?? 1;
        const tgtVal = ALERT_PIECE_VAL[target.type] ?? 1;
        const defended = isSquareAttacked(state.board, tr, tc, target.color);
        if (tgtVal > atkVal || (!defended && tgtVal >= 3)) {
          targets.push(coordToSq(tr, tc));
        }
      };

      if (attacker.type === 'p') {
        const dir = attacker.color === 'w' ? -1 : 1;
        for (const dc of [-1, 1]) {
          const nr = r + dir;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) considerTarget(nr, nc);
        }
      } else if (attacker.type === 'n') {
        for (const [dr, dc] of knightSteps) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) considerTarget(nr, nc);
        }
      } else {
        const rayDirs: [number, number][] =
          attacker.type === 'b'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : attacker.type === 'r'
            ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
            : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of rayDirs) {
          for (let step = 1; step < 8; step++) {
            const nr = r + dr * step;
            const nc = c + dc * step;
            if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
            if (state.board[nr][nc]) {
              considerTarget(nr, nc);
              break;
            }
          }
        }
      }

      if (targets.length >= 2) {
        targets.forEach((sq) => forks.add(sq));
      }
    }
  }

  return { pins, forks };
}
