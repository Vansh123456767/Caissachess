import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BoardAnnotation,
  BoardBorderId,
  BoardState,
  BoardThemeId,
  CustomBoardColors,
  Move,
  MoveMethodId,
  PieceColor,
  PieceSetId,
  PieceType,
} from '../types/chess';
import {
  coordToSq,
  FILES,
  findKing,
  getLegalMoves,
  isInCheck,
  moveToSan,
  RANKS,
  sqToCoord,
} from '../engine/chessEngine';
import { ChessPiece } from './ChessPiece';

export const BOARD_THEMES: Record<
  BoardThemeId,
  { name: string; light: string; dark: string; lastMove: string; coordLight: string; coordDark: string }
> = {
  green: {
    name: 'Green',
    light: '#eeeed2',
    dark: '#769656',
    lastMove: 'rgba(246, 246, 105, 0.52)',
    coordLight: '#5a783d',
    coordDark: '#eeeed2',
  },
  wood: {
    name: 'Brown',
    light: '#f0d9b5',
    dark: '#b58863',
    lastMove: 'rgba(205, 210, 106, 0.55)',
    coordLight: '#916745',
    coordDark: '#f0d9b5',
  },
  blue: {
    name: 'Blue',
    light: '#eae9d2',
    dark: '#4b7399',
    lastMove: 'rgba(115, 194, 251, 0.48)',
    coordLight: '#3d5f80',
    coordDark: '#eae9d2',
  },
  'icy-sea': {
    name: 'Icy Sea',
    light: '#f0f1f0',
    dark: '#c4d8e4',
    lastMove: 'rgba(112, 180, 224, 0.48)',
    coordLight: '#5d7c91',
    coordDark: '#365062',
  },
  walnut: {
    name: 'Walnut',
    light: '#c5a076',
    dark: '#7b5836',
    lastMove: 'rgba(219, 175, 86, 0.48)',
    coordLight: '#5f4226',
    coordDark: '#ebd5bc',
  },
  'dark-wood': {
    name: 'Dark Wood',
    light: '#936e4c',
    dark: '#523926',
    lastMove: 'rgba(232, 188, 92, 0.45)',
    coordLight: '#f3e2ce',
    coordDark: '#d8be9e',
  },
  'burled-wood': {
    name: 'Burled Wood',
    light: '#e4c298',
    dark: '#9c5c33',
    lastMove: 'rgba(229, 198, 98, 0.48)',
    coordLight: '#754222',
    coordDark: '#f5e2ca',
  },
  sky: {
    name: 'Sky',
    light: '#efefef',
    dark: '#c2d7e2',
    lastMove: 'rgba(116, 185, 228, 0.46)',
    coordLight: '#607d8b',
    coordDark: '#355160',
  },
  stone: {
    name: 'Stone',
    light: '#c9c8c5',
    dark: '#7a7875',
    lastMove: 'rgba(190, 210, 96, 0.46)',
    coordLight: '#575552',
    coordDark: '#ecebe9',
  },
  bases: {
    name: 'Bases',
    light: '#eeeed2',
    dark: '#a38767',
    lastMove: 'rgba(246, 246, 105, 0.5)',
    coordLight: '#7d654b',
    coordDark: '#eeeed2',
  },
  tournament: {
    name: 'Tournament',
    light: '#eeeed2',
    dark: '#316549',
    lastMove: 'rgba(246, 246, 105, 0.5)',
    coordLight: '#28543c',
    coordDark: '#eeeed2',
  },
  'eight-bit': {
    name: '8-Bit',
    light: '#efefef',
    dark: '#6b9c43',
    lastMove: 'rgba(246, 232, 92, 0.5)',
    coordLight: '#4e752f',
    coordDark: '#efefef',
  },
  emerald: {
    name: 'Emerald',
    light: '#e2f1e7',
    dark: '#2c6e49',
    lastMove: 'rgba(250, 204, 21, 0.45)',
    coordLight: '#1e4d33',
    coordDark: '#e2f1e7',
  },
  marble: {
    name: 'Marble',
    light: '#efefef',
    dark: '#7e919c',
    lastMove: 'rgba(129, 182, 76, 0.44)',
    coordLight: '#54646e',
    coordDark: '#efefef',
  },
  glass: {
    name: 'Glass',
    light: '#e3e8ee',
    dark: '#5e6a77',
    lastMove: 'rgba(129, 182, 76, 0.44)',
    coordLight: '#46505b',
    coordDark: '#e3e8ee',
  },
  graffiti: {
    name: 'Graffiti',
    light: '#dadada',
    dark: '#6c7a89',
    lastMove: 'rgba(250, 204, 21, 0.44)',
    coordLight: '#4a5562',
    coordDark: '#f1f5f9',
  },
  light: {
    name: 'Light',
    light: '#f2f2f2',
    dark: '#d8d8d8',
    lastMove: 'rgba(129, 182, 76, 0.42)',
    coordLight: '#6b7280',
    coordDark: '#4b5563',
  },
  lolz: {
    name: 'Lolz',
    light: '#dadada',
    dark: '#629924',
    lastMove: 'rgba(246, 246, 105, 0.48)',
    coordLight: '#497319',
    coordDark: '#f2f2f2',
  },
  metal: {
    name: 'Metal',
    light: '#d7dbde',
    dark: '#7f8a93',
    lastMove: 'rgba(129, 182, 76, 0.42)',
    coordLight: '#555f68',
    coordDark: '#eef1f3',
  },
  neon: {
    name: 'Neon',
    light: '#40434a',
    dark: '#23262b',
    lastMove: 'rgba(129, 182, 76, 0.48)',
    coordLight: '#d1d5db',
    coordDark: '#9ca3af',
  },
  midnight: {
    name: 'Midnight',
    light: '#273248',
    dark: '#141a29',
    lastMove: 'rgba(56, 189, 248, 0.4)',
    coordLight: '#94a3b8',
    coordDark: '#cbd5e1',
  },
  monochrome: {
    name: 'Newspaper',
    light: '#ffffff',
    dark: '#999999',
    lastMove: 'rgba(129, 182, 76, 0.4)',
    coordLight: '#555555',
    coordDark: '#ffffff',
  },
  orange: {
    name: 'Orange',
    light: '#fce4b2',
    dark: '#d08b18',
    lastMove: 'rgba(255, 240, 120, 0.48)',
    coordLight: '#9c650c',
    coordDark: '#fff6df',
  },
  parchment: {
    name: 'Parchment',
    light: '#e9dfc9',
    dark: '#b8a585',
    lastMove: 'rgba(218, 190, 88, 0.48)',
    coordLight: '#7b6b50',
    coordDark: '#f7f2e7',
  },
  purple: {
    name: 'Purple',
    light: '#efefef',
    dark: '#8877b7',
    lastMove: 'rgba(196, 178, 255, 0.48)',
    coordLight: '#635391',
    coordDark: '#efefef',
  },
  red: {
    name: 'Red',
    light: '#f5dbc3',
    dark: '#bb5746',
    lastMove: 'rgba(250, 210, 96, 0.48)',
    coordLight: '#8e3c2e',
    coordDark: '#fceddf',
  },
  coral: {
    name: 'Coral',
    light: '#f5e6d8',
    dark: '#b86b52',
    lastMove: 'rgba(245, 200, 90, 0.48)',
    coordLight: '#8e4c37',
    coordDark: '#f5e6d8',
  },
  rosewood: {
    name: 'Rosewood',
    light: '#f3dccb',
    dark: '#8d3b32',
    lastMove: 'rgba(251, 191, 36, 0.45)',
    coordLight: '#6b2720',
    coordDark: '#f3dccb',
  },
  sand: {
    name: 'Sand',
    light: '#e3c16f',
    dark: '#b88b4a',
    lastMove: 'rgba(246, 246, 105, 0.45)',
    coordLight: '#7c5c2d',
    coordDark: '#f7ebd1',
  },
  tan: {
    name: 'Tan',
    light: '#e6ccab',
    dark: '#b58863',
    lastMove: 'rgba(225, 210, 98, 0.48)',
    coordLight: '#845d3d',
    coordDark: '#f5e8d7',
  },
  bubblegum: {
    name: 'Bubblegum',
    light: '#f6dde8',
    dark: '#ea7aa0',
    lastMove: 'rgba(255, 232, 130, 0.48)',
    coordLight: '#b34b6f',
    coordDark: '#fff3f8',
  },
  checkers: {
    name: 'Checkers',
    light: '#f2f2f2',
    dark: '#c93430',
    lastMove: 'rgba(250, 204, 21, 0.48)',
    coordLight: '#9d221f',
    coordDark: '#ffffff',
  },
  dash: {
    name: 'Dash',
    light: '#d6dce2',
    dark: '#556475',
    lastMove: 'rgba(129, 182, 76, 0.46)',
    coordLight: '#3f4c5a',
    coordDark: '#edf2f7',
  },
  gold: {
    name: 'Gold',
    light: '#f6e5b9',
    dark: '#b79238',
    lastMove: 'rgba(255, 245, 140, 0.48)',
    coordLight: '#856720',
    coordDark: '#fdf6e2',
  },
  saddle: {
    name: 'Saddle',
    light: '#d7b892',
    dark: '#8b5a2b',
    lastMove: 'rgba(225, 196, 94, 0.45)',
    coordLight: '#663f1c',
    coordDark: '#f3e3ce',
  },
};

export interface ResolvedBoardPalette {
  name: string;
  light: string;
  dark: string;
  lastMove: string;
  coordLight: string;
  coordDark: string;
  isCustom: boolean;
}

function getHexLuminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return 128;
  const r = (parsed >> 16) & 255;
  const g = (parsed >> 8) & 255;
  const b = parsed & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function pickCoordContrast(squareHex: string): string {
  return getHexLuminance(squareHex) > 142 ? '#2b2623' : '#f5f4f0';
}

export const BoardPaletteContext = createContext<CustomBoardColors | null>(null);

export function resolveBoardPalette(
  boardTheme: BoardThemeId = 'green',
  customColors?: CustomBoardColors | null
): ResolvedBoardPalette {
  const preset = BOARD_THEMES[boardTheme] || BOARD_THEMES.green;
  if (customColors && customColors.light && customColors.dark) {
    return {
      name: 'Custom',
      light: customColors.light,
      dark: customColors.dark,
      lastMove: 'rgba(246, 246, 105, 0.48)',
      coordLight: pickCoordContrast(customColors.light),
      coordDark: pickCoordContrast(customColors.dark),
      isCustom: true,
    };
  }
  return { ...preset, isCustom: false };
}

export function useResolvedBoardPalette(
  boardTheme: BoardThemeId = 'green',
  customColors?: CustomBoardColors | null
): ResolvedBoardPalette {
  const contextCustom = useContext(BoardPaletteContext);
  const effectiveCustom = customColors !== undefined ? customColors : contextCustom;
  return useMemo(
    () => resolveBoardPalette(boardTheme, effectiveCustom),
    [boardTheme, effectiveCustom]
  );
}

export interface QueuedPremove {
  from: [number, number];
  to: [number, number];
}

interface ChessBoardProps {
  state: BoardState;
  onMove?: (move: Move) => void;
  flipped?: boolean;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both';
  boardTheme?: BoardThemeId;
  customBoardColors?: CustomBoardColors | null;
  pieceSet?: PieceSetId;
  showCoordinates?: boolean;
  highlightLegal?: boolean;
  showLastMove?: boolean;
  pieceScale?: 'normal' | 'large';
  autoQueen?: boolean;
  confirmMove?: boolean;
  moveMethod?: MoveMethodId;
  blindfold?: boolean;
  blindfoldMode?: 'none' | 'w' | 'b' | 'all' | 'progressive';
  board3d?: boolean;
  boardPxSize?: number;
  onBoardResize?: (px: number) => void;
  castlingStyle?: 'king2' | 'rook' | 'both';
  screenReaderMode?: boolean;
  premove?: QueuedPremove | null;
  onPremoveSet?: (next: QueuedPremove | null) => void;
  premoveQueue?: QueuedPremove[];
  onPremoveQueueChange?: (next: QueuedPremove[]) => void;
  lastMove?: { from?: [number, number] | null; to: [number, number] } | null;
  targetSquares?: string[]; // For lessons
  suggestedArrows?: { from: string; to: string; color?: string }[];
  annotations?: BoardAnnotation;
  onUpdateAnnotations?: (next: BoardAnnotation) => void;
  allowAnnotations?: boolean;
  maxWidthClass?: string;
  fogVisibleSquares?: Set<string> | null;
  duckSquare?: string | null;
  awaitingDuckPlacement?: boolean;
  onDuckPlace?: (sq: string) => void;
  restrictedPieceType?: PieceType | null;
  boardBorder?: BoardBorderId;
  moveBadge?: { sq: string; symbol: '!!' | '!' | '!?' | '?' | '??' } | null;
  controlHeatmap?: number[][] | null;
  hangingSquares?: Set<string> | null;
  threatRadar?: { pins: Set<string>; forks: Set<string> } | null;
  keyboardCursorEnabled?: boolean;
  mysteryEnemyColor?: PieceColor | null;
  revealedSquares?: Set<string> | null;
  portalSquares?: string[];
  frozenSquares?: Set<string> | null;
  shieldedSquares?: Set<string> | null;
  onSquareCustomAction?: (sq: string) => boolean;
  boardFx?: boolean;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  state,
  onMove,
  flipped = false,
  interactive = true,
  allowedColor = 'both',
  boardTheme = 'green',
  customBoardColors,
  pieceSet = 'imperial',
  showCoordinates = true,
  highlightLegal = true,
  showLastMove = true,
  pieceScale = 'normal',
  autoQueen = false,
  confirmMove = false,
  moveMethod = 'both',
  blindfold = false,
  blindfoldMode,
  board3d = false,
  boardPxSize,
  onBoardResize,
  castlingStyle = 'both',
  screenReaderMode = false,
  premove = null,
  onPremoveSet,
  premoveQueue,
  onPremoveQueueChange,
  lastMove = null,
  targetSquares = [],
  suggestedArrows = [],
  annotations,
  onUpdateAnnotations,
  allowAnnotations = false,
  maxWidthClass = 'max-w-[540px]',
  fogVisibleSquares = null,
  duckSquare = null,
  awaitingDuckPlacement = false,
  onDuckPlace,
  restrictedPieceType = null,
  boardBorder = 'classic',
  moveBadge = null,
  controlHeatmap = null,
  hangingSquares = null,
  threatRadar = null,
  keyboardCursorEnabled = false,
  mysteryEnemyColor = null,
  revealedSquares = null,
  portalSquares = [],
  frozenSquares = null,
  shieldedSquares = null,
  onSquareCustomAction,
  boardFx = false,
}) => {
  const [selectedSq, setSelectedSq] = useState<[number, number] | null>(null);
  const [selectedDrop, setSelectedDrop] = useState<Exclude<PieceType, 'k'> | null>(null);
  const [cursorSq, setCursorSq] = useState<[number, number] | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{ move: Move; san: string } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{
    from: [number, number];
    to: [number, number];
    candidates: Move[];
  } | null>(null);
  const [liveSpeechText, setLiveSpeechText] = useState<string>('');
  const [customPx, setCustomPx] = useState<number | null>(() => {
    if (typeof boardPxSize === 'number') return boardPxSize;
    try {
      const saved = Number(localStorage.getItem('caissa_board_px_v1'));
      return Number.isFinite(saved) && saved >= 300 && saved <= 760 ? saved : null;
    } catch {
      return null;
    }
  });
  const effectiveBoardPx = typeof boardPxSize === 'number' ? boardPxSize : customPx;
  const boardWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedSq(null);
    setSelectedDrop(null);
    setPendingConfirm(null);
  }, [state.turn, state.fullmoveNumber]);

  const rightClickStart = useRef<string | null>(null);
  const theme = useResolvedBoardPalette(boardTheme, customBoardColors);

  const legalMoves = useMemo(() => {
    if (!interactive || awaitingDuckPlacement) return [];
    if (allowedColor !== 'both' && state.turn !== allowedColor) return [];
    const base = getLegalMoves(state);
    return base.filter((m) => {
      if (restrictedPieceType && m.piece !== restrictedPieceType) return false;
      if (duckSquare) {
        const destSq = coordToSq(m.to[0], m.to[1]);
        if (destSq === duckSquare) return false;
      }
      return true;
    });
  }, [state, interactive, allowedColor, awaitingDuckPlacement, restrictedPieceType, duckSquare]);

  const checkSq = useMemo(() => {
    if (!isInCheck(state.board, state.turn, state.variant)) return null;
    return findKing(state.board, state.turn);
  }, [state]);

  const movesFromSelected = useMemo(() => {
    if (selectedDrop) {
      return legalMoves.filter((m) => m.isDrop && m.piece === selectedDrop);
    }
    if (!selectedSq) return [];
    return legalMoves.filter(
      (m) => !m.isDrop && m.from && m.from[0] === selectedSq[0] && m.from[1] === selectedSq[1]
    );
  }, [legalMoves, selectedSq, selectedDrop]);

  const canPremoveNow =
    interactive &&
    allowedColor !== 'both' &&
    state.turn !== allowedColor &&
    (!!onPremoveSet || !!onPremoveQueueChange);

  const effectivePremoveQueue = useMemo(() => {
    if (premoveQueue) return premoveQueue;
    return premove ? [premove] : [];
  }, [premoveQueue, premove]);

  const getPremoveTargets = (
    board: (typeof state.board),
    r: number,
    c: number,
    color: PieceColor
  ): [number, number][] => {
    const p = board[r]?.[c];
    if (!p || p.color !== color) return [];
    const targets: [number, number][] = [];
    const pushIfInBounds = (nr: number, nc: number) => {
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && (nr !== r || nc !== c)) {
        targets.push([nr, nc]);
      }
    };
    const addRays = (dirs: [number, number][]) => {
      for (const [dr, dc] of dirs) {
        for (let step = 1; step < 8; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
          targets.push([nr, nc]);
        }
      }
    };

    switch (p.type) {
      case 'p': {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        pushIfInBounds(r + dir, c);
        if (r === startRow) pushIfInBounds(r + 2 * dir, c);
        pushIfInBounds(r + dir, c - 1);
        pushIfInBounds(r + dir, c + 1);
        break;
      }
      case 'n': {
        for (const [dr, dc] of [
          [-2, -1],
          [-2, 1],
          [-1, -2],
          [-1, 2],
          [1, -2],
          [1, 2],
          [2, -1],
          [2, 1],
        ]) {
          pushIfInBounds(r + dr, c + dc);
        }
        break;
      }
      case 'b':
        addRays([
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ]);
        break;
      case 'r':
        addRays([
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]);
        break;
      case 'q':
        addRays([
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]);
        break;
      case 'k': {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr !== 0 || dc !== 0) pushIfInBounds(r + dr, c + dc);
          }
        }
        const homeRank = color === 'w' ? 7 : 0;
        if (r === homeRank && c === 4) {
          pushIfInBounds(homeRank, 2);
          pushIfInBounds(homeRank, 6);
        }
        break;
      }
    }
    return targets;
  };

  const { premoveBoard, premoveLandedCoords } = useMemo(() => {
    if (!canPremoveNow || effectivePremoveQueue.length === 0) {
      return { premoveBoard: state.board, premoveLandedCoords: new Set<string>() };
    }
    const copy = state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    const landed = new Set<string>();
    for (const pq of effectivePremoveQueue) {
      const [fr, fc] = pq.from;
      const [tr, tc] = pq.to;
      const moving = copy[fr]?.[fc];
      if (!moving) continue;
      copy[fr][fc] = null;
      const isBackRankPromo = moving.type === 'p' && (tr === 0 || tr === 7);
      copy[tr][tc] = isBackRankPromo ? { ...moving, type: 'q' } : { ...moving };
      landed.add(`${tr},${tc}`);
    }
    return { premoveBoard: copy, premoveLandedCoords: landed };
  }, [canPremoveNow, effectivePremoveQueue, state.board]);

  const premoveTargetsFromSelected = useMemo(() => {
    if (!canPremoveNow || !selectedSq) return [];
    return getPremoveTargets(premoveBoard, selectedSq[0], selectedSq[1], allowedColor);
  }, [canPremoveNow, selectedSq, allowedColor, premoveBoard]);

  const queuePremove = (item: QueuedPremove) => {
    if (onPremoveQueueChange) {
      onPremoveQueueChange([...effectivePremoveQueue.slice(-4), item]);
    } else {
      onPremoveSet?.(item);
    }
  };

  const clearPremoves = () => {
    if (onPremoveQueueChange) onPremoveQueueChange([]);
    onPremoveSet?.(null);
  };

  const dispatchOrConfirmMove = (mv: Move) => {
    setSelectedSq(null);
    setSelectedDrop(null);
    if (confirmMove) {
      const san = moveToSan(state, mv, legalMoves);
      setPendingConfirm({ move: mv, san });
    } else {
      onMove?.(mv);
    }
  };

  const tryExecuteMoves = (
    matching: Move[],
    from?: [number, number],
    to?: [number, number],
    forceAutoQueen = false
  ) => {
    if (matching.length === 0) return false;
    if (matching.length === 1) {
      dispatchOrConfirmMove(matching[0]);
      return true;
    }
    if (autoQueen || forceAutoQueen) {
      const queenMove = matching.find((m) => m.promotion === 'q') || matching[0];
      dispatchOrConfirmMove(queenMove);
      return true;
    }
    if (from && to) {
      setPendingPromo({ from, to, candidates: matching });
      return true;
    }
    return false;
  };

  // Support castling either by moving King 2 squares or dropping/clicking King onto friendly Rook
  const findCastleByRookTarget = (fromSq: [number, number], toR: number, toC: number): Move | null => {
    if (castlingStyle === 'king2') return null;
    const srcPiece = state.board[fromSq[0]]?.[fromSq[1]];
    const dstPiece = state.board[toR]?.[toC];
    if (!srcPiece || srcPiece.type !== 'k' || !dstPiece || dstPiece.type !== 'r' || dstPiece.color !== srcPiece.color) {
      return null;
    }
    const castleSide: 'K' | 'Q' = toC > fromSq[1] ? 'K' : 'Q';
    return movesFromSelected.find((m) => m.isCastle === castleSide) || null;
  };

  const handleSquareClick = (r: number, c: number, modAutoQueen = false) => {
    if (!interactive) return;
    const sq = coordToSq(r, c);
    if (onSquareCustomAction && onSquareCustomAction(sq)) {
      return;
    }
    if (awaitingDuckPlacement && onDuckPlace) {
      if (!state.board[r][c] && sq !== duckSquare) {
        onDuckPlace(sq);
      }
      return;
    }
    if (moveMethod === 'drag') return;
    if (pendingConfirm) return;

    // Handle Chess.com-style Premove Selection when waiting for opponent
    if (canPremoveNow) {
      const piece = premoveBoard[r][c];
      if (selectedSq) {
        if (selectedSq[0] === r && selectedSq[1] === c) {
          setSelectedSq(null);
          return;
        }
        const isReachableTarget = premoveTargetsFromSelected.some(
          ([tr, tc]) => tr === r && tc === c
        );
        if (isReachableTarget) {
          queuePremove({ from: selectedSq, to: [r, c] });
          setSelectedSq(null);
          return;
        }
        if (piece && piece.color === allowedColor) {
          setSelectedSq([r, c]);
          return;
        }
        setSelectedSq(null);
        clearPremoves();
        return;
      }
      if (piece && piece.color === allowedColor) {
        setSelectedSq([r, c]);
      } else {
        clearPremoves();
      }
      return;
    }

    if (!onMove) return;
    if (allowedColor !== 'both' && state.turn !== allowedColor) return;

    // 1. If a Crazyhouse drop piece is selected
    if (selectedDrop) {
      const dropMatch = legalMoves.filter(
        (m) => m.isDrop && m.piece === selectedDrop && m.to[0] === r && m.to[1] === c
      );
      if (dropMatch.length > 0) {
        tryExecuteMoves(dropMatch, undefined, undefined, modAutoQueen);
        return;
      }
      setSelectedDrop(null);
    }

    // 2. If a board square is already selected, try moving there (including King-onto-Rook castling)
    if (selectedSq) {
      if (selectedSq[0] === r && selectedSq[1] === c) {
        setSelectedSq(null);
        return;
      }
      const rookCastle = findCastleByRookTarget(selectedSq, r, c);
      if (rookCastle) {
        dispatchOrConfirmMove(rookCastle);
        return;
      }
      const matching = movesFromSelected.filter((m) => {
        if (m.to[0] !== r || m.to[1] !== c) return false;
        if (castlingStyle === 'rook' && m.isCastle && state.variant === 'standard') return false;
        return true;
      });
      if (matching.length > 0) {
        tryExecuteMoves(matching, selectedSq, [r, c], modAutoQueen);
        return;
      }
    }

    // 3. Otherwise select piece on this square if it belongs to turn
    const piece = state.board[r][c];
    if (
      piece &&
      piece.color === state.turn &&
      (!restrictedPieceType || piece.type === restrictedPieceType)
    ) {
      setSelectedSq([r, c]);
      setSelectedDrop(null);
    } else {
      setSelectedSq(null);
    }
  };

  const handleDragStart = (r: number, c: number, e: React.DragEvent) => {
    if (!interactive || awaitingDuckPlacement || moveMethod === 'click' || pendingConfirm) {
      e.preventDefault();
      return;
    }
    const p = canPremoveNow ? premoveBoard[r][c] : state.board[r][c];
    if (canPremoveNow) {
      if (!p || p.color !== allowedColor) {
        e.preventDefault();
        return;
      }
      setSelectedSq([r, c]);
      setSelectedDrop(null);
      e.dataTransfer.setData('text/plain', `${r},${c}`);
      return;
    }
    if (allowedColor !== 'both' && state.turn !== allowedColor) {
      e.preventDefault();
      return;
    }
    if (!p || p.color !== state.turn || (restrictedPieceType && p.type !== restrictedPieceType)) {
      e.preventDefault();
      return;
    }
    setSelectedSq([r, c]);
    setSelectedDrop(null);
    e.dataTransfer.setData('text/plain', `${r},${c}`);
  };

  const handleDropOnSquare = (r: number, c: number, e: React.DragEvent) => {
    e.preventDefault();
    if (!interactive || moveMethod === 'click' || pendingConfirm) return;
    const modAutoQueen = e.ctrlKey || e.shiftKey;
    const raw = e.dataTransfer.getData('text/plain');
    if (canPremoveNow) {
      const [fr, fc] = raw.split(',').map((n) => parseInt(n, 10));
      if (!isNaN(fr) && !isNaN(fc) && (fr !== r || fc !== c)) {
        const validTargets = getPremoveTargets(premoveBoard, fr, fc, allowedColor);
        if (validTargets.some(([tr, tc]) => tr === r && tc === c)) {
          queuePremove({ from: [fr, fc], to: [r, c] });
        }
      }
      setSelectedSq(null);
      return;
    }
    if (!onMove) return;
    if (raw.startsWith('drop:')) {
      const pt = raw.slice(5) as Exclude<PieceType, 'k'>;
      const matching = legalMoves.filter(
        (m) => m.isDrop && m.piece === pt && m.to[0] === r && m.to[1] === c
      );
      if (matching.length > 0) {
        tryExecuteMoves(matching, undefined, undefined, modAutoQueen);
      }
      return;
    }
    const [fr, fc] = raw.split(',').map((n) => parseInt(n, 10));
    if (isNaN(fr) || isNaN(fc)) return;
    const rookCastle = findCastleByRookTarget([fr, fc], r, c);
    if (rookCastle) {
      dispatchOrConfirmMove(rookCastle);
      return;
    }
    const matching = legalMoves.filter(
      (m) => !m.isDrop && m.from && m.from[0] === fr && m.from[1] === fc && m.to[0] === r && m.to[1] === c
    );
    if (matching.length > 0) {
      tryExecuteMoves(matching, [fr, fc], [r, c], modAutoQueen);
    }
  };

  const handleMouseDownRight = (r: number, c: number, e: React.MouseEvent) => {
    if (e.button === 2 && canPremoveNow && effectivePremoveQueue.length > 0) {
      clearPremoves();
      setSelectedSq(null);
      return;
    }
    if (!allowAnnotations || e.button !== 2) return;
    rightClickStart.current = coordToSq(r, c);
  };

  const handleMouseUpRight = (r: number, c: number, e: React.MouseEvent) => {
    if (!allowAnnotations || e.button !== 2 || !onUpdateAnnotations) return;
    const endSq = coordToSq(r, c);
    const startSq = rightClickStart.current;
    rightClickStart.current = null;
    if (!startSq) return;

    // Lichess 4-color brushes: Shift=Red, Alt=Blue, Shift+Alt=Yellow, Plain=Green
    const brushArrow =
      e.shiftKey && e.altKey
        ? '#f59e0b'
        : e.shiftKey
        ? '#ef4444'
        : e.altKey
        ? '#3b82f6'
        : '#10b981';
    const brushSquare =
      e.shiftKey && e.altKey
        ? 'rgba(245, 158, 11, 0.52)'
        : e.shiftKey
        ? 'rgba(239, 68, 68, 0.52)'
        : e.altKey
        ? 'rgba(59, 130, 246, 0.52)'
        : 'rgba(16, 185, 129, 0.52)';

    const current = annotations || { arrows: [], squares: [] };
    if (startSq === endSq) {
      const exists = current.squares.some((s) => s.square === endSq);
      const nextSquares = exists
        ? current.squares.filter((s) => s.square !== endSq)
        : [...current.squares, { square: endSq, color: brushSquare }];
      onUpdateAnnotations({ ...current, squares: nextSquares });
    } else {
      const exists = current.arrows.some((a) => a.from === startSq && a.to === endSq);
      const nextArrows = exists
        ? current.arrows.filter((a) => !(a.from === startSq && a.to === endSq))
        : [...current.arrows, { from: startSq, to: endSq, color: brushArrow }];
      onUpdateAnnotations({ ...current, arrows: nextArrows });
    }
  };

  const displayRows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const getArrowCenterPct = (sq: string) => {
    const [r, c] = sqToCoord(sq);
    const vr = flipped ? 7 - r : r;
    const vc = flipped ? 7 - c : c;
    return { x: vc * 12.5 + 6.25, y: vr * 12.5 + 6.25 };
  };

  const allArrows = [
    ...suggestedArrows.map((a) => ({ from: a.from, to: a.to, color: a.color || '#059669' })),
    ...(annotations?.arrows || []),
  ];

  const renderPocket = (color: PieceColor) => {
    if (state.variant !== 'crazyhouse') return null;
    const pocket = state.pockets[color];
    const types: Exclude<PieceType, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];
    const canPick = interactive && state.turn === color && (allowedColor === 'both' || allowedColor === color);

    return (
      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
        <span className="text-xs font-medium text-stone-600 dark:text-zinc-400">
          {color === 'w' ? 'White Pocket' : 'Black Pocket'}
        </span>
        <div className="flex items-center gap-1.5">
          {types.map((pt) => {
            const count = pocket[pt];
            const isSelected = selectedDrop === pt && state.turn === color;
            return (
              <button
                key={pt}
                type="button"
                disabled={!canPick || count === 0}
                draggable={canPick && count > 0}
                onDragStart={(e) => {
                  if (!canPick || count === 0) return;
                  e.dataTransfer.setData('text/plain', `drop:${pt}`);
                  setSelectedDrop(pt);
                  setSelectedSq(null);
                }}
                onClick={() => {
                  if (!canPick || count === 0) return;
                  setSelectedDrop(isSelected ? null : pt);
                  setSelectedSq(null);
                }}
                className={`relative w-8 h-8 rounded flex items-center justify-center transition-all ${
                  count > 0 ? 'opacity-100' : 'opacity-25 cursor-default'
                } ${
                  isSelected
                    ? 'bg-emerald-500/25 ring-2 ring-emerald-500'
                    : canPick && count > 0
                    ? 'hover:bg-stone-200 dark:hover:bg-zinc-800 cursor-pointer'
                    : ''
                }`}
                title={count > 0 ? `Drop ${pt.toUpperCase()} (${count})` : undefined}
              >
                <ChessPiece color={color} type={pt} pieceSet={pieceSet} className="w-6 h-6" />
                {count > 1 && (
                  <span className="absolute -top-1 -right-1 text-[10px] font-mono font-bold bg-stone-800 text-white dark:bg-zinc-100 dark:text-zinc-900 px-1 rounded">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (!keyboardCursorEnabled || !interactive) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const key = e.key.toLowerCase();
      if (!['w', 'a', 's', 'd', ' ', 'enter'].includes(key)) return;
      if (key === ' ' || key === 'enter') {
        if (cursorSq) {
          e.preventDefault();
          handleSquareClick(cursorSq[0], cursorSq[1]);
        }
        return;
      }
      e.preventDefault();
      const sign = flipped ? -1 : 1;
      setCursorSq((prev) => {
        const [r, c] = prev || [flipped ? 1 : 6, 4];
        let nr = r;
        let nc = c;
        if (key === 'w') nr -= sign;
        if (key === 's') nr += sign;
        if (key === 'a') nc -= sign;
        if (key === 'd') nc += sign;
        return [Math.max(0, Math.min(7, nr)), Math.max(0, Math.min(7, nc))];
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!screenReaderMode) return;
    const pieceWord = (t: PieceType) =>
      ({ p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' })[t];
    const readSide = (color: PieceColor) => {
      const list: string[] = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = state.board[r][c];
          if (p && p.color === color) list.push(`${pieceWord(p.type)} on ${coordToSq(r, c)}`);
        }
      }
      return list.join(', ');
    };
    const speakText = (txt: string) => {
      setLiveSpeechText(txt);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(txt));
        } catch {
          // ignore speech errors
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'o') {
        const mine = allowedColor === 'b' ? 'b' : 'w';
        speakText(`Own pieces (${mine === 'w' ? 'White' : 'Black'}): ${readSide(mine)}`);
      } else if (k === 'p') {
        const opp = allowedColor === 'b' ? 'w' : 'b';
        speakText(`Opponent pieces (${opp === 'w' ? 'White' : 'Black'}): ${readSide(opp)}`);
      } else if (k === 'l') {
        if (lastMove) {
          speakText(
            `Last move: ${lastMove.from ? `${coordToSq(lastMove.from[0], lastMove.from[1])} to ` : ''}${coordToSq(lastMove.to[0], lastMove.to[1])}`
          );
        } else {
          speakText('No moves played yet.');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screenReaderMode, state.board, allowedColor, lastMove]);

  const startBoardCornerResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = boardWrapRef.current?.getBoundingClientRect().width || effectiveBoardPx || 500;
    const onMoveResize = (mv: PointerEvent) => {
      const next = Math.max(300, Math.min(760, Math.round(startW + (mv.clientX - startX))));
      setCustomPx(next);
      onBoardResize?.(next);
    };
    const onUpResize = () => {
      window.removeEventListener('pointermove', onMoveResize);
      window.removeEventListener('pointerup', onUpResize);
      try {
        if (boardWrapRef.current) {
          const w = Math.round(boardWrapRef.current.getBoundingClientRect().width);
          localStorage.setItem('caissa_board_px_v1', String(w));
        }
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener('pointermove', onMoveResize);
    window.addEventListener('pointerup', onUpResize);
  };

  const borderFrameClass =
    boardBorder === 'gold-trim'
      ? 'border-2 border-amber-500/80 ring-2 ring-amber-400/30 shadow-lg'
      : boardBorder === 'neon-glow'
      ? 'border-2 border-cyan-400/80 ring-2 ring-cyan-500/30 shadow-[0_0_24px_rgba(34,211,238,0.28)]'
      : 'border border-stone-300 dark:border-zinc-700 shadow-md';

  const isPieceHiddenByBlindfold = (color: PieceColor): boolean => {
    if (blindfold || blindfoldMode === 'all') return true;
    if (blindfoldMode === 'w' && color === 'w') return true;
    if (blindfoldMode === 'b' && color === 'b') return true;
    if (blindfoldMode === 'progressive' && state.fullmoveNumber >= 2) return true;
    return false;
  };

  return (
    <div
      ref={boardWrapRef}
      style={effectiveBoardPx ? { maxWidth: `${effectiveBoardPx}px` } : undefined}
      className={`w-full ${effectiveBoardPx ? '' : maxWidthClass} flex flex-col gap-1.5 select-none`}
    >
      {screenReaderMode && (
        <div role="status" aria-live="polite" className="sr-only">
          {liveSpeechText}
        </div>
      )}
      {renderPocket(flipped ? 'w' : 'b')}

      <div
        style={
          board3d
            ? {
                transform: 'perspective(980px) rotateX(14deg)',
                transformOrigin: 'center center',
                boxShadow: '0 22px 35px -12px rgba(0,0,0,0.45)',
              }
            : undefined
        }
        className={`relative w-full aspect-square rounded-lg overflow-hidden transition-transform duration-300 ${borderFrameClass} ${
          boardFx && checkSq ? 'ring-2 ring-red-500/60' : ''
        }`}
        onContextMenu={(e) => {
          if (allowAnnotations || canPremoveNow) e.preventDefault();
        }}
      >
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
          {displayRows.map((r, vrIdx) =>
            displayCols.map((c, vcIdx) => {
              const isLight = (r + c) % 2 === 0;
              const sq = coordToSq(r, c);
              const piece = canPremoveNow ? premoveBoard[r][c] : state.board[r][c];
              const isGhostPremovePiece = canPremoveNow && premoveLandedCoords.has(`${r},${c}`);
              const isSelected = selectedSq && selectedSq[0] === r && selectedSq[1] === c;
              const premoveIdx = effectivePremoveQueue.findIndex(
                (pq) =>
                  (pq.from[0] === r && pq.from[1] === c) ||
                  (pq.to[0] === r && pq.to[1] === c)
              );
              const premoveDestStep = effectivePremoveQueue.findIndex(
                (pq) => pq.to[0] === r && pq.to[1] === c
              );
              const isPremoveSq = premoveIdx >= 0;
              const isLast =
                showLastMove &&
                lastMove &&
                ((lastMove.from && lastMove.from[0] === r && lastMove.from[1] === c) ||
                  (lastMove.to[0] === r && lastMove.to[1] === c));
              const isPremoveTarget =
                highlightLegal &&
                canPremoveNow &&
                premoveTargetsFromSelected.some(([tr, tc]) => tr === r && tc === c);
              const isTarget =
                highlightLegal && movesFromSelected.some((m) => m.to[0] === r && m.to[1] === c);
              const isInCheckSq = checkSq && checkSq[0] === r && checkSq[1] === c;
              const isLessonTarget = targetSquares.includes(sq);
              const isKothCenter =
                state.variant === 'kingOfTheHill' && ['d4', 'd5', 'e4', 'e5'].includes(sq);
              const annotatedSq = annotations?.squares.find((s) => s.square === sq);
              const isFogHidden = fogVisibleSquares !== null && !fogVisibleSquares.has(sq);
              const isDuckSq = duckSquare === sq;
              const canDropDuckHere = awaitingDuckPlacement && !piece && !isDuckSq;
              const isCursorSq =
                keyboardCursorEnabled && cursorSq && cursorSq[0] === r && cursorSq[1] === c;
              const heatmapVal = controlHeatmap ? controlHeatmap[r]?.[c] ?? 0 : 0;
              const isHangingSq = hangingSquares ? hangingSquares.has(sq) : false;
              const isPinnedSq = threatRadar ? threatRadar.pins.has(sq) : false;
              const isForkedSq = threatRadar ? threatRadar.forks.has(sq) : false;
              const isPortalSq = portalSquares.includes(sq);
              const isFrozenSq = frozenSquares ? frozenSquares.has(sq) : false;
              const isShieldedSq = shieldedSquares ? shieldedSquares.has(sq) : false;
              const sqBadge = moveBadge && moveBadge.sq === sq ? moveBadge.symbol : null;
              const isMysteryHidden =
                !!piece &&
                !!mysteryEnemyColor &&
                piece.color === mysteryEnemyColor &&
                piece.type !== 'k' &&
                (!revealedSquares || !revealedSquares.has(sq));

              return (
                <div
                  key={sq}
                  onClick={(e) => handleSquareClick(r, c, e.ctrlKey || e.shiftKey)}
                  onMouseDown={(e) => handleMouseDownRight(r, c, e)}
                  onMouseUp={(e) => handleMouseUpRight(r, c, e)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropOnSquare(r, c, e)}
                  aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                  style={{
                    backgroundColor: isLight ? theme.light : theme.dark,
                  }}
                  className="relative flex items-center justify-center cursor-pointer"
                >
                  {/* Board Control Heatmap Overlay */}
                  {controlHeatmap && heatmapVal !== 0 && (
                    <div
                      className={`absolute inset-0 pointer-events-none ${
                        heatmapVal > 0 ? 'bg-emerald-500/28' : 'bg-rose-500/28'
                      }`}
                    />
                  )}

                  {/* Last Move tint */}
                  {isLast && !isFogHidden && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: theme.lastMove }}
                    />
                  )}

                  {/* Chess.com-style crimson Queued Premove tint */}
                  {isPremoveSq && (
                    <div className="absolute inset-0 bg-red-500/45 dark:bg-red-500/50 pointer-events-none" />
                  )}

                  {/* Step badge when multiple premoves are chained */}
                  {effectivePremoveQueue.length > 1 && premoveDestStep >= 0 && (
                    <span className="absolute top-0.5 right-0.5 z-20 px-1 rounded bg-red-700/90 text-white font-mono text-[9px] font-bold leading-tight pointer-events-none">
                      {premoveDestStep + 1}
                    </span>
                  )}

                  {/* Portal Square Glow */}
                  {isPortalSq && (
                    <div className="absolute inset-1 rounded-full border-2 border-dashed border-fuchsia-500 bg-fuchsia-500/20 animate-pulse pointer-events-none" />
                  )}

                  {/* Frozen / Shielded Spell FX */}
                  {isFrozenSq && (
                    <div className="absolute inset-0.5 rounded border-2 border-cyan-400 bg-cyan-400/25 pointer-events-none z-15" />
                  )}
                  {isShieldedSq && (
                    <div className="absolute inset-0.5 rounded-full border-2 border-amber-400 bg-amber-400/20 pointer-events-none z-15" />
                  )}

                  {/* Hanging / Pinned / Forked Threat Radar markers */}
                  {isHangingSq && (
                    <div
                      className="absolute inset-1 rounded-md border-2 border-rose-500/85 pointer-events-none z-15"
                      title="Undefended hanging piece"
                    />
                  )}
                  {isPinnedSq && (
                    <div
                      className="absolute inset-1 rounded-full border-2 border-indigo-500/90 pointer-events-none z-15"
                      title="Absolute Pin to King"
                    />
                  )}
                  {isForkedSq && (
                    <div
                      className="absolute inset-1 rounded-md border-2 border-dashed border-amber-500/95 pointer-events-none z-15"
                      title="Multi-Piece Fork Target"
                    />
                  )}

                  {/* Keyboard cursor indicator */}
                  {isCursorSq && (
                    <div className="absolute inset-0.5 ring-2 ring-inset ring-sky-400 bg-sky-400/20 pointer-events-none z-20" />
                  )}

                  {/* Selected square tint */}
                  {isSelected && (
                    <div
                      className={`absolute inset-0 pointer-events-none ${
                        canPremoveNow
                          ? 'bg-red-500/55 ring-2 ring-inset ring-red-300/80'
                          : 'bg-emerald-500/40'
                      }`}
                    />
                  )}

                  {/* Duck Placement Prompt */}
                  {canDropDuckHere && (
                    <div className="absolute inset-1.5 rounded-full border border-dashed border-amber-500/70 bg-amber-400/15 hover:bg-amber-400/35 transition-colors pointer-events-none" />
                  )}

                  {/* King of the Hill center target */}
                  {isKothCenter && (
                    <div className="absolute inset-1.5 border border-dashed border-amber-700/45 rounded pointer-events-none" />
                  )}

                  {/* Lesson target indicator */}
                  {isLessonTarget && (
                    <div className="absolute inset-1 border-2 border-emerald-500 rounded-md pointer-events-none" />
                  )}

                  {/* User right-click annotation */}
                  {annotatedSq && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: annotatedSq.color }}
                    />
                  )}

                  {/* Check radial glow */}
                  {isInCheckSq && !isFogHidden && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.35) 55%, transparent 78%)',
                      }}
                    />
                  )}

                  {/* Brilliant / Great / Blunder Move Badge */}
                  {sqBadge && (
                    <span
                      className={`absolute top-0.5 right-0.5 z-25 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] font-extrabold text-white shadow-md pointer-events-none ${
                        sqBadge === '!!'
                          ? 'bg-cyan-500 ring-2 ring-cyan-200 animate-bounce'
                          : sqBadge === '!'
                          ? 'bg-sky-600'
                          : sqBadge === '!?'
                          ? 'bg-emerald-600'
                          : sqBadge === '?'
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                      }`}
                    >
                      {sqBadge}
                    </span>
                  )}

                  {/* Coordinates */}
                  {showCoordinates && vcIdx === 0 && (
                    <span
                      className="absolute top-0.5 left-1 text-[10px] font-mono font-semibold leading-none pointer-events-none z-20"
                      style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                    >
                      {RANKS[r]}
                    </span>
                  )}
                  {showCoordinates && vrIdx === 7 && (
                    <span
                      className="absolute bottom-0.5 right-1 text-[10px] font-mono font-semibold leading-none pointer-events-none z-20"
                      style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                    >
                      {FILES[c]}
                    </span>
                  )}

                  {/* Piece */}
                  {piece && !isPieceHiddenByBlindfold(piece.color) && !isFogHidden && (
                    <div
                      draggable={
                        interactive &&
                        !awaitingDuckPlacement &&
                        moveMethod !== 'click' &&
                        !pendingConfirm &&
                        !isFrozenSq &&
                        (!restrictedPieceType || piece.type === restrictedPieceType) &&
                        (allowedColor === 'both' || allowedColor === state.turn || canPremoveNow)
                      }
                      onDragStart={(e) => handleDragStart(r, c, e)}
                      style={
                        board3d
                          ? { filter: 'drop-shadow(0 5px 3px rgba(0,0,0,0.42))', transform: 'translateY(-3%) scale(1.04)' }
                          : undefined
                      }
                      className={`relative z-10 transition-transform duration-100 active:scale-105 ${
                        pieceScale === 'large' ? 'w-[94%] h-[94%]' : 'w-[86%] h-[86%]'
                      } ${isGhostPremovePiece ? 'opacity-80' : ''}`}
                    >
                      {isMysteryHidden ? (
                        <div className="w-full h-full rounded-full bg-zinc-800/90 border-2 border-zinc-500 flex items-center justify-center text-white font-bold text-sm shadow">
                          ?
                        </div>
                      ) : (
                        <ChessPiece color={piece.color} type={piece.type} pieceSet={pieceSet} />
                      )}
                    </div>
                  )}

                  {/* Duck Blocker Piece */}
                  {isDuckSq && !isFogHidden && (
                    <div
                      className="relative z-10 w-[78%] h-[78%] flex items-center justify-center pointer-events-none drop-shadow-sm"
                      title="Duck (blocks movement & captures)"
                    >
                      <svg viewBox="0 0 64 64" className="w-full h-full">
                        <circle cx="34" cy="40" r="16" fill="#fbbf24" stroke="#92400e" strokeWidth="3" />
                        <circle cx="24" cy="22" r="11" fill="#fcd34d" stroke="#92400e" strokeWidth="3" />
                        <path d="M13 21 L5 24 L14 27 Z" fill="#f97316" stroke="#92400e" strokeWidth="2" />
                        <circle cx="21" cy="20" r="2" fill="#1c1917" />
                        <path d="M29 37 Q38 34 45 41 Q38 45 29 41 Z" fill="#f59e0b" />
                      </svg>
                    </div>
                  )}

                  {/* Fog of War Mist */}
                  {isFogHidden && (
                    <div
                      className="absolute inset-0 z-15 bg-zinc-950/88 backdrop-blur-[2px] flex items-center justify-center pointer-events-none border border-zinc-900/40"
                      title="Hidden in Fog of War"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-700/60" />
                    </div>
                  )}

                  {/* Legal / Premove target indicator */}
                  {(isTarget || isPremoveTarget) && !piece && !isDuckSq && (
                    <div
                      className={`relative z-20 w-3.5 h-3.5 rounded-full pointer-events-none ${
                        isPremoveTarget ? 'bg-red-600/45' : 'bg-zinc-900/25'
                      }`}
                    />
                  )}
                  {(isTarget || isPremoveTarget) && piece && (
                    <div
                      className={`absolute inset-1 z-20 rounded-full border-[3.5px] pointer-events-none ${
                        isPremoveTarget ? 'border-red-600/55' : 'border-zinc-900/30'
                      }`}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* SVG Arrow Overlay */}
        {allArrows.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
          >
            <defs>
              <marker
                id="arrowhead-emerald"
                markerWidth="4"
                markerHeight="4"
                refX="2.5"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill="#059669" />
              </marker>
              <marker
                id="arrowhead-amber"
                markerWidth="4"
                markerHeight="4"
                refX="2.5"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill="#f59e0b" />
              </marker>
              <marker
                id="arrowhead-red"
                markerWidth="4"
                markerHeight="4"
                refX="2.5"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill="#ef4444" />
              </marker>
              <marker
                id="arrowhead-blue"
                markerWidth="4"
                markerHeight="4"
                refX="2.5"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill="#3b82f6" />
              </marker>
            </defs>
            {allArrows.map((arrow, i) => {
              const p1 = getArrowCenterPct(arrow.from);
              const p2 = getArrowCenterPct(arrow.to);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const endX = p2.x - (dx / len) * 2.2;
              const endY = p2.y - (dy / len) * 2.2;
              const isAmber = arrow.color.includes('d977') || arrow.color.includes('f59e') || arrow.color.includes('amber');
              const isRed = arrow.color.includes('dc26') || arrow.color.includes('ef44') || arrow.color.includes('red');
              const isBlue = arrow.color.includes('3b82') || arrow.color.includes('blue');
              return (
                <line
                  key={`${arrow.from}-${arrow.to}-${i}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={arrow.color}
                  strokeWidth="1.65"
                  strokeOpacity="0.82"
                  strokeLinecap="round"
                  markerEnd={
                    isRed
                      ? 'url(#arrowhead-red)'
                      : isBlue
                      ? 'url(#arrowhead-blue)'
                      : isAmber
                      ? 'url(#arrowhead-amber)'
                      : 'url(#arrowhead-emerald)'
                  }
                />
              );
            })}
          </svg>
        )}

        {/* In-Square Lichess-style Promotion Popover */}
        {pendingPromo && (() => {
          const [tr, tc] = pendingPromo.to;
          const vr = flipped ? 7 - tr : tr;
          const vc = flipped ? 7 - tc : tc;
          const isTopEdge = vr === 0;
          return (
            <div
              className="absolute inset-0 z-30 bg-zinc-950/35"
              onClick={() => setPendingPromo(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${vc * 12.5}%`,
                  width: '12.5%',
                  top: isTopEdge ? '0%' : undefined,
                  bottom: isTopEdge ? undefined : '0%',
                }}
                className="absolute z-40 flex flex-col bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 rounded-md shadow-2xl overflow-hidden"
              >
                {pendingPromo.candidates.map((cand) => (
                  <button
                    key={cand.promotion}
                    type="button"
                    onClick={() => {
                      setPendingPromo(null);
                      dispatchOrConfirmMove(cand);
                    }}
                    className="w-full aspect-square hover:bg-emerald-500/20 flex items-center justify-center transition-colors border-b last:border-b-0 border-stone-200 dark:border-zinc-800"
                    title={`Promote to ${(cand.promotion || 'q').toUpperCase()} (Tip: Shift/Ctrl-click auto-Queens)`}
                  >
                    <ChessPiece
                      color={cand.color}
                      type={cand.promotion || 'q'}
                      pieceSet={pieceSet}
                      className="w-[82%] h-[82%]"
                    />
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Bottom-Right Continuous Corner Board Resizer */}
        <div
          onPointerDown={startBoardCornerResize}
          title="Drag corner to continuously resize board"
          className="absolute bottom-0 right-0 z-25 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-60 hover:opacity-100 transition-opacity"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-stone-700 dark:border-zinc-200 rounded-br-[2px]" />
        </div>
      </div>

      {/* Optional Move Confirmation Strip */}
      {pendingConfirm && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs">
          <span className="font-medium text-amber-900 dark:text-amber-200">
            Confirm move <strong className="font-mono">{pendingConfirm.san}</strong>?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="px-2.5 py-1 rounded border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const mv = pendingConfirm.move;
                setPendingConfirm(null);
                onMove?.(mv);
              }}
              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {renderPocket(flipped ? 'b' : 'w')}
    </div>
  );
};
