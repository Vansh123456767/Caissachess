import {
  AnalyzedMove,
  ChessVariant,
  GameRecord,
  Move,
  VariationNode,
} from '../types/chess';
import {
  createInitialState,
  makeMove,
  moveToSan,
  moveToUci,
  sanToMove,
  toFen,
} from '../engine/chessEngine';

// Full Informant NAG dictionary (moves + positional symbols)
export interface NagSymbolInfo {
  code: number;
  glyph: string;
  label: string;
}

export const INFORMANT_NAGS: NagSymbolInfo[] = [
  { code: 1, glyph: '!', label: 'Good move' },
  { code: 2, glyph: '?', label: 'Mistake' },
  { code: 3, glyph: '!!', label: 'Brilliant move' },
  { code: 4, glyph: '??', label: 'Blunder' },
  { code: 5, glyph: '!?', label: 'Interesting move' },
  { code: 6, glyph: '?!', label: 'Dubious move' },
  { code: 7, glyph: '□', label: 'Only move' },
  { code: 10, glyph: '=', label: 'Equal position' },
  { code: 13, glyph: '∞', label: 'Unclear position' },
  { code: 14, glyph: '+=', label: 'White is slightly better' },
  { code: 15, glyph: '=+', label: 'Black is slightly better' },
  { code: 16, glyph: '±', label: 'White is clearly better' },
  { code: 17, glyph: '∓', label: 'Black is clearly better' },
  { code: 18, glyph: '+-', label: 'White is winning' },
  { code: 19, glyph: '-+', label: 'Black is winning' },
  { code: 132, glyph: '⇆', label: 'With counterplay' },
  { code: 146, glyph: 'N', label: 'Novelty' },
];

export function nagGlyphToCode(glyph: string): number | null {
  return INFORMANT_NAGS.find((n) => n.glyph === glyph)?.code ?? null;
}

export function nagCodeToGlyph(code: number): string {
  return INFORMANT_NAGS.find((n) => n.code === code)?.glyph ?? '';
}

// Transposition-aware ECO FEN map (matching normalized piece-placement + side-to-move)
const ECO_FEN_MAP: Record<string, { eco: string; name: string }> = {
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': { eco: 'B00', name: "King's Pawn Game" },
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': { eco: 'A40', name: "Queen's Pawn Game" },
  'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b': { eco: 'A10', name: 'English Opening' },
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': { eco: 'B20', name: 'Sicilian Defense' },
  'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w': { eco: 'C00', name: 'French Defense' },
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w': { eco: 'B10', name: 'Caro-Kann Defense' },
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': { eco: 'C20', name: "King's Pawn Opening" },
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b': { eco: 'C60', name: 'Ruy Lopez' },
  'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w': { eco: 'C70', name: 'Ruy Lopez: Morphy Defense' },
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': { eco: 'C50', name: 'Italian Game' },
  'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w': { eco: 'C50', name: 'Italian Game: Giuoco Piano' },
  'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w': { eco: 'D30', name: "Queen's Gambit Declined" },
  'rnbqkbnr/pp2pppp/2p5/3p4/2PP4/8/PP2PPPP/RNBQKBNR w': { eco: 'D10', name: 'Slav Defense' },
  'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w': { eco: 'E60', name: "King's Indian Defense" },
  'rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w': { eco: 'E20', name: 'Nimzo-Indian Defense' },
  'rnbqkb1r/ppp1pp1p/3p1np1/8/3PP3/2N5/PPP2PPP/R1BQKBNR w': { eco: 'B07', name: 'Pirc Defense' },
  'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w': { eco: 'B90', name: 'Sicilian Defense: Najdorf' },
  'rnbqkb1r/pp2pp1p/3p1np1/8/3NP3/2N5/PPP2PPP/R1BQKB1R w': { eco: 'B70', name: 'Sicilian Defense: Dragon' },
  'rnbqkb1r/pp1ppp1p/5np1/2p5/2PP4/6P1/PP2PP1P/RNBQKBNR w': { eco: 'E00', name: 'Catalan Opening' },
  'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b': { eco: 'D02', name: 'London System' },
  'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': { eco: 'B12', name: 'Caro-Kann Defense (Transposition)' },
  'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': { eco: 'C00', name: 'French Defense (Transposition)' },
  'rnbqkb1r/ppp1pppp/5n2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b': { eco: 'D06', name: "Queen's Gambit: Marshall / Chigorin" },
  'rnbqkb1r/pppppp1p/5np1/8/2P5/2N3P1/PP1PPP1P/R1BQKBNR b': { eco: 'E01', name: 'Catalan / English Transposition' },
};

export function lookupEcoByFen(fen: string): { eco: string; name: string } | null {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 2) return null;
  const key = `${parts[0]} ${parts[1]}`;
  return ECO_FEN_MAP[key] || null;
}

export function buildRootTreeFromMoves(
  variant: ChessVariant,
  initialFen: string | undefined,
  moves: Move[],
  comments?: Record<number, string>,
  nags?: Record<number, string>
): VariationNode {
  const startState = createInitialState(variant, initialFen);
  const root: VariationNode = {
    id: 'root',
    ply: 0,
    san: '',
    uci: '',
    fen: toFen(startState),
    children: [],
  };
  let cur = root;
  let state = startState;
  for (let i = 0; i < moves.length; i++) {
    const res = makeMove(state, moves[i]);
    state = res.next;
    const ply = i + 1;
    const node: VariationNode = {
      id: `n-${ply}-${res.uci}`,
      ply,
      san: res.san,
      uci: res.uci,
      fen: toFen(state),
      comment: comments?.[ply],
      nag: nags?.[ply],
      children: [],
    };
    cur.children.push(node);
    cur = node;
  }
  return root;
}

export function extractMainlineFromTree(root: VariationNode): VariationNode[] {
  const line: VariationNode[] = [];
  let cur: VariationNode | undefined = root.children[0];
  while (cur) {
    line.push(cur);
    cur = cur.children[0];
  }
  return line;
}

export function parseLichessPgnWithMetadata(pgnText: string): {
  headers: Record<string, string>;
  variant: ChessVariant;
  initialFen?: string;
  root: VariationNode;
  comments: Record<number, string>;
  nags: Record<number, string>;
  clocks: Record<number, string>;
  evals: Record<number, number>;
  drawings: Record<number, { arrows: { from: string; to: string; color: string }[]; squares: { square: string; color: string }[] }>;
} {
  const headers: Record<string, string> = {};
  const headerRe = /\[(\w+)\s+"([^"]*)"\]/g;
  let hm: RegExpExecArray | null;
  while ((hm = headerRe.exec(pgnText)) !== null) {
    headers[hm[1]] = hm[2];
  }

  const rawVariant = (headers.Variant || 'standard').toLowerCase();
  const variantMap: Record<string, ChessVariant> = {
    standard: 'standard',
    chess960: 'chess960',
    'king of the hill': 'kingOfTheHill',
    kingofthehill: 'kingOfTheHill',
    'three-check': 'threeCheck',
    threecheck: 'threeCheck',
    antichess: 'antichess',
    atomic: 'atomic',
    horde: 'horde',
    'racing kings': 'racingKings',
    racingkings: 'racingKings',
    crazyhouse: 'crazyhouse',
  };
  const variant: ChessVariant = variantMap[rawVariant] || 'standard';
  const initialFen = headers.FEN;
  const startState = createInitialState(variant, initialFen);

  const root: VariationNode = {
    id: 'root',
    ply: 0,
    san: '',
    uci: '',
    fen: toFen(startState),
    children: [],
  };

  const comments: Record<number, string> = {};
  const nags: Record<number, string> = {};
  const clocks: Record<number, string> = {};
  const evals: Record<number, number> = {};
  const drawings: Record<number, { arrows: { from: string; to: string; color: string }[]; squares: { square: string; color: string }[] }> = {};

  const body = pgnText.replace(/\[[^\]]*\]/g, ' ').trim();
  const tokens: string[] = [];
  let idx = 0;
  while (idx < body.length) {
    const ch = body[idx];
    if (/\s/.test(ch)) {
      idx++;
      continue;
    }
    if (ch === '{') {
      const end = body.indexOf('}', idx + 1);
      if (end === -1) break;
      tokens.push(body.slice(idx, end + 1));
      idx = end + 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push(ch);
      idx++;
      continue;
    }
    let end = idx;
    while (end < body.length && !/[\s{}()]/.test(body[end])) end++;
    tokens.push(body.slice(idx, end));
    idx = end;
  }

  interface Frame {
    parentBeforeLastMove: VariationNode;
    stateBeforeLastMove: ReturnType<typeof createInitialState>;
    current: VariationNode;
    currentState: ReturnType<typeof createInitialState>;
  }

  const stack: Frame[] = [
    {
      parentBeforeLastMove: root,
      stateBeforeLastMove: startState,
      current: root,
      currentState: startState,
    },
  ];

  const colorFromTag = (prefix: string): string => {
    if (prefix === 'R') return '#ef4444';
    if (prefix === 'B') return '#3b82f6';
    if (prefix === 'Y') return '#eab308';
    return '#10b981';
  };

  for (const tok of tokens) {
    const frame = stack[stack.length - 1];
    if (!frame) break;
    if (tok === '(') {
      stack.push({
        parentBeforeLastMove: frame.parentBeforeLastMove,
        stateBeforeLastMove: frame.stateBeforeLastMove,
        current: frame.parentBeforeLastMove,
        currentState: frame.stateBeforeLastMove,
      });
      continue;
    }
    if (tok === ')') {
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (tok.startsWith('{') && tok.endsWith('}')) {
      const rawComment = tok.slice(1, -1).trim();
      const ply = frame.current.ply;
      const clkM = rawComment.match(/\[%clk\s+([^\]]+)\]/);
      if (clkM) {
        clocks[ply] = clkM[1];
        frame.current.clk = clkM[1];
      }
      const evalM = rawComment.match(/\[%eval\s+([^\]]+)\]/);
      if (evalM) {
        const val = evalM[1].startsWith('#')
          ? (evalM[1].includes('-') ? -9000 : 9000)
          : Math.round(parseFloat(evalM[1]) * 100);
        if (!Number.isNaN(val)) {
          evals[ply] = val;
          frame.current.evalCp = val;
        }
      }
      const calM = rawComment.match(/\[%cal\s+([^\]]+)\]/);
      const cslM = rawComment.match(/\[%csl\s+([^\]]+)\]/);
      if (calM || cslM) {
        const entry = drawings[ply] || { arrows: [], squares: [] };
        if (calM) {
          for (const item of calM[1].split(',').map((s) => s.trim())) {
            if (item.length >= 5) {
              entry.arrows.push({
                color: colorFromTag(item[0]),
                from: item.slice(1, 3),
                to: item.slice(3, 5),
              });
            }
          }
        }
        if (cslM) {
          for (const item of cslM[1].split(',').map((s) => s.trim())) {
            if (item.length >= 3) {
              entry.squares.push({
                color: colorFromTag(item[0]),
                square: item.slice(1, 3),
              });
            }
          }
        }
        drawings[ply] = entry;
      }
      const plain = rawComment
        .replace(/\[%(?:clk|eval|cal|csl)\s+[^\]]+\]/g, '')
        .trim();
      if (plain) {
        frame.current.comment = frame.current.comment
          ? `${frame.current.comment} ${plain}`
          : plain;
        if (stack.length === 1) comments[ply] = frame.current.comment;
      }
      continue;
    }
    if (tok.startsWith('$')) {
      const code = parseInt(tok.slice(1), 10);
      const glyph = nagCodeToGlyph(code);
      if (glyph) {
        frame.current.nag = glyph;
        if (stack.length === 1) nags[frame.current.ply] = glyph;
      }
      continue;
    }
    if (['1-0', '0-1', '1/2-1/2', '*'].includes(tok) || /^\d+\.+$/.test(tok)) {
      continue;
    }
    const cleanSan = tok.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
    const suffixNag = tok.match(/([!?]+)$/)?.[1];
    const mv = sanToMove(frame.currentState, cleanSan);
    if (!mv) continue;

    const res = makeMove(frame.currentState, mv);
    const nextPly = frame.current.ply + 1;
    const newNode: VariationNode = {
      id: `v-${nextPly}-${res.uci}-${Math.random().toString(36).slice(2, 6)}`,
      ply: nextPly,
      san: res.san,
      uci: res.uci,
      fen: toFen(res.next),
      nag: suffixNag,
      children: [],
    };
    if (suffixNag && stack.length === 1) nags[nextPly] = suffixNag;
    frame.parentBeforeLastMove = frame.current;
    frame.stateBeforeLastMove = frame.currentState;
    frame.current.children.push(newNode);
    frame.current = newNode;
    frame.currentState = res.next;
  }

  return { headers, variant, initialFen, root, comments, nags, clocks, evals, drawings };
}

export function serializeAnnotatedPgn(params: {
  white?: string;
  black?: string;
  variant?: ChessVariant;
  result?: string;
  initialFen?: string;
  root: VariationNode;
  analyzedMoves?: AnalyzedMove[];
  moveTimesMs?: number[];
  baseSec?: number;
  incSec?: number;
  drawings?: Record<number, { arrows: { from: string; to: string; color: string }[]; squares: { square: string; color: string }[] }>;
}): string {
  const headers: string[] = [
    `[Event "Caissa Analysis"]`,
    `[Site "Caissa"]`,
    `[Date "${new Date().toISOString().slice(0, 10)}"]`,
    `[White "${params.white || 'White'}"]`,
    `[Black "${params.black || 'Black'}"]`,
    `[Result "${params.result || '*'}"]`,
  ];
  if (params.variant && params.variant !== 'standard') {
    headers.push(`[Variant "${params.variant}"]`);
  }
  if (params.initialFen) {
    headers.push(`[FEN "${params.initialFen}"]`);
    headers.push(`[SetUp "1"]`);
  }

  const colorCode = (c: string): string => {
    if (c.includes('ef4444')) return 'R';
    if (c.includes('3b82f6')) return 'B';
    if (c.includes('eab308') || c.includes('f59e0b')) return 'Y';
    return 'G';
  };

  let remW = (params.baseSec ?? 300) * 1000;
  let remB = (params.baseSec ?? 300) * 1000;

  const formatNode = (node: VariationNode, forceNum: boolean, isMainline: boolean): string[] => {
    const out: string[] = [];
    const moveNum = Math.ceil(node.ply / 2);
    const isWhite = node.ply % 2 === 1;
    if (isWhite) out.push(`${moveNum}.`);
    else if (forceNum) out.push(`${moveNum}...`);

    out.push(node.san);
    if (node.nag) {
      const code = nagGlyphToCode(node.nag);
      if (code) out.push(`$${code}`);
    }

    const tags: string[] = [];
    if (isMainline && params.analyzedMoves?.[node.ply - 1]) {
      const ev = (params.analyzedMoves[node.ply - 1].evalAfter / 100).toFixed(2);
      tags.push(`[%eval ${ev}]`);
    } else if (typeof node.evalCp === 'number') {
      tags.push(`[%eval ${(node.evalCp / 100).toFixed(2)}]`);
    }
    if (isMainline && params.moveTimesMs && typeof params.moveTimesMs[node.ply - 1] === 'number') {
      const spent = params.moveTimesMs[node.ply - 1];
      if (isWhite) remW = Math.max(0, remW - spent + (params.incSec ?? 0) * 1000);
      else remB = Math.max(0, remB - spent + (params.incSec ?? 0) * 1000);
      const sec = Math.floor((isWhite ? remW : remB) / 1000);
      const hh = Math.floor(sec / 3600);
      const mm = Math.floor((sec % 3600) / 60);
      const ss = sec % 60;
      tags.push(`[%clk ${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}]`);
    } else if (node.clk) {
      tags.push(`[%clk ${node.clk}]`);
    }
    const draw = isMainline ? params.drawings?.[node.ply] : undefined;
    if (draw?.arrows?.length) {
      tags.push(`[%cal ${draw.arrows.map((a) => `${colorCode(a.color)}${a.from}${a.to}`).join(',')}]`);
    }
    if (draw?.squares?.length) {
      tags.push(`[%csl ${draw.squares.map((s) => `${colorCode(s.color)}${s.square}`).join(',')}]`);
    }
    if (node.comment || tags.length > 0) {
      out.push(`{ ${[...tags, node.comment || ''].filter(Boolean).join(' ')} }`);
    }
    return out;
  };

  const walk = (parent: VariationNode, forceNum: boolean, isMainline: boolean): string[] => {
    const out: string[] = [];
    if (parent.children.length === 0) return out;
    const [first, ...alts] = parent.children;
    out.push(...formatNode(first, forceNum, isMainline));
    for (const alt of alts) {
      out.push('(');
      out.push(...formatNode(alt, true, false));
      out.push(...walk(alt, false, false));
      out.push(')');
    }
    out.push(...walk(first, alts.length > 0, isMainline));
    return out;
  };

  const tokens = walk(params.root, false, true);
  tokens.push(params.result || '*');
  return `${headers.join('\n')}\n\n${tokens.join(' ')}`;
}

// Promote a child branch to index 0 (mainline) or prune subtree cleanly
export function promoteVariationInTree(root: VariationNode, targetNodeId: string): VariationNode {
  const clone = (node: VariationNode): VariationNode => ({
    ...node,
    children: node.children.map(clone),
  });
  const next = clone(root);

  const dfs = (parent: VariationNode): boolean => {
    const idx = parent.children.findIndex((c) => c.id === targetNodeId);
    if (idx > 0) {
      const [chosen] = parent.children.splice(idx, 1);
      parent.children.unshift(chosen);
      return true;
    }
    if (idx === 0) return true;
    return parent.children.some((c) => dfs(c));
  };
  dfs(next);
  return next;
}

export function deleteNodeFromTree(root: VariationNode, targetNodeId: string): VariationNode {
  const clone = (node: VariationNode): VariationNode => ({
    ...node,
    children: node.children
      .filter((c) => c.id !== targetNodeId)
      .map(clone),
  });
  return clone(root);
}

// Fair-play ACPL + constant move-time anomaly detector
export interface FairPlayAuditSummary {
  whiteAcpl: number;
  blackAcpl: number;
  whiteVarianceMs: number | null;
  blackVarianceMs: number | null;
  flaggedWhite: boolean;
  flaggedBlack: boolean;
  reasons: string[];
}

export function runFairPlayHeuristicAudit(
  analyzedMoves: AnalyzedMove[],
  moveTimesMs?: number[]
): FairPlayAuditSummary {
  const wMoves = analyzedMoves.filter((m) => m.ply % 2 === 1);
  const bMoves = analyzedMoves.filter((m) => m.ply % 2 === 0);
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 50);

  const whiteAcpl = Math.round(avg(wMoves.map((m) => m.cpLoss)));
  const blackAcpl = Math.round(avg(bMoves.map((m) => m.cpLoss)));

  const stdDev = (nums: number[]): number | null => {
    if (nums.length < 10) return null;
    const mean = avg(nums);
    const v = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / nums.length;
    return Math.round(Math.sqrt(v));
  };

  const wTimes = (moveTimesMs || []).filter((_, idx) => idx % 2 === 0).slice(4);
  const bTimes = (moveTimesMs || []).filter((_, idx) => idx % 2 === 1).slice(4);
  const whiteVarianceMs = stdDev(wTimes);
  const blackVarianceMs = stdDev(bTimes);

  const reasons: string[] = [];
  const flaggedWhite =
    wMoves.length >= 16 &&
    (whiteAcpl <= 8 || (whiteAcpl <= 15 && whiteVarianceMs !== null && whiteVarianceMs < 350));
  const flaggedBlack =
    bMoves.length >= 16 &&
    (blackAcpl <= 8 || (blackAcpl <= 15 && blackVarianceMs !== null && blackVarianceMs < 350));

  if (flaggedWhite) {
    reasons.push(`White anomaly: ${whiteAcpl} ACPL${whiteVarianceMs !== null ? `, time σ=${whiteVarianceMs}ms` : ''}`);
  }
  if (flaggedBlack) {
    reasons.push(`Black anomaly: ${blackAcpl} ACPL${blackVarianceMs !== null ? `, time σ=${blackVarianceMs}ms` : ''}`);
  }

  return {
    whiteAcpl,
    blackAcpl,
    whiteVarianceMs,
    blackVarianceMs,
    flaggedWhite,
    flaggedBlack,
    reasons,
  };
}

// Peer Rating Bracket Benchmark Table (Lichess percentile equivalents)
export const PEER_BENCHMARKS: Record<
  '1200' | '1600' | '2000' | '2400',
  { avgAcpl: number; blunderRatePct: number; accuracyPct: number }
> = {
  '1200': { avgAcpl: 68, blunderRatePct: 16.5, accuracyPct: 71 },
  '1600': { avgAcpl: 44, blunderRatePct: 10.2, accuracyPct: 80 },
  '2000': { avgAcpl: 26, blunderRatePct: 5.4, accuracyPct: 88 },
  '2400': { avgAcpl: 15, blunderRatePct: 2.1, accuracyPct: 94 },
};

export function exportGamesBulkPgn(games: GameRecord[]): string {
  return games
    .map((g) => g.pgn || '')
    .filter(Boolean)
    .join('\n\n\n');
}

export function exportGamesBulkNdjson(games: GameRecord[]): string {
  return games
    .map((g) =>
      JSON.stringify({
        id: g.id,
        date: g.date,
        variant: g.variant,
        speed: g.timeControl,
        players: {
          white: { name: g.white, rating: g.whiteElo },
          black: { name: g.black, rating: g.blackElo },
        },
        winner: g.result === '1-0' ? 'white' : g.result === '0-1' ? 'black' : undefined,
        status: g.reason,
        opening: g.openingEco ? { eco: g.openingEco, name: g.openingName } : undefined,
        moves: g.moves.map((m) => m.san || moveToUci(m)).join(' '),
      })
    )
    .join('\n');
}
