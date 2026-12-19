import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardState, Move, Puzzle, UserPreferences } from '../types/chess';
import {
  createInitialState,
  makeMove,
  moveToUci,
  parseFen,
  sanToMove,
  toFen,
  uciToMove,
} from '../engine/chessEngine';
import { OPENING_TRAPS, type OpeningTrapEntry } from '../catalog/openingTraps';
import {
  ADVENTURE_MAP_NODES,
  resolveAdventureNodePuzzles,
  type AdventureNode,
} from '../catalog/adventureMap';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  Coins,
  Compass,
  Flame,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';

interface OpeningTrapsViewProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

const TRAPS_STORAGE_KEY = 'caissa_traps_mastered_v1';
const ADVENTURE_STORAGE_KEY = 'caissa_adventure_progress_v1';

function buildTrapLineState(trap: OpeningTrapEntry): {
  setupState: BoardState;
  afterTriggerState: BoardState;
  triggerMove: Move | null;
} {
  let st = createInitialState('standard');
  for (const san of trap.setupSans) {
    const mv = sanToMove(st, san);
    if (!mv) break;
    st = makeMove(st, mv).next;
  }
  const setupState = st;
  const triggerMv = sanToMove(setupState, trap.trapTriggerSan);
  const afterTriggerState = triggerMv ? makeMove(setupState, triggerMv).next : setupState;
  return { setupState, afterTriggerState, triggerMove: triggerMv };
}

export const OpeningTrapsView: React.FC<OpeningTrapsViewProps> = ({
  prefs,
  onRewardXpCoins,
}) => {
  const [selectedTrapId, setSelectedTrapId] = useState<string>(OPENING_TRAPS[0].id);
  const [mode, setMode] = useState<'trap' | 'refute'>('trap');
  const [masteredIds, setMasteredIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(TRAPS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const activeTrap = useMemo(
    () => OPENING_TRAPS.find((t) => t.id === selectedTrapId) || OPENING_TRAPS[0],
    [selectedTrapId]
  );

  const [boardFen, setBoardFen] = useState<string>(() =>
    toFen(buildTrapLineState(OPENING_TRAPS[0]).setupState)
  );
  const [lastMove, setLastMove] = useState<{ from?: [number, number] | null; to: [number, number] } | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [waitingTrigger, setWaitingTrigger] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [completed, setCompleted] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  const targetSans = mode === 'trap' ? activeTrap.trapPunishSans : activeTrap.refuteReplySans;
  const expectedPlayerColor = mode === 'trap' ? activeTrap.side : activeTrap.side === 'w' ? 'b' : 'w';

  const startTrapDrill = (trap: OpeningTrapEntry, nextMode: 'trap' | 'refute') => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { setupState, triggerMove, afterTriggerState } = buildTrapLineState(trap);
    setSelectedTrapId(trap.id);
    setMode(nextMode);
    setStepIndex(0);
    setCompleted(false);
    setShowHint(false);
    setLastMove(null);

    if (nextMode === 'trap' && triggerMove) {
      setBoardFen(toFen(setupState));
      setWaitingTrigger(true);
      setStatusMsg(`Opponent is about to play ${trap.trapTriggerSan}...`);
      timerRef.current = window.setTimeout(() => {
        setBoardFen(toFen(afterTriggerState));
        setLastMove({ from: triggerMove.from, to: triggerMove.to });
        setWaitingTrigger(false);
        soundFX.move();
        setStatusMsg(
          `Opponent fell into the trap with ${trap.trapTriggerSan}! Find ${trap.trapPunishSans[0]}.`
        );
      }, 420);
    } else {
      setBoardFen(toFen(setupState));
      setWaitingTrigger(false);
      setStatusMsg(
        `Refute the ${trap.name}: avoid ${trap.trapTriggerSan} and find the clean reply.`
      );
    }
  };

  useEffect(() => {
    startTrapDrill(OPENING_TRAPS[0], 'trap');
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const currentState = useMemo(() => parseFen(boardFen, 'standard'), [boardFen]);

  const hintArrow = useMemo(() => {
    if (!showHint || completed || waitingTrigger) return [];
    const expectedSan = targetSans[stepIndex];
    if (!expectedSan) return [];
    const mv = sanToMove(currentState, expectedSan);
    if (!mv || !mv.from) return [];
    const uci = moveToUci(mv);
    return [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: '#f59e0b' }];
  }, [showHint, completed, waitingTrigger, targetSans, stepIndex, currentState]);

  const handleTrapMove = (mv: Move) => {
    if (completed || waitingTrigger) return;
    const expectedSan = targetSans[stepIndex];
    if (!expectedSan) return;
    const res = makeMove(currentState, mv);
    if (res.san !== expectedSan) {
      soundFX.error();
      setStatusMsg(`Not quite — ${res.san} misses the critical idea. Try again!`);
      return;
    }

    if (res.san.includes('+') || res.san.includes('#')) soundFX.check();
    else if (mv.captured) soundFX.capture();
    else soundFX.move();

    let nextState = res.next;
    let nextLast = { from: mv.from, to: mv.to };
    let nextIdx = stepIndex + 1;

    // Auto-play opponent's forced continuation inside the punish/refute line
    if (nextIdx < targetSans.length) {
      const replySan = targetSans[nextIdx];
      const replyMv = sanToMove(nextState, replySan);
      if (replyMv) {
        const replyRes = makeMove(nextState, replyMv);
        nextState = replyRes.next;
        nextLast = { from: replyMv.from, to: replyMv.to };
        nextIdx += 1;
      }
    }

    setBoardFen(toFen(nextState));
    setLastMove(nextLast);
    setStepIndex(nextIdx);
    setShowHint(false);

    if (nextIdx >= targetSans.length) {
      setCompleted(true);
      soundFX.victory();
      setStatusMsg(
        mode === 'trap'
          ? `Trap executed! You mastered ${activeTrap.name}.`
          : `Refutation complete! You safely neutralized ${activeTrap.name}.`
      );
      if (!masteredIds.includes(activeTrap.id)) {
        const nextMastered = [...masteredIds, activeTrap.id];
        setMasteredIds(nextMastered);
        try {
          localStorage.setItem(TRAPS_STORAGE_KEY, JSON.stringify(nextMastered));
        } catch {
          // ignore
        }
        onRewardXpCoins?.(30, 25, `Trap Mastered: ${activeTrap.name}`);
      }
    } else {
      setStatusMsg(`Strong move (${res.san})! Keep the pressure on.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
          <div className="min-w-0">
            <div className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="truncate">{activeTrap.eco} · {activeTrap.name}</span>
            </div>
            <div className="text-[11px] text-stone-500 dark:text-zinc-400">
              {activeTrap.difficulty} · Play as {expectedPlayerColor === 'w' ? 'White' : 'Black'}
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => startTrapDrill(activeTrap, 'trap')}
              className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'trap'
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              Play the Trap
            </button>
            <button
              type="button"
              onClick={() => startTrapDrill(activeTrap, 'refute')}
              className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'refute'
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              Refute the Trap
            </button>
          </div>
        </div>

        <ChessBoard
          state={currentState}
          onMove={handleTrapMove}
          flipped={expectedPlayerColor === 'b'}
          allowedColor={expectedPlayerColor}
          interactive={!completed && !waitingTrigger}
          lastMove={lastMove}
          suggestedArrows={hintArrow}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          moveMethod={prefs.moveMethod || 'both'}
          autoQueen={prefs.autoQueen}
          pieceScale={prefs.pieceScale || 'normal'}
        />

        <div className="w-full max-w-[540px] rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5">
          <div
            className={`text-xs font-medium px-3 py-2 rounded-lg border ${
              completed
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-700 dark:text-zinc-300'
            }`}
          >
            {statusMsg}
          </div>

          <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
            {mode === 'trap' ? activeTrap.explanation : activeTrap.refuteTip}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={completed || waitingTrigger}
              onClick={() => setShowHint((h) => !h)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => startTrapDrill(activeTrap, mode)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart Trap
            </button>
          </div>
        </div>
      </div>

      {/* Trap Encyclopedia Selector */}
      <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-zinc-800 pb-2.5">
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
              Deadly Opening Traps ({masteredIds.length}/{OPENING_TRAPS.length} Mastered)
            </h2>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Practice punishing greedy blunders and dodging common ambushes
            </p>
          </div>
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        </div>

        <div className="space-y-2 max-h-[540px] overflow-y-auto thin-scroll pr-1">
          {OPENING_TRAPS.map((trap) => {
            const active = trap.id === activeTrap.id;
            const mastered = masteredIds.includes(trap.id);
            return (
              <button
                key={trap.id}
                type="button"
                onClick={() => startTrapDrill(trap, mode)}
                className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1 cursor-pointer ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-stone-900 dark:text-zinc-100 truncate">
                    {trap.eco} · {trap.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {mastered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                    <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                      {trap.difficulty}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-snug">
                  {trap.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface AdventureMapViewProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

export const AdventureMapView: React.FC<AdventureMapViewProps> = ({
  prefs,
  onRewardXpCoins,
}) => {
  const [clearedNodeIds, setClearedNodeIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ADVENTURE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [activeNodeId, setActiveNodeId] = useState<string>(ADVENTURE_MAP_NODES[0].id);
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [boardFen, setBoardFen] = useState<string>(() => {
    const p = resolveAdventureNodePuzzles(ADVENTURE_MAP_NODES[0])[0];
    return p ? p.fen : toFen(createInitialState('standard'));
  });
  const [solIdx, setSolIdx] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('Find the winning tactical continuation.');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [lastMove, setLastMove] = useState<{ from?: [number, number] | null; to: [number, number] } | null>(null);
  const [nodeJustCleared, setNodeJustCleared] = useState<boolean>(false);

  const activeNode = useMemo(
    () => ADVENTURE_MAP_NODES.find((n) => n.id === activeNodeId) || ADVENTURE_MAP_NODES[0],
    [activeNodeId]
  );
  const nodePuzzles: Puzzle[] = useMemo(() => resolveAdventureNodePuzzles(activeNode), [activeNode]);
  const currentPuzzle = nodePuzzles[stageIdx] || nodePuzzles[0];

  const loadNode = (node: AdventureNode) => {
    const puzzles = resolveAdventureNodePuzzles(node);
    setActiveNodeId(node.id);
    setStageIdx(0);
    setSolIdx(0);
    setShowHint(false);
    setLastMove(null);
    setNodeJustCleared(false);
    if (puzzles[0]) {
      setBoardFen(puzzles[0].fen);
      setFeedback(`Stage 1 of ${puzzles.length}: ${puzzles[0].title}`);
    }
  };

  const currentState = useMemo(() => parseFen(boardFen, 'standard'), [boardFen]);

  const hintArrow = useMemo(() => {
    if (!showHint || !currentPuzzle || nodeJustCleared) return [];
    const expectedUci = currentPuzzle.solutionUci[solIdx];
    if (!expectedUci || expectedUci.length < 4) return [];
    return [{ from: expectedUci.slice(0, 2), to: expectedUci.slice(2, 4), color: '#f59e0b' }];
  }, [showHint, currentPuzzle, solIdx, nodeJustCleared]);

  const handleAdventureMove = (mv: Move) => {
    if (!currentPuzzle || nodeJustCleared) return;
    const expectedUci = currentPuzzle.solutionUci[solIdx];
    if (!expectedUci) return;
    const playedUci = moveToUci(mv);

    if (playedUci !== expectedUci) {
      soundFX.error();
      setFeedback('Not the sharpest move in this gauntlet. Look for forcing checks or forks.');
      return;
    }

    const res = makeMove(currentState, mv);
    if (res.san.includes('+') || res.san.includes('#')) soundFX.check();
    else if (mv.captured) soundFX.capture();
    else soundFX.move();

    let nextState = res.next;
    let nextLast = { from: mv.from, to: mv.to };
    let nextSolIdx = solIdx + 1;

    if (nextSolIdx < currentPuzzle.solutionUci.length) {
      const oppUci = currentPuzzle.solutionUci[nextSolIdx];
      const oppMv = uciToMove(nextState, oppUci);
      if (oppMv) {
        const oppRes = makeMove(nextState, oppMv);
        nextState = oppRes.next;
        nextLast = { from: oppMv.from, to: oppMv.to };
        nextSolIdx += 1;
      }
    }

    setBoardFen(toFen(nextState));
    setLastMove(nextLast);
    setSolIdx(nextSolIdx);
    setShowHint(false);

    if (nextSolIdx >= currentPuzzle.solutionUci.length) {
      if (stageIdx + 1 < nodePuzzles.length) {
        const nextPuzzle = nodePuzzles[stageIdx + 1];
        soundFX.victory();
        setStageIdx(stageIdx + 1);
        setSolIdx(0);
        setBoardFen(nextPuzzle.fen);
        setLastMove(null);
        setFeedback(`Cleared! Stage ${stageIdx + 2}/${nodePuzzles.length}: ${nextPuzzle.title}`);
      } else {
        setNodeJustCleared(true);
        soundFX.victory();
        setFeedback(
          `${activeNode.title} conquered! Unlocked "${activeNode.unlockTitle}" title (+${activeNode.rewardXp} XP, +${activeNode.rewardCoins} Coins).`
        );
        if (!clearedNodeIds.includes(activeNode.id)) {
          const updated = [...clearedNodeIds, activeNode.id];
          setClearedNodeIds(updated);
          try {
            localStorage.setItem(ADVENTURE_STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          onRewardXpCoins?.(
            activeNode.rewardXp,
            activeNode.rewardCoins,
            `Adventure Cleared: ${activeNode.title}`
          );
        }
      }
    } else {
      setFeedback(`Accurate (${res.san})! Finish the combination.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Node Path Progression */}
      <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-zinc-800 pb-2.5">
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Guided Academy Adventure ({clearedNodeIds.length}/{ADVENTURE_MAP_NODES.length})
            </h2>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Clear 3-puzzle tactical gauntlets sequentially to reach the Summit
            </p>
          </div>
          <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
        </div>

        <div className="space-y-2.5">
          {ADVENTURE_MAP_NODES.map((node, idx) => {
            const cleared = clearedNodeIds.includes(node.id);
            const prevCleared = idx === 0 || clearedNodeIds.includes(ADVENTURE_MAP_NODES[idx - 1].id);
            const unlocked = cleared || prevCleared;
            const active = node.id === activeNode.id;

            return (
              <button
                key={node.id}
                type="button"
                disabled={!unlocked}
                onClick={() => loadNode(node)}
                className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                  !unlocked
                    ? 'opacity-50 cursor-not-allowed border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950'
                    : active
                    ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 cursor-pointer'
                    : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50 cursor-pointer'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                    cleared
                      ? 'bg-emerald-600 text-white'
                      : unlocked
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/50'
                      : 'bg-stone-200 dark:bg-zinc-800 text-stone-500'
                  }`}
                >
                  {cleared ? <CheckCircle2 className="w-4 h-4" /> : unlocked ? node.order : <Lock className="w-3.5 h-3.5" />}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 dark:text-zinc-100 truncate">
                      {node.title}
                    </span>
                    <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 flex items-center gap-0.5 shrink-0 tabular-nums">
                      <Coins className="w-3 h-3" />+{node.rewardCoins}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-snug">
                    {node.subtitle}
                  </p>
                  <div className="text-[10px] font-mono text-stone-500 dark:text-zinc-500">
                    {node.themeFocus} · Title: {node.unlockTitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Gauntlet Board */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
          <div className="min-w-0">
            <div className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2 truncate">
              <Swords className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{activeNode.title}</span>
            </div>
            <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
              Stage {stageIdx + 1} / {nodePuzzles.length} · {currentPuzzle?.title}
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
            +{activeNode.rewardXp} XP · +{activeNode.rewardCoins} Coins
          </span>
        </div>

        <ChessBoard
          state={currentState}
          onMove={handleAdventureMove}
          flipped={currentPuzzle?.playerColor === 'b'}
          allowedColor={currentPuzzle?.playerColor || 'w'}
          interactive={!nodeJustCleared}
          lastMove={lastMove}
          suggestedArrows={hintArrow}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          moveMethod={prefs.moveMethod || 'both'}
          autoQueen={prefs.autoQueen}
          pieceScale={prefs.pieceScale || 'normal'}
        />

        <div className="w-full max-w-[540px] rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5">
          <div
            className={`text-xs font-medium px-3 py-2 rounded-lg border flex items-center gap-2 ${
              nodeJustCleared
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-700 dark:text-zinc-300'
            }`}
          >
            {nodeJustCleared && <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />}
            <span>{feedback}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={nodeJustCleared}
              onClick={() => setShowHint((h) => !h)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => loadNode(activeNode)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart Node
            </button>
            {nodeJustCleared && activeNode.order < ADVENTURE_MAP_NODES.length && (
              <button
                type="button"
                onClick={() => loadNode(ADVENTURE_MAP_NODES[activeNode.order])}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ml-auto"
              >
                <Play className="w-3.5 h-3.5" />
                Next Stage: {ADVENTURE_MAP_NODES[activeNode.order].title}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
