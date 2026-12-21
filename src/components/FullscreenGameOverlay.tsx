import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Box,
  ChevronDown,
  ChevronUp,
  Flag,
  GraduationCap,
  Handshake,
  LayoutGrid,
  Microscope,
  Minimize2,
  Minus,
  RotateCcw,
  Share2,
  Swords,
  TrendingDown,
  TrendingUp,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BoardState, Move, PieceColor, PieceSetId } from '../types/chess';
import { MaterialStrip } from './MaterialStrip';
import { CameraPreset3D, ChessBoard3D, LastMoveHighlight3D } from './ChessBoard3D';

export interface FullscreenPlayerCardInfo {
  side: PieceColor;
  name: string;
  timeDisplay: string;
  isActiveTurn: boolean;
  isOnline: boolean;
  connectionLabel?: string;
  roleLabel?: string;
}

export interface FullscreenEloSummary {
  delta: number | null;
  currentElo: number;
  categoryLabel: string;
  note?: string;
}

export type FullscreenMatchOutcome = 'win' | 'loss' | 'draw' | 'aborted' | 'finished';

interface FullscreenGameOverlayProps {
  open: boolean;
  onClose: () => void;
  startedByName: string;
  variantLabel: string;
  timeControlLabel: string;
  gameActive: boolean;
  isFinished: boolean;
  resultSummary?: string | null;
  matchOutcome?: FullscreenMatchOutcome | null;
  eloSummary?: FullscreenEloSummary | null;
  onAnalyzeGame?: () => void;
  onRetryMistakes?: () => void;
  onShareHighlight?: () => void;
  topPlayer: FullscreenPlayerCardInfo;
  bottomPlayer: FullscreenPlayerCardInfo;
  displayedState: BoardState;
  pieceSet?: PieceSetId;
  moves: Move[];
  canResign: boolean;
  onResign: () => void;
  canAbort?: boolean;
  onAbort?: () => void;
  canOfferDraw: boolean;
  drawOfferSent?: boolean;
  incomingDrawOffer?: boolean;
  onOfferDraw: () => void;
  onAcceptDraw?: () => void;
  canTakeback: boolean;
  takebackOfferSent?: boolean;
  incomingTakebackOffer?: boolean;
  onTakeback: () => void;
  onAcceptTakeback?: () => void;
  onFlipBoard: () => void;
  onStartOrRematch?: () => void;
  startOrRematchLabel?: string;
  renderBoard: (boardPxSize: number) => React.ReactNode;
  belowBoardNotice?: React.ReactNode;
  flipped?: boolean;
  interactive3d?: boolean;
  allowedColor3d?: PieceColor | 'both';
  autoQueen3d?: boolean;
  lastMove3d?: Move | LastMoveHighlight3D | null;
  onMove3d?: (move: Move) => void;
  onChangePieceSet?: (pieceSet: PieceSetId) => void;
  offlineNotice?: React.ReactNode;
}

export const FullscreenGameOverlay: React.FC<FullscreenGameOverlayProps> = ({
  open,
  onClose,
  startedByName,
  variantLabel,
  timeControlLabel,
  gameActive,
  isFinished,
  resultSummary,
  matchOutcome = null,
  eloSummary = null,
  onAnalyzeGame,
  onRetryMistakes,
  onShareHighlight,
  topPlayer,
  bottomPlayer,
  displayedState,
  pieceSet,
  moves,
  canResign,
  onResign,
  canAbort = false,
  onAbort,
  canOfferDraw,
  drawOfferSent = false,
  incomingDrawOffer = false,
  onOfferDraw,
  onAcceptDraw,
  canTakeback,
  takebackOfferSent = false,
  incomingTakebackOffer = false,
  onTakeback,
  onAcceptTakeback,
  onFlipBoard,
  onStartOrRematch,
  startOrRematchLabel = 'New Game',
  renderBoard,
  belowBoardNotice,
  flipped = false,
  interactive3d = true,
  allowedColor3d = 'both',
  autoQueen3d = false,
  lastMove3d = null,
  onMove3d,
  onChangePieceSet,
  offlineNotice,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const enteredNativeFsRef = useRef(false);
  const [boardPx, setBoardPx] = useState<number>(560);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset3D>('classic');
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Measure viewport so the center board maximizes cleanly without overflow
  useEffect(() => {
    if (!open) return;
    const computeSize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw >= 1024) {
        const byHeight = vh - 56;
        const byWidth = Math.floor(vw * 0.46);
        setBoardPx(Math.max(320, Math.min(740, byHeight, byWidth)));
      } else {
        const byWidth = vw - 32;
        const byHeight = Math.floor(vh * 0.56);
        setBoardPx(Math.max(260, Math.min(540, byWidth, byHeight)));
      }
    };
    computeSize();
    window.addEventListener('resize', computeSize);
    return () => window.removeEventListener('resize', computeSize);
  }, [open]);

  // Attempt native browser fullscreen when opened, and sync Escape / fullscreenchange
  useEffect(() => {
    if (!open) {
      enteredNativeFsRef.current = false;
      return;
    }
    const el = containerRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen()
        .then(() => {
          enteredNativeFsRef.current = true;
        })
        .catch(() => {
          // Fallback viewport overlay stays active even if iframe blocks Fullscreen API
          enteredNativeFsRef.current = false;
        });
    }
    const handleFsChange = () => {
      if (enteredNativeFsRef.current && !document.fullscreenElement) {
        enteredNativeFsRef.current = false;
        onCloseRef.current();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
      if (document.fullscreenElement) {
        enteredNativeFsRef.current = false;
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [open]);

  if (!open) return null;

  const canUse3d = Boolean(onMove3d);
  const showing3d = canUse3d && viewMode === '3d';

  const renderPlayerPanel = (player: FullscreenPlayerCardInfo, fallbackRole: string) => {
    const roleText = player.roleLabel ?? fallbackRole;
    return (
      <div
        className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
          player.isActiveTurn
            ? 'bg-white dark:bg-zinc-900 border-emerald-600 shadow-sm'
            : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-sm border shrink-0 ${
                  player.side === 'w'
                    ? 'bg-stone-100 border-stone-400'
                    : 'bg-zinc-800 border-zinc-600'
                }`}
                aria-hidden="true"
              />
              <span className="text-base font-bold text-stone-900 dark:text-zinc-100 truncate">
                {player.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-zinc-400">
              <span className="font-semibold text-stone-700 dark:text-zinc-300">
                {player.side === 'w' ? 'White' : 'Black'}
              </span>
              {roleText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{roleText}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  player.isOnline
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-stone-500 dark:text-zinc-400'
                }`}
              >
                {player.isOnline ? (
                  <Wifi className="w-3 h-3 shrink-0" />
                ) : (
                  <WifiOff className="w-3 h-3 shrink-0" />
                )}
                {player.connectionLabel || (player.isOnline ? 'Online' : 'Offline')}
              </span>
            </div>
          </div>

          <div
            className={`font-mono tabular-nums text-2xl font-bold px-3 py-1.5 rounded-lg shrink-0 ${
              player.isActiveTurn
                ? 'bg-emerald-600 text-white'
                : 'bg-stone-100 dark:bg-zinc-800 text-stone-900 dark:text-zinc-100'
            }`}
          >
            {player.timeDisplay}
          </div>
        </div>

        <MaterialStrip state={displayedState} side={player.side} pieceSet={pieceSet} />
      </div>
    );
  };

  if (showing3d) {
    const renderCompactChip = (player: FullscreenPlayerCardInfo) => (
      <div
        className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border bg-[#26201a] ${
          player.isActiveTurn
            ? 'border-amber-400/90 text-amber-50'
            : 'border-[#4a3d2f] text-stone-200'
        }`}
      >
        <span
          className={`w-3 h-3 rounded-sm border shrink-0 ${
            player.side === 'w'
              ? 'bg-[#cab87e] border-[#8b7642]'
              : 'bg-[#a01919] border-[#5f0c0c]'
          }`}
          aria-hidden="true"
        />
        <span className="text-xs font-semibold truncate max-w-[120px]">{player.name}</span>
        <span
          className={`font-mono tabular-nums text-sm font-bold px-2 py-0.5 rounded-md ${
            player.isActiveTurn
              ? 'bg-emerald-600 text-white'
              : 'bg-[#1a1510] text-stone-300'
          }`}
        >
          {player.timeDisplay}
        </span>
      </div>
    );

    return (
      <div
        ref={containerRef}
        role="dialog"
        aria-label="3D full screen chess game"
        className="fixed inset-0 z-50 bg-[#231d17] text-stone-100 overflow-hidden"
      >
        {/* 100% Unobstructed Full-Viewport 3D Chess Board */}
        <ChessBoard3D
          state={displayedState}
          flipped={flipped}
          interactive={interactive3d}
          allowedColor={allowedColor3d}
          autoQueen={autoQueen3d}
          lastMove={lastMove3d}
          moves={moves}
          cameraPreset={cameraPreset}
          cameraResetNonce={cameraResetNonce}
          onMove={onMove3d}
        />

        {/* Slim Top HUD Strip (solid opaque — zero backdrop-filter over WebGL) */}
        <div className="pointer-events-none fixed top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            {renderCompactChip(topPlayer)}
            <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-stone-300 bg-[#26201a] border border-[#4a3d2f] px-2.5 py-1.5 rounded-lg whitespace-nowrap">
              {variantLabel} · {timeControlLabel}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {renderCompactChip(bottomPlayer)}
            <button
              type="button"
              onClick={onClose}
              title="Exit Full Screen (Esc)"
              className="px-3 py-1.5 rounded-xl bg-[#26201a] hover:bg-[#362d24] border border-[#4a3d2f] text-xs font-semibold text-stone-100 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>

        {/* Offline 5-minute forfeit notice */}
        {offlineNotice && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
            {offlineNotice}
          </div>
        )}

        {/* Incoming Draw / Takeback Banner */}
        {(incomingDrawOffer || incomingTakebackOffer) && (
          <div className={`fixed ${offlineNotice ? 'top-28' : 'top-16'} left-1/2 -translate-x-1/2 z-20 flex flex-col gap-2`}>
            {incomingDrawOffer && onAcceptDraw && (
              <div className="px-3.5 py-2 rounded-xl bg-[#2f261b] border border-amber-500/70 flex items-center gap-3 text-xs">
                <span className="font-medium text-amber-200 whitespace-nowrap">
                  Opponent offered a draw
                </span>
                <button
                  type="button"
                  onClick={onAcceptDraw}
                  className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                >
                  Accept Draw
                </button>
              </div>
            )}
            {incomingTakebackOffer && onAcceptTakeback && (
              <div className="px-3.5 py-2 rounded-xl bg-[#1d2732] border border-sky-500/70 flex items-center gap-3 text-xs">
                <span className="font-medium text-sky-200 whitespace-nowrap">
                  Opponent requested takeback
                </span>
                <button
                  type="button"
                  onClick={onAcceptTakeback}
                  className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                >
                  Allow Takeback
                </button>
              </div>
            )}
          </div>
        )}

        {/* Compact Finished Banner (centered near top so 3D board remains admired) */}
        {isFinished && (matchOutcome || resultSummary) && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-2.5 rounded-xl bg-[#26201a] border border-amber-400/70 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="font-bold text-amber-100 whitespace-nowrap">
              {matchOutcome === 'win'
                ? 'You Won'
                : matchOutcome === 'loss'
                ? 'You Lost'
                : matchOutcome === 'draw'
                ? 'Game Drawn'
                : matchOutcome === 'aborted'
                ? 'Game Aborted'
                : 'Match Complete'}
              {resultSummary ? ` · ${resultSummary}` : ''}
            </span>
            {onStartOrRematch && (
              <button
                type="button"
                onClick={onStartOrRematch}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap cursor-pointer"
              >
                {startOrRematchLabel}
              </button>
            )}
            {onAnalyzeGame && (
              <button
                type="button"
                onClick={onAnalyzeGame}
                className="px-3 py-1 rounded-lg bg-[#3b3126] hover:bg-[#4b3e30] border border-[#6e5a42] text-stone-100 font-semibold whitespace-nowrap cursor-pointer"
              >
                Analyze
              </button>
            )}
          </div>
        )}

        {/* Unified Collapsible Bottom Control Dock */}
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 max-w-[96vw] ${
            dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-3 py-1 rounded-t-lg bg-[#26201a] border border-b-0 border-[#4a3d2f] text-[11px] font-medium text-stone-300 hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Hide Controls
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-[#26201a] border border-[#4a3d2f] shadow-2xl">
            {(
              [
                ['classic', '3D'],
                ['angle', 'Angle'],
                ['low', 'Low'],
                ['top', 'Top'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setCameraPreset(id);
                  setCameraResetNonce((n) => n + 1);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  cameraPreset === id
                    ? 'bg-[#cab87e] text-[#1f1912]'
                    : 'bg-[#362d24] hover:bg-[#473b2f] text-stone-200'
                }`}
              >
                {label}
              </button>
            ))}

            <span className="w-px h-5 bg-[#4a3d2f] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={onFlipBoard}
              title="Flip Board"
              className="px-2.5 py-1.5 rounded-lg bg-[#362d24] hover:bg-[#473b2f] text-stone-100 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Flip
            </button>

            <button
              type="button"
              disabled={!canResign}
              onClick={onResign}
              className="px-2.5 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900 disabled:opacity-40 border border-red-800/70 text-red-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Resign
            </button>

            <button
              type="button"
              disabled={!canOfferDraw || drawOfferSent}
              onClick={onOfferDraw}
              className="px-2.5 py-1.5 rounded-lg bg-[#362d24] hover:bg-[#473b2f] disabled:opacity-40 text-stone-100 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5" />
              {drawOfferSent ? 'Sent' : 'Draw'}
            </button>

            <button
              type="button"
              disabled={!canTakeback || takebackOfferSent}
              onClick={onTakeback}
              className="px-2.5 py-1.5 rounded-lg bg-[#362d24] hover:bg-[#473b2f] disabled:opacity-40 text-stone-100 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>

            <span className="w-px h-5 bg-[#4a3d2f] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => {
                setViewMode('2d');
                onChangePieceSet?.('classic');
              }}
              title="Switch to 2D Mode (original 2D pieces)"
              className="px-2.5 py-1.5 rounded-lg bg-[#362d24] hover:bg-[#473b2f] text-stone-100 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              2D
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Full screen chess board"
      className="fixed inset-0 z-50 bg-[#efeeea] dark:bg-[#302e2b] text-stone-900 dark:text-zinc-100 overflow-y-auto lg:overflow-hidden"
    >
      <div className="min-h-screen lg:h-screen w-full px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* TOP-LEFT SIDE: Player who started the game + Resign, Draw Offer, Takeback Offer */}
        <aside className="lg:col-span-3 flex flex-col justify-start gap-4">
          <div className="bg-white dark:bg-[#262421] border border-stone-200 dark:border-[#3d3a36] rounded-xl p-4 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                  Started by
                </div>
                <div className="text-base font-bold text-stone-900 dark:text-zinc-100 truncate">
                  {startedByName}
                </div>
                <div className="text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                  {variantLabel} · {timeControlLabel}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {canUse3d && (
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('3d');
                      onChangePieceSet?.('imperial');
                    }}
                    title="Switch to 3D Chess Game View"
                    className="px-2.5 py-2 rounded-lg border border-amber-500/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" />
                    3D
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFlipBoard}
                  title="Flip Board"
                  className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  title="Exit Full Screen (Esc)"
                  className="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit
                </button>
              </div>
            </div>

            {/* Incoming Offer Prompts */}
            {incomingDrawOffer && onAcceptDraw && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-amber-900 dark:text-amber-200">
                  Opponent offered a draw
                </span>
                <button
                  type="button"
                  onClick={onAcceptDraw}
                  className="px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                >
                  Accept Draw
                </button>
              </div>
            )}

            {incomingTakebackOffer && onAcceptTakeback && (
              <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-sky-900 dark:text-sky-200">
                  Opponent requested takeback
                </span>
                <button
                  type="button"
                  onClick={onAcceptTakeback}
                  className="px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                >
                  Allow Takeback
                </button>
              </div>
            )}

            {/* Primary Match Actions: Resign, Draw Offer, Takeback Offer */}
            <div className="space-y-2 pt-1 border-t border-stone-100 dark:border-zinc-800">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={!canResign}
                  onClick={onResign}
                  className="w-full py-2.5 px-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-40 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Flag className="w-4 h-4 shrink-0" />
                  Resign
                </button>

                <button
                  type="button"
                  disabled={!canOfferDraw || drawOfferSent}
                  onClick={onOfferDraw}
                  className="w-full py-2.5 px-3 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40 text-stone-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Handshake className="w-4 h-4 shrink-0" />
                  {drawOfferSent ? 'Draw Offer Sent' : 'Draw Offer'}
                </button>

                <button
                  type="button"
                  disabled={!canTakeback || takebackOfferSent}
                  onClick={onTakeback}
                  className="w-full py-2.5 px-3 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40 text-stone-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  {takebackOfferSent ? 'Takeback Sent' : 'Takeback Offer'}
                </button>

                {canAbort && onAbort && (
                  <button
                    type="button"
                    onClick={onAbort}
                    className="w-full py-2 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-semibold text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                  >
                    Abort Game
                  </button>
                )}
              </div>

              {(isFinished || !gameActive) &&
                (resultSummary || matchOutcome || eloSummary || onAnalyzeGame || onStartOrRematch) && (
                  <div className="pt-3 space-y-3 border-t border-stone-200 dark:border-zinc-800">
                    {(matchOutcome || resultSummary) && (
                      <div className="space-y-0.5">
                        {matchOutcome && (
                          <div
                            className={`text-sm font-bold ${
                              matchOutcome === 'win'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : matchOutcome === 'loss'
                                ? 'text-red-700 dark:text-red-400'
                                : matchOutcome === 'draw'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-stone-900 dark:text-zinc-100'
                            }`}
                          >
                            {matchOutcome === 'win'
                              ? 'You Won'
                              : matchOutcome === 'loss'
                              ? 'You Lost'
                              : matchOutcome === 'draw'
                              ? 'Game Drawn'
                              : matchOutcome === 'aborted'
                              ? 'Game Aborted'
                              : 'Match Complete'}
                          </div>
                        )}
                        {resultSummary && (
                          <div className="text-xs font-medium text-stone-600 dark:text-zinc-400">
                            {resultSummary}
                          </div>
                        )}
                      </div>
                    )}

                    {isFinished && eloSummary && (
                      <div className="rounded-lg border border-stone-200 dark:border-zinc-700/80 bg-stone-50 dark:bg-zinc-900/70 px-3 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                            {eloSummary.categoryLabel} ELO
                          </div>
                          <div className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-zinc-100 leading-tight">
                            {eloSummary.currentElo}
                          </div>
                        </div>

                        {eloSummary.delta !== null && matchOutcome !== 'aborted' ? (
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-mono tabular-nums text-sm font-bold shrink-0 ${
                              eloSummary.delta > 0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : eloSummary.delta < 0
                                ? 'bg-red-500/15 text-red-700 dark:text-red-400'
                                : 'bg-stone-200/70 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                            }`}
                          >
                            {eloSummary.delta > 0 ? (
                              <TrendingUp className="w-4 h-4 shrink-0" />
                            ) : eloSummary.delta < 0 ? (
                              <TrendingDown className="w-4 h-4 shrink-0" />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {eloSummary.delta > 0 ? `+${eloSummary.delta}` : eloSummary.delta}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 text-right">
                            {eloSummary.note || 'No ELO change'}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      {isFinished && onAnalyzeGame && (
                        <button
                          type="button"
                          onClick={onAnalyzeGame}
                          className="w-full py-2.5 px-4 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <Microscope className="w-4 h-4 shrink-0" />
                          Analyze Game
                        </button>
                      )}
                      {isFinished && onRetryMistakes && (
                        <button
                          type="button"
                          onClick={onRetryMistakes}
                          className="w-full py-2.5 px-4 rounded-lg border border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <GraduationCap className="w-4 h-4 shrink-0" />
                          Retry Your Mistakes
                        </button>
                      )}
                      {isFinished && onShareHighlight && (
                        <button
                          type="button"
                          onClick={onShareHighlight}
                          className="w-full py-2.5 px-4 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 shrink-0" />
                          Highlight Card
                        </button>
                      )}
                      {onStartOrRematch && (
                        <button
                          type="button"
                          onClick={onStartOrRematch}
                          className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <Swords className="w-4 h-4 shrink-0" />
                          {startOrRematchLabel}
                        </button>
                      )}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </aside>

        {/* CENTER: Full-Screen Chess Board */}
        <main className="lg:col-span-6 flex flex-col items-center justify-center gap-2 min-h-0">
          {renderBoard(boardPx)}
          {belowBoardNotice}
        </main>

        {/* RIGHT SIDE: Player Name, Time, White/Black, Online or Offline */}
        <aside className="lg:col-span-3 flex flex-col justify-center gap-3 min-h-0">
          {renderPlayerPanel(topPlayer, 'Top Seat')}
          {renderPlayerPanel(bottomPlayer, 'Bottom Seat')}

          {moves.length > 0 && (
            <div className="hidden lg:block bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 space-y-2 max-h-52 overflow-y-auto thin-scroll">
              <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
                Moves ({moves.length} plies)
              </div>
              <div className="grid grid-cols-12 gap-y-0.5 font-mono tabular-nums text-xs">
                {Array.from({ length: Math.ceil(moves.length / 2) }).map((_, rowIdx) => {
                  const wIdx = rowIdx * 2;
                  const bIdx = wIdx + 1;
                  return (
                    <React.Fragment key={rowIdx}>
                      <div className="col-span-2 text-stone-400 dark:text-zinc-500 py-0.5">
                        {rowIdx + 1}.
                      </div>
                      <div className="col-span-5 text-stone-800 dark:text-zinc-200 py-0.5 truncate">
                        {moves[wIdx]?.san}
                      </div>
                      <div className="col-span-5 text-stone-800 dark:text-zinc-200 py-0.5 truncate">
                        {moves[bIdx]?.san || ''}
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
