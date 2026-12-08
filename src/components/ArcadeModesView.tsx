import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BoardState,
  Move,
  Piece,
  PieceColor,
  PieceType,
  UserPreferences,
} from '../types/chess';
import {
  coordToSq,
  createInitialState,
  evaluateGameResult,
  getLegalMoves,
  makeMove,
  parseFen,
  sqToCoord,
  toFen,
} from '../engine/chessEngine';
import { findBestMove } from '../engine/aiSearch';
import { OPENING_ROULETTE_PRESETS } from '../catalog/wildModes';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { soundFX } from '../utils/sound';
import {
  Calendar,
  Castle,
  Coins,
  Crown,
  EyeOff,
  Flame,
  RefreshCw,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';

export type ArcadeModeId =
  | 'dungeon'
  | 'spells'
  | 'portal'
  | 'mystery'
  | 'monster'
  | 'bughouse'
  | 'fourplayer'
  | 'opening_day';

interface ArcadeModesViewProps {
  prefs: UserPreferences;
  onArcadeReward?: (xp: number, coins: number, label: string) => void;
}

const MODE_CARDS: { id: ArcadeModeId; title: string; badge: string; desc: string; icon: React.ReactNode }[] = [
  { id: 'dungeon', title: 'Roguelike Dungeon', badge: '5 Floors', desc: 'Draft reinforcements between AI floors.', icon: <Castle className="w-4 h-4 text-amber-500" /> },
  { id: 'spells', title: 'Spell Chess', badge: '3 Spells', desc: 'Freeze, Shield, or Teleport pieces.', icon: <Wand2 className="w-4 h-4 text-fuchsia-500" /> },
  { id: 'portal', title: 'Portal Chess', badge: 'c4 ↔ f5', desc: 'Landing on a portal warps across the board.', icon: <Zap className="w-4 h-4 text-cyan-500" /> },
  { id: 'mystery', title: 'Mystery Chess', badge: 'Fogged Ranks', desc: 'Enemy pieces stay hidden until they act.', icon: <EyeOff className="w-4 h-4 text-indigo-400" /> },
  { id: 'monster', title: 'Monster Chess', badge: '2 Moves/Turn', desc: 'King + 4 Pawns with double turns vs full army.', icon: <Flame className="w-4 h-4 text-rose-500" /> },
  { id: 'bughouse', title: 'Bughouse 2v2', badge: 'Teammate Feed', desc: 'Teammate captures feed directly into your pocket.', icon: <Users className="w-4 h-4 text-emerald-500" /> },
  { id: 'fourplayer', title: '4-Player Cross', badge: '14×14 Arena', desc: 'Red vs Blue, Yellow & Green AI alliance.', icon: <Crown className="w-4 h-4 text-yellow-500" /> },
  { id: 'opening_day', title: 'Opening of the Day', badge: 'Daily Seed', desc: 'Today’s featured gambit vs Engine.', icon: <Calendar className="w-4 h-4 text-sky-500" /> },
];

// ==================== 4-PLAYER CROSS BOARD TYPES & ENGINE ====================
type Player4Color = 'r' | 'b' | 'y' | 'g';
interface Piece4 {
  color: Player4Color;
  type: PieceType;
}
const P4_ORDER: Player4Color[] = ['r', 'b', 'y', 'g'];
const P4_NAMES: Record<Player4Color, string> = { r: 'Red (You)', b: 'Blue AI', y: 'Yellow AI', g: 'Green AI' };
const P4_COLORS: Record<Player4Color, string> = { r: '#ef4444', b: '#3b82f6', y: '#eab308', g: '#10b981' };

function isCornerVoid4(r: number, c: number): boolean {
  return (r < 3 || r > 10) && (c < 3 || c > 10);
}

function createInitial4PlayerBoard(): (Piece4 | null)[][] {
  const g: (Piece4 | null)[][] = Array.from({ length: 14 }, () => Array(14).fill(null));
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  // South (Red, rows 13/12, cols 3..10)
  for (let i = 0; i < 8; i++) {
    g[13][3 + i] = { color: 'r', type: back[i] };
    g[12][3 + i] = { color: 'r', type: 'p' };
  }
  // North (Yellow, rows 0/1, cols 3..10)
  for (let i = 0; i < 8; i++) {
    g[0][3 + i] = { color: 'y', type: back[7 - i] };
    g[1][3 + i] = { color: 'y', type: 'p' };
  }
  // West (Blue, cols 0/1, rows 3..10)
  for (let i = 0; i < 8; i++) {
    g[3 + i][0] = { color: 'b', type: back[i] };
    g[3 + i][1] = { color: 'b', type: 'p' };
  }
  // East (Green, cols 13/12, rows 3..10)
  for (let i = 0; i < 8; i++) {
    g[3 + i][13] = { color: 'g', type: back[7 - i] };
    g[3 + i][12] = { color: 'g', type: 'p' };
  }
  return g;
}

function getPseudoMoves4(board: (Piece4 | null)[][], r: number, c: number, dead: Set<Player4Color>): [number, number][] {
  const p = board[r]?.[c];
  if (!p || dead.has(p.color)) return [];
  const res: [number, number][] = [];
  const inBounds = (nr: number, nc: number) => nr >= 0 && nr < 14 && nc >= 0 && nc < 14 && !isCornerVoid4(nr, nc);
  const canTakeOrEmpty = (nr: number, nc: number) => {
    const t = board[nr][nc];
    return !t || t.color !== p.color;
  };

  if (p.type === 'p') {
    const dir: Record<Player4Color, [number, number]> = { r: [-1, 0], y: [1, 0], b: [0, 1], g: [0, -1] };
    const [dr, dc] = dir[p.color];
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc) && !board[nr][nc]) {
      res.push([nr, nc]);
      const isStart =
        (p.color === 'r' && r === 12) ||
        (p.color === 'y' && r === 1) ||
        (p.color === 'b' && c === 1) ||
        (p.color === 'g' && c === 12);
      const nr2 = r + dr * 2;
      const nc2 = c + dc * 2;
      if (isStart && inBounds(nr2, nc2) && !board[nr2][nc2]) res.push([nr2, nc2]);
    }
    const caps: [number, number][] =
      dr !== 0 ? [[nr, c - 1], [nr, c + 1]] : [[r - 1, nc], [r + 1, nc]];
    for (const [cr, cc] of caps) {
      if (inBounds(cr, cc) && board[cr][cc] && board[cr][cc]!.color !== p.color) {
        res.push([cr, cc]);
      }
    }
    return res;
  }

  if (p.type === 'n') {
    const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && canTakeOrEmpty(nr, nc)) res.push([nr, nc]);
    }
    return res;
  }

  if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && canTakeOrEmpty(nr, nc)) res.push([nr, nc]);
      }
    }
    return res;
  }

  const dirs: [number, number][] = [];
  if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const t = board[nr][nc];
      if (!t) {
        res.push([nr, nc]);
      } else {
        if (t.color !== p.color) res.push([nr, nc]);
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return res;
}

const PIECE_UNICODE: Record<PieceType, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

export const ArcadeModesView: React.FC<ArcadeModesViewProps> = ({ prefs, onArcadeReward }) => {
  const [mode, setMode] = useState<ArcadeModeId>('dungeon');
  const [statusMsg, setStatusMsg] = useState<string>('Choose any arcade variant or start playing immediately!');

  // ---- Shared standard board state (used for Portal / Mystery / Monster / Spells / Dungeon / Opening of the Day) ----
  const [state, setState] = useState<BoardState>(() => createInitialState('standard'));
  const [lastMove, setLastMove] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [gameOverMsg, setGameOverMsg] = useState<string | null>(null);

  // 1. Roguelike Dungeon state
  const [dungeonFloor, setDungeonFloor] = useState(1);
  const [dungeonRoster, setDungeonRoster] = useState<PieceType[]>(['p', 'p', 'p']);
  const [draftChoices, setDraftChoices] = useState<PieceType[] | null>(null);

  const buildDungeonFloorState = (floor: number, roster: PieceType[]): BoardState => {
    const empty = parseFen('8/8/8/8/8/8/8/8 w - - 0 1', 'standard');
    const b = empty.board;
    b[7][4] = { color: 'w', type: 'k' };
    const whiteSlots: [number, number][] = [[6, 3], [6, 4], [6, 5], [7, 1], [7, 6], [7, 2], [7, 5], [7, 3], [7, 0], [7, 7]];
    roster.slice(0, whiteSlots.length).forEach((pt, idx) => {
      const [r, c] = whiteSlots[idx];
      b[r][c] = { color: 'w', type: pt };
    });
    // Enemy dungeon floor army scales with floor 1..5
    b[0][4] = { color: 'b', type: 'k' };
    const enemySet: PieceType[][] = [
      ['p', 'p', 'p', 'n'],
      ['p', 'p', 'p', 'n', 'b'],
      ['p', 'p', 'p', 'p', 'r', 'n'],
      ['p', 'p', 'p', 'p', 'r', 'b', 'n'],
      ['p', 'p', 'p', 'p', 'q', 'r', 'n'],
    ];
    const blackSlots: [number, number][] = [[1, 3], [1, 4], [1, 5], [1, 2], [0, 1], [0, 5], [0, 0], [0, 3]];
    (enemySet[floor - 1] || enemySet[0]).forEach((pt, idx) => {
      const [r, c] = blackSlots[idx];
      b[r][c] = { color: 'b', type: pt };
    });
    empty.castling = { wK: false, wQ: false, bK: false, bQ: false };
    return empty;
  };

  // 2. Spells state
  type SpellType = 'freeze' | 'shield' | 'teleport' | null;
  const [activeSpell, setActiveSpell] = useState<SpellType>(null);
  const [spellCharges, setSpellCharges] = useState({ freeze: 2, shield: 2, teleport: 1 });
  const [frozenSquares, setFrozenSquares] = useState<Set<string>>(new Set());
  const [shieldedSquares, setShieldedSquares] = useState<Set<string>>(new Set());
  const [teleportSource, setTeleportSource] = useState<string | null>(null);

  // 4. Mystery Chess state
  const [revealedSquares, setRevealedSquares] = useState<Set<string>>(new Set());

  // 5. Monster Chess state
  const [monsterMovesLeft, setMonsterMovesLeft] = useState(2);

  // 6. Bughouse 2v2 state
  const [bugBoardA, setBugBoardA] = useState<BoardState>(() => createInitialState('crazyhouse'));
  const [bugBoardB, setBugBoardB] = useState<BoardState>(() => createInitialState('crazyhouse'));
  const [bugLastA, setBugLastA] = useState<{ from?: [number, number] | null; to: [number, number] } | null>(null);
  const [bugOver, setBugOver] = useState<string | null>(null);

  // 7. 4-Player Cross Chess state
  const [p4Board, setP4Board] = useState<(Piece4 | null)[][]>(() => createInitial4PlayerBoard());
  const [p4TurnIdx, setP4TurnIdx] = useState(0);
  const [p4Dead, setP4Dead] = useState<Set<Player4Color>>(new Set());
  const [p4Selected, setP4Selected] = useState<[number, number] | null>(null);
  const [p4Winner, setP4Winner] = useState<Player4Color | null>(null);

  // 8. Opening of the Day state
  const dailyOpening = useMemo(() => {
    const dayStr = new Date().toISOString().slice(0, 10);
    let hash = 0;
    for (let i = 0; i < dayStr.length; i++) hash = (hash * 31 + dayStr.charCodeAt(i)) >>> 0;
    return OPENING_ROULETTE_PRESETS[hash % OPENING_ROULETTE_PRESETS.length];
  }, []);

  const [dailyOpeningWon, setDailyOpeningWon] = useState(() => {
    try {
      return localStorage.getItem('caissa_daily_opening_date') === new Date().toISOString().slice(0, 10);
    } catch {
      return false;
    }
  });

  // Start / Reset helper when switching modes
  const initMode = (target: ArcadeModeId) => {
    setMode(target);
    setGameOverMsg(null);
    setLastMove(null);
    setDraftChoices(null);
    setActiveSpell(null);
    setTeleportSource(null);
    setFrozenSquares(new Set());
    setShieldedSquares(new Set());
    setRevealedSquares(new Set());
    setMonsterMovesLeft(2);

    if (target === 'dungeon') {
      const starter: PieceType[] = ['p', 'p', 'p'];
      setDungeonFloor(1);
      setDungeonRoster(starter);
      setState(buildDungeonFloorState(1, starter));
      setStatusMsg('Floor 1/5: Defeat the Goblin Vanguard to draft a piece upgrade!');
    } else if (target === 'spells') {
      setSpellCharges({ freeze: 2, shield: 2, teleport: 1 });
      setState(createInitialState('standard'));
      setStatusMsg('Pick Freeze, Shield, or Teleport above the board, or play a normal chess move.');
    } else if (target === 'portal') {
      setState(createInitialState('standard'));
      setStatusMsg('Wormholes active on c4 and f5 — land on either to warp through!');
    } else if (target === 'mystery') {
      setState(createInitialState('standard'));
      setStatusMsg('Black pieces are shrouded until they move or engage.');
    } else if (target === 'monster') {
      const mon = parseFen('rnbqkbnr/pppppppp/8/8/8/8/2PPPP2/4K3 w kq - 0 1', 'standard');
      setState(mon);
      setStatusMsg('Monster Chess: You have 2 consecutive moves every White turn!');
    } else if (target === 'bughouse') {
      setBugBoardA(createInitialState('crazyhouse'));
      setBugBoardB(createInitialState('crazyhouse'));
      setBugLastA(null);
      setBugOver(null);
      setStatusMsg('Play Board A! Captures on Board B drop pieces directly into your pocket.');
    } else if (target === 'fourplayer') {
      setP4Board(createInitial4PlayerBoard());
      setP4TurnIdx(0);
      setP4Dead(new Set());
      setP4Selected(null);
      setP4Winner(null);
      setStatusMsg('4-Player Cross Chess: Move Red (South). Capture kings to eliminate rivals!');
    } else if (target === 'opening_day') {
      setState(parseFen(dailyOpening.fen, 'standard'));
      setStatusMsg(`Today’s Opening: ${dailyOpening.eco} ${dailyOpening.name} — ${dailyOpening.tagline}`);
    }
  };

  // ==================== AI EFFECT FOR SHARED MODES ====================
  useEffect(() => {
    if (mode === 'bughouse' || mode === 'fourplayer') return;
    if (gameOverMsg || draftChoices) return;
    const aiColor: PieceColor = 'b';
    if (state.turn !== aiColor) return;

    const timer = window.setTimeout(() => {
      const legal = getLegalMoves(state).filter((m) => {
        if (m.from && frozenSquares.has(coordToSq(m.from[0], m.from[1]))) return false;
        if (shieldedSquares.has(coordToSq(m.to[0], m.to[1]))) return false;
        return true;
      });
      if (legal.length === 0) {
        setGameOverMsg('Victory! AI has no legal moves.');
        onArcadeReward?.(45, 20, `${mode} win`);
        soundFX.victory();
        return;
      }
      const { move } = findBestMove(state, mode === 'dungeon' ? Math.min(5, dungeonFloor + 1) : 3);
      const chosen = move && legal.some((x) => x.from?.[0] === move.from?.[0] && x.to[0] === move.to[0] && x.to[1] === move.to[1])
        ? move
        : legal[Math.floor(Math.random() * legal.length)];

      let res = makeMove(state, chosen);
      let finalTo = chosen.to;

      // Reveal enemy piece in Mystery Chess
      if (mode === 'mystery' && chosen.from) {
        setRevealedSquares((prev) => {
          const n = new Set(prev);
          n.add(coordToSq(finalTo[0], finalTo[1]));
          return n;
        });
      }

      // Portal warp in Portal Chess
      if (mode === 'portal') {
        const landSq = coordToSq(finalTo[0], finalTo[1]);
        const exitSq = landSq === 'c4' ? 'f5' : landSq === 'f5' ? 'c4' : null;
        if (exitSq) {
          const [er, ec] = sqToCoord(exitSq);
          if (!res.next.board[er][ec]) {
            const p = res.next.board[finalTo[0]][finalTo[1]];
            res.next.board[er][ec] = p;
            res.next.board[finalTo[0]][finalTo[1]] = null;
            finalTo = [er, ec];
            soundFX.portal();
          }
        }
      }

      setState(res.next);
      setLastMove({ from: chosen.from || chosen.to, to: finalTo });
      if (chosen.captured) soundFX.capture();
      else soundFX.move();

      // Clear temporary 1-turn spells after AI turn
      if (mode === 'spells') {
        setFrozenSquares(new Set());
        setShieldedSquares(new Set());
      }
      if (mode === 'monster') {
        setMonsterMovesLeft(2);
      }

      const term = evaluateGameResult(res.next);
      if (term) {
        setGameOverMsg(term.winner === 'b' ? `Defeat: ${term.reason}` : `Draw: ${term.reason}`);
        if (term.winner === 'b') soundFX.defeat();
      }
    }, 360);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state, gameOverMsg, draftChoices]);

  // ==================== BUGHOUSE BOARD B AUTO-RELAY ====================
  useEffect(() => {
    if (mode !== 'bughouse' || bugOver) return;
    const id = window.setInterval(() => {
      setBugBoardB((prev) => {
        const { move } = findBestMove(prev, 2);
        if (!move) return createInitialState('crazyhouse');
        const res = makeMove(prev, move);
        if (move.captured) {
          // If teammate (Black on Board B) captures a piece, feed it into White's pocket on Board A!
          if (move.color === 'b') {
            const gained = move.captured === 'k' ? 'p' : move.captured;
            setBugBoardA((boardA) => {
              const cloned = parseFen(toFen(boardA), 'crazyhouse');
              cloned.pockets.w[gained] = (cloned.pockets.w[gained] || 0) + 1;
              return cloned;
            });
            setStatusMsg(`Teammate captured a ${gained.toUpperCase()} on Board B — added to your pocket!`);
          }
        }
        return res.next;
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [mode, bugOver]);

  // ==================== 4-PLAYER AI TURN LOOP ====================
  useEffect(() => {
    if (mode !== 'fourplayer' || p4Winner) return;
    const turnColor = P4_ORDER[p4TurnIdx];
    if (p4Dead.has(turnColor)) {
      setP4TurnIdx((i) => (i + 1) % 4);
      return;
    }
    if (turnColor === 'r') return; // Human is Red

    const timer = window.setTimeout(() => {
      const candidates: { from: [number, number]; to: [number, number]; score: number }[] = [];
      for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 14; c++) {
          const p = p4Board[r][c];
          if (p?.color === turnColor) {
            for (const [tr, tc] of getPseudoMoves4(p4Board, r, c, p4Dead)) {
              const target = p4Board[tr][tc];
              const val = target
                ? { k: 1000, q: 90, r: 50, b: 32, n: 30, p: 10 }[target.type]
                : (Math.abs(7 - tr) < Math.abs(7 - r) || Math.abs(7 - tc) < Math.abs(7 - c) ? 2 : 0);
              candidates.push({ from: [r, c], to: [tr, tc], score: val + Math.random() * 1.5 });
            }
          }
        }
      }
      if (candidates.length === 0) {
        setP4TurnIdx((i) => (i + 1) % 4);
        return;
      }
      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      execute4PlayerMove(best.from, best.to);
    }, 420);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, p4TurnIdx, p4Board, p4Dead, p4Winner]);

  const execute4PlayerMove = (from: [number, number], to: [number, number]) => {
    const next = p4Board.map((row) => [...row]);
    const mover = next[from[0]][from[1]];
    if (!mover) return;
    const victim = next[to[0]][to[1]];
    next[to[0]][to[1]] = mover;
    next[from[0]][from[1]] = null;

    // Auto-queen pawn at opposite edges or center reach
    if (mover.type === 'p') {
      if (
        (mover.color === 'r' && to[0] === 0) ||
        (mover.color === 'y' && to[0] === 13) ||
        (mover.color === 'b' && to[1] === 13) ||
        (mover.color === 'g' && to[1] === 0)
      ) {
        next[to[0]][to[1]] = { ...mover, type: 'q' };
      }
    }

    const nextDead = new Set(p4Dead);
    if (victim && victim.type === 'k') {
      nextDead.add(victim.color);
      soundFX.shatter();
      // Remove defeated army pieces
      for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 14; c++) {
          if (next[r][c]?.color === victim.color) next[r][c] = null;
        }
      }
      setStatusMsg(`${P4_NAMES[victim.color]} eliminated by ${P4_NAMES[mover.color]}!`);
    } else if (victim) {
      soundFX.capture();
    } else {
      soundFX.move();
    }

    setP4Board(next);
    setP4Dead(nextDead);
    setP4Selected(null);

    const alive = P4_ORDER.filter((c) => !nextDead.has(c));
    if (alive.length === 1) {
      setP4Winner(alive[0]);
      if (alive[0] === 'r') {
        soundFX.victory();
        onArcadeReward?.(60, 30, '4-Player Cross Crown');
      }
      return;
    }
    if (nextDead.has('r')) {
      setP4Winner(alive[0]);
      soundFX.defeat();
      return;
    }
    setP4TurnIdx((i) => (i + 1) % 4);
  };

  // ==================== SHARED PLAYER MOVE HANDLER ====================
  const handleSharedPlayerMove = (mv: Move) => {
    if (gameOverMsg || draftChoices || state.turn !== 'w') return;

    const res = makeMove(state, mv);
    let finalTo = mv.to;

    if (mode === 'portal') {
      const landSq = coordToSq(finalTo[0], finalTo[1]);
      const exitSq = landSq === 'c4' ? 'f5' : landSq === 'f5' ? 'c4' : null;
      if (exitSq) {
        const [er, ec] = sqToCoord(exitSq);
        if (!res.next.board[er][ec]) {
          res.next.board[er][ec] = res.next.board[finalTo[0]][finalTo[1]];
          res.next.board[finalTo[0]][finalTo[1]] = null;
          finalTo = [er, ec];
          soundFX.portal();
          setStatusMsg(`Portal Jump! Piece warped to ${exitSq}.`);
        }
      }
    }

    if (mode === 'mystery' && mv.captured) {
      setRevealedSquares((prev) => {
        const n = new Set(prev);
        n.add(coordToSq(finalTo[0], finalTo[1]));
        return n;
      });
    }

    if (mv.captured) soundFX.capture();
    else soundFX.move();

    // Monster Chess gives White 2 moves per turn!
    if (mode === 'monster' && monsterMovesLeft > 1) {
      const termEarly = evaluateGameResult(res.next);
      if (!termEarly) {
        res.next.turn = 'w';
        setMonsterMovesLeft(1);
        setState(res.next);
        setLastMove({ from: mv.from || mv.to, to: finalTo });
        setStatusMsg('Monster Chess: 1 bonus move remaining this turn!');
        return;
      }
    }

    setState(res.next);
    setLastMove({ from: mv.from || mv.to, to: finalTo });

    // Check Dungeon floor clear or standard win
    const blackHasKing = res.next.board.some((row) => row.some((p) => p?.color === 'b' && p.type === 'k'));
    const term = evaluateGameResult(res.next);
    if (!blackHasKing || term?.winner === 'w') {
      if (mode === 'dungeon') {
        soundFX.victory();
        if (dungeonFloor >= 5) {
          setGameOverMsg('Dungeon Conquered! You cleared all 5 Floors!');
          confetti({ particleCount: 90, spread: 80, origin: { y: 0.55 } });
          onArcadeReward?.(120, 60, 'Roguelike Dungeon Clear');
        } else {
          setDraftChoices(['n', 'b', 'r']);
          setStatusMsg(`Floor ${dungeonFloor} Cleared! Draft a piece to reinforce your army:`);
        }
        return;
      }
      if (mode === 'opening_day') {
        const today = new Date().toISOString().slice(0, 10);
        try {
          localStorage.setItem('caissa_daily_opening_date', today);
        } catch {
          // ignore
        }
        setDailyOpeningWon(true);
        onArcadeReward?.(65, 30, 'Opening of the Day');
      } else {
        onArcadeReward?.(50, 25, `${mode} Victory`);
      }
      soundFX.victory();
      setGameOverMsg('Checkmate Victory!');
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    } else if (term) {
      setGameOverMsg(term.reason);
    }
  };

  // ==================== SPELL ACTION HANDLER ====================
  const handleSpellClick = (sq: string): boolean => {
    if (mode !== 'spells' || !activeSpell || gameOverMsg) return false;
    const [r, c] = sqToCoord(sq);
    const piece = state.board[r]?.[c];

    if (activeSpell === 'freeze') {
      if (!piece || piece.color !== 'b' || piece.type === 'k') return false;
      setFrozenSquares((prev) => new Set(prev).add(sq));
      setSpellCharges((ch) => ({ ...ch, freeze: ch.freeze - 1 }));
      setActiveSpell(null);
      soundFX.spell();
      setStatusMsg(`Froze enemy piece on ${sq} for 1 turn!`);
      return true;
    }

    if (activeSpell === 'shield') {
      if (!piece || piece.color !== 'w') return false;
      setShieldedSquares((prev) => new Set(prev).add(sq));
      setSpellCharges((ch) => ({ ...ch, shield: ch.shield - 1 }));
      setActiveSpell(null);
      soundFX.spell();
      setStatusMsg(`Shielded your piece on ${sq} against capture this turn!`);
      return true;
    }

    if (activeSpell === 'teleport') {
      if (!teleportSource) {
        if (!piece || piece.color !== 'w' || piece.type === 'k') return false;
        setTeleportSource(sq);
        setStatusMsg(`Select an empty square on ranks 1-4 to teleport ${sq}.`);
        return true;
      }
      if (piece || r < 4) return false; // Empty & rank 1-4 (rows 4..7)
      const [sr, sc] = sqToCoord(teleportSource);
      const next = parseFen(toFen(state), 'standard');
      next.board[r][c] = next.board[sr][sc];
      next.board[sr][sc] = null;
      next.turn = 'b';
      setState(next);
      setSpellCharges((ch) => ({ ...ch, teleport: ch.teleport - 1 }));
      setActiveSpell(null);
      setTeleportSource(null);
      soundFX.portal();
      setStatusMsg(`Teleported piece from ${teleportSource} to ${sq}!`);
      return true;
    }
    return false;
  };

  // ==================== BUGHOUSE BOARD A MOVE ====================
  const handleBughouseMove = (mv: Move) => {
    if (bugOver || bugBoardA.turn !== 'w') return;
    const res = makeMove(bugBoardA, mv);
    setBugBoardA(res.next);
    setBugLastA({ from: mv.from || null, to: mv.to });
    if (mv.captured) soundFX.capture();
    else soundFX.move();
    const term = evaluateGameResult(res.next);
    if (term) {
      setBugOver(term.winner === 'w' ? 'Bughouse Team Victory!' : term.reason);
      if (term.winner === 'w') onArcadeReward?.(55, 25, 'Bughouse 2v2 Win');
      return;
    }
    window.setTimeout(() => {
      const { move } = findBestMove(res.next, 3);
      if (!move) {
        setBugOver('Bughouse Team Victory!');
        onArcadeReward?.(55, 25, 'Bughouse 2v2 Win');
        return;
      }
      const res2 = makeMove(res.next, move);
      setBugBoardA(res2.next);
      setBugLastA({ from: move.from || null, to: move.to });
      const t2 = evaluateGameResult(res2.next);
      if (t2) setBugOver(t2.reason);
    }, 350);
  };

  const handleDraftPick = (pt: PieceType) => {
    const nextRoster = [...dungeonRoster, pt];
    const nextFloor = dungeonFloor + 1;
    setDungeonRoster(nextRoster);
    setDungeonFloor(nextFloor);
    setDraftChoices(null);
    setState(buildDungeonFloorState(nextFloor, nextRoster));
    setLastMove(null);
    setStatusMsg(`Floor ${nextFloor}/5: Added ${pt.toUpperCase()} to your warband!`);
    soundFX.spell();
  };

  return (
    <div className="space-y-5">
      {/* Mode Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {MODE_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => initMode(card.id)}
            className={`text-left p-3 rounded-xl border transition-colors ${
              mode === card.id
                ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
                : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-stone-300 dark:hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-zinc-100">
                {card.icon}
                {card.title}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400">
                {card.badge}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400 mt-1 line-clamp-2">{card.desc}</p>
          </button>
        ))}
      </div>

      {/* Mode Header & Status */}
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-zinc-100">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            {MODE_CARDS.find((c) => c.id === mode)?.title}
            {mode === 'dungeon' && (
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                Floor {dungeonFloor}/5
              </span>
            )}
            {mode === 'opening_day' && dailyOpeningWon && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                Completed Today ✓
              </span>
            )}
          </div>
          <p className="text-xs text-stone-600 dark:text-zinc-400">{statusMsg}</p>
        </div>

        <button
          type="button"
          onClick={() => initMode(mode)}
          className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-zinc-800"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Restart Mode
        </button>
      </div>

      {/* ==================== 7. 4-PLAYER CROSS-BOARD CHESS ==================== */}
      {mode === 'fourplayer' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex justify-center">
            <div className="w-full max-w-[540px] aspect-square grid grid-cols-[repeat(14,minmax(0,1fr))] grid-rows-[repeat(14,minmax(0,1fr))] gap-[1px] bg-stone-300 dark:bg-zinc-800 p-1.5 rounded-xl border border-stone-300 dark:border-zinc-700 shadow-lg">
              {p4Board.map((row, r) =>
                row.map((cell, c) => {
                  if (isCornerVoid4(r, c)) {
                    return <div key={`${r}-${c}`} className="bg-stone-100 dark:bg-zinc-950/90" />;
                  }
                  const isLight = (r + c) % 2 === 0;
                  const isSelected = p4Selected && p4Selected[0] === r && p4Selected[1] === c;
                  const isTarget =
                    p4Selected &&
                    getPseudoMoves4(p4Board, p4Selected[0], p4Selected[1], p4Dead).some(
                      ([tr, tc]) => tr === r && tc === c
                    );
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={!!p4Winner || P4_ORDER[p4TurnIdx] !== 'r'}
                      onClick={() => {
                        if (p4Winner || P4_ORDER[p4TurnIdx] !== 'r') return;
                        if (p4Selected) {
                          const targets = getPseudoMoves4(p4Board, p4Selected[0], p4Selected[1], p4Dead);
                          if (targets.some(([tr, tc]) => tr === r && tc === c)) {
                            execute4PlayerMove(p4Selected, [r, c]);
                            return;
                          }
                        }
                        if (cell?.color === 'r') setP4Selected([r, c]);
                        else setP4Selected(null);
                      }}
                      className={`relative flex items-center justify-center text-lg sm:text-xl leading-none select-none ${
                        isSelected
                          ? 'bg-emerald-400/70'
                          : isLight
                          ? 'bg-amber-100 dark:bg-stone-300'
                          : 'bg-amber-700/80 dark:bg-stone-600'
                      }`}
                    >
                      {cell && (
                        <span
                          className="drop-shadow-xs font-bold"
                          style={{ color: P4_COLORS[cell.color] }}
                        >
                          {PIECE_UNICODE[cell.type]}
                        </span>
                      )}
                      {isTarget && (
                        <span className="absolute w-2.5 h-2.5 rounded-full bg-emerald-600/80 pointer-events-none" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">Turn Rotation</h3>
            <div className="space-y-2">
              {P4_ORDER.map((col, idx) => (
                <div
                  key={col}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                    p4TurnIdx === idx && !p4Winner
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 font-bold'
                      : 'border-stone-200 dark:border-zinc-800'
                  } ${p4Dead.has(col) ? 'opacity-45 line-through' : ''}`}
                >
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: P4_COLORS[col] }} />
                    {P4_NAMES[col]}
                  </span>
                  <span>{p4Dead.has(col) ? 'Eliminated' : p4TurnIdx === idx ? 'Moving...' : 'Active'}</span>
                </div>
              ))}
            </div>
            {p4Winner && (
              <div className="p-3 rounded-lg bg-emerald-600 text-white text-xs font-bold text-center">
                Winner: {P4_NAMES[p4Winner]}! (+60 XP / +30 Coins on win)
              </div>
            )}
          </div>
        </div>
      ) : mode === 'bughouse' ? (
        /* ==================== 6. BUGHOUSE 2v2 RELAY ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-2">
            <div className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
              Board A (Your Crazyhouse Board · Drops enabled!)
            </div>
            <ChessBoard
              state={bugBoardA}
              onMove={handleBughouseMove}
              interactive={!bugOver}
              allowedColor="w"
              boardTheme={prefs.boardTheme}
              boardBorder={prefs.boardBorder}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
              lastMove={bugLastA}
            />
            {bugOver && (
              <div className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                {bugOver}
              </div>
            )}
          </div>
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Board B (AI Teammate Playing Black)</span>
                <span className="text-emerald-600 dark:text-emerald-400">Live Relay ON</span>
              </div>
              <div className="flex justify-center">
                <div className="w-full max-w-[300px]">
                  <ChessBoard
                    state={bugBoardB}
                    onMove={() => {}}
                    flipped
                    interactive={false}
                    boardTheme={prefs.boardTheme}
                    pieceSet={prefs.pieceSet}
                    showCoordinates={false}
                  />
                </div>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                Every capture your Black teammate scores on Board B drops directly into your White Crazyhouse reserve on Board A. Click a piece in your reserve to drop it on any empty square!
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== SHARED MODES BOARD (Dungeon / Spells / Portal / Mystery / Monster / Daily) ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            {mode === 'spells' && (
              <div className="w-full max-w-[540px] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={spellCharges.freeze <= 0 || !!gameOverMsg}
                  onClick={() => setActiveSpell((s) => (s === 'freeze' ? null : 'freeze'))}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 ${
                    activeSpell === 'freeze'
                      ? 'border-cyan-500 bg-cyan-500 text-white'
                      : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  Freeze ({spellCharges.freeze})
                </button>
                <button
                  type="button"
                  disabled={spellCharges.shield <= 0 || !!gameOverMsg}
                  onClick={() => setActiveSpell((s) => (s === 'shield' ? null : 'shield'))}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 ${
                    activeSpell === 'shield'
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Shield ({spellCharges.shield})
                </button>
                <button
                  type="button"
                  disabled={spellCharges.teleport <= 0 || !!gameOverMsg}
                  onClick={() => {
                    setTeleportSource(null);
                    setActiveSpell((s) => (s === 'teleport' ? null : 'teleport'));
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 ${
                    activeSpell === 'teleport'
                      ? 'border-fuchsia-500 bg-fuchsia-500 text-white'
                      : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Teleport ({spellCharges.teleport})
                </button>
              </div>
            )}

            <ChessBoard
              state={state}
              onMove={handleSharedPlayerMove}
              interactive={!gameOverMsg && !draftChoices}
              allowedColor="w"
              boardTheme={prefs.boardTheme}
              boardBorder={prefs.boardBorder}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              showLastMove={prefs.showLastMove !== false}
              keyboardCursorEnabled={prefs.keyboardCursor}
              boardFx={prefs.boardFx !== false}
              lastMove={lastMove}
              portalSquares={mode === 'portal' ? ['c4', 'f5'] : []}
              mysteryEnemyColor={mode === 'mystery' ? 'b' : null}
              revealedSquares={mode === 'mystery' ? revealedSquares : null}
              frozenSquares={mode === 'spells' ? frozenSquares : null}
              shieldedSquares={mode === 'spells' ? shieldedSquares : null}
              onSquareCustomAction={mode === 'spells' && activeSpell ? handleSpellClick : undefined}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            {draftChoices && (
              <div className="bg-white dark:bg-zinc-900 border-2 border-amber-500 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Swords className="w-4 h-4 text-amber-500" />
                  Floor {dungeonFloor} Reward — Draft Reinforcement
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {draftChoices.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => handleDraftPick(pt)}
                      className="p-3 rounded-xl border border-stone-200 dark:border-zinc-700 hover:border-emerald-500 bg-stone-50 dark:bg-zinc-950 flex flex-col items-center gap-1.5"
                    >
                      <ChessPiece color="w" type={pt} pieceSet={prefs.pieceSet} className="w-10 h-10" />
                      <span className="text-xs font-semibold uppercase">{pt === 'n' ? 'Knight' : pt === 'b' ? 'Bishop' : 'Rook'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {gameOverMsg && (
              <div className="bg-emerald-600 text-white rounded-xl p-4 space-y-2">
                <div className="text-sm font-bold">{gameOverMsg}</div>
                <div className="flex items-center gap-1.5 text-xs opacity-90">
                  <Coins className="w-3.5 h-3.5" />
                  XP &amp; Caissa Coins awarded on victory!
                </div>
                <button
                  type="button"
                  onClick={() => initMode(mode)}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-white text-emerald-700 text-xs font-bold"
                >
                  Play Again
                </button>
              </div>
            )}

            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2 text-xs text-stone-600 dark:text-zinc-400">
              <div className="font-semibold text-stone-900 dark:text-zinc-100">Arcade Rules &amp; Rewards</div>
              <p>
                {mode === 'dungeon' && 'Survive 5 escalating dungeon floors. Between floors, recruit a Knight, Bishop, or Rook into your warband.'}
                {mode === 'spells' && 'Cast Freeze on enemy pieces, Shield your defenders, or Teleport any non-King piece to safety.'}
                {mode === 'portal' && 'Squares c4 and f5 form a wormhole. Any piece landing on one instantaneously warps to the other if open.'}
                {mode === 'mystery' && 'Black’s army is disguised until a piece moves or gets captured. Scout carefully!'}
                {mode === 'monster' && 'Play as the nimble White King + 4 central Pawns with TWO consecutive moves every turn.'}
                {mode === 'opening_day' && `${dailyOpening.eco} ${dailyOpening.name}: ${dailyOpening.tagline}. Win today to claim bonus XP & Caissa Coins.`}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
