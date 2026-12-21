import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AuthUser,
  ChessVariant,
  GameRecord,
  Move,
  PieceColor,
  PieceSetId,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import { classifyRatingCategory } from '../utils/glicko2';
import {
  createInitialState,
  exportPgn,
  getLegalMoves,
  moveToUci,
  parseFen,
  sanToMove,
  VARIANTS,
} from '../engine/chessEngine';
import { detectOpeningFromMoves } from '../catalog/openings';
import { ChessBoard, QueuedPremove } from './ChessBoard';
import { FullscreenGameOverlay, FullscreenPlayerCardInfo } from './FullscreenGameOverlay';
import { MaterialStrip } from './MaterialStrip';
import { soundFX } from '../utils/sound';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Copy,
  Box,
  Expand,
  LayoutGrid,
  Eye,
  Flag,
  Handshake,
  Link2,
  MessageSquare,
  RotateCcw,
  Send,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';

interface LiveRoomChat {
  id: string;
  author: string;
  isGuest: boolean;
  text: string;
  createdAt: string;
}

interface ServerArenaRoom {
  id: string;
  variant: ChessVariant;
  timeControl: string;
  fen: string;
  turn: PieceColor;
  moves: Move[];
  moveTimesMs?: number[];
  fens: string[];
  whiteName: string;
  blackName: string;
  whiteIsGuest: boolean;
  blackIsGuest: boolean;
  whiteMs: number;
  blackMs: number;
  whiteLagMs?: number;
  blackLagMs?: number;
  abortDeadlineAt?: number | null;
  status: 'waiting' | 'active' | 'finished';
  winner: PieceColor | 'draw' | null;
  resultReason: string | null;
  drawOfferBy: PieceColor | null;
  takebackOfferBy: PieceColor | null;
  rematchVotes: { w: boolean; b: boolean };
  series: { w: number; b: number; draws: number; round: number };
  disconnectDeadlines?: { w: number | null; b: number | null };
  spectatorCount: number;
  chat: LiveRoomChat[];
  spectatorChat?: LiveRoomChat[];
}

interface LiveMultiplayerBoardProps {
  prefs: UserPreferences;
  games?: GameRecord[];
  userRatings?: UserRatings;
  authUser: AuthUser | null;
  authToken: string | null;
  userElo?: number;
  initialChallengeRoomId?: string | null;
  initialSpectateRoomId?: string | null;
  onClearExternalRoom?: () => void;
  onActiveRoomChange?: (
    info: {
      roomId: string;
      variant: ChessVariant;
      timeControl: string;
      status: 'waiting' | 'active' | 'finished';
    } | null
  ) => void;
  onGameCompleted: (rec: GameRecord) => void;
  onPredictionWin?: (coins: number, label: string) => void;
  onSendToAnalysis?: (payload: {
    fen?: string;
    moves?: Move[];
    fens?: string[];
    moveTimesMs?: number[];
    variant: ChessVariant;
  }) => void;
  onChangePieceSet?: (pieceSet: PieceSetId) => void;
}

const LIVE_TIME_CONTROLS = ['0.25+0', '0.5+0', '1+0', '3+0', '3+2', '5+0', '5+3', '10+0'];

const ODDS_FENS: { id: string; label: string; fen: string }[] = [
  { id: 'even', label: 'Standard (Even)', fen: '' },
  { id: 'pawn', label: 'Pawn Odds (-f7)', fen: 'rnbqkbnr/ppppp1pp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'knight', label: 'Knight Odds (-Nb8)', fen: 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'rook', label: 'Rook Odds (-Ra8)', fen: '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1' },
  { id: 'queen', label: 'Queen Odds (-Qd8)', fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
];

function formatMs(ms: number, tenthsPolicy: 'always' | 'under10' | 'never' = 'under10'): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.floor(safeMs / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const tenths = Math.floor((safeMs % 1000) / 100);
  const showTenths =
    tenthsPolicy === 'always' || (tenthsPolicy === 'under10' && safeMs < 10_000);
  return showTenths
    ? `${m}:${s.toString().padStart(2, '0')}.${tenths}`
    : `${m}:${s.toString().padStart(2, '0')}`;
}

const SEAT_STORAGE_KEY = 'caissa_live_seat_v1';

export const LiveMultiplayerBoard: React.FC<LiveMultiplayerBoardProps> = ({
  prefs,
  games = [],
  userRatings,
  authUser,
  authToken,
  userElo,
  initialChallengeRoomId = null,
  initialSpectateRoomId = null,
  onClearExternalRoom,
  onActiveRoomChange,
  onGameCompleted,
  onPredictionWin,
  onSendToAnalysis,
  onChangePieceSet,
}) => {
  const [variant, setVariant] = useState<ChessVariant>('standard');
  const [timeControl, setTimeControl] = useState<string>('5+0');
  const [colorPref, setColorPref] = useState<'random' | 'w' | 'b'>('random');
  const [excludeProvisional, setExcludeProvisional] = useState(false);
  const [oddsId, setOddsId] = useState<string>('even');
  const [room, setRoom] = useState<ServerArenaRoom | null>(null);
  const [myColor, setMyColor] = useState<PieceColor | 'spectator' | null>(null);
  const [queueWaiting, setQueueWaiting] = useState(false);
  const [queueBandInfo, setQueueBandInfo] = useState<{ eloBand: number; waitedSec: number } | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [chatTab, setChatTab] = useState<'player' | 'spectator'>('player');
  const [chatInput, setChatInput] = useState('');
  const [sanInput, setSanInput] = useState('');
  const sanInputRef = useRef<HTMLInputElement | null>(null);
  const [localClocks, setLocalClocks] = useState<{ w: number; b: number }>({ w: 300_000, b: 300_000 });
  const [myLagMs, setMyLagMs] = useState<number>(18);
  const [premoveQueue, setPremoveQueue] = useState<QueuedPremove[]>([]);
  const [spectatorPick, setSpectatorPick] = useState<'w' | 'b' | 'draw' | null>(null);
  const [predictionSettledKey, setPredictionSettledKey] = useState<string>('');
  const [graceTickMs, setGraceTickMs] = useState<number>(() => Date.now());
  const [fullScreenGame, setFullScreenGame] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [startedPlayerName, setStartedPlayerName] = useState<string>(
    () => authUser?.username || 'Anonymous'
  );
  const premovesEnabled = prefs.premoveEnabled !== false;

  const wsRef = useRef<WebSocket | null>(null);
  const recordedRoundRef = useRef<string>('');
  const autoFsRoundRef = useRef<string>('');
  const preFinishRatingRef = useRef<{ sig: string; beforeElo: number; category: string } | null>(null);
  const authTokenRef = useRef<string | null>(authToken);
  authTokenRef.current = authToken;
  const effectiveElo = userElo ?? authUser?.rating ?? 1600;
  const liveRatingCategory = useMemo(
    () => classifyRatingCategory(room?.variant || variant, room?.timeControl || timeControl),
    [room?.variant, room?.timeControl, variant, timeControl]
  );
  const currentLiveCategoryElo =
    (userRatings?.[liveRatingCategory] as number | undefined) ?? effectiveElo;

  const saveSeatSession = (roomId: string, seatToken: string, color: PieceColor) => {
    try {
      sessionStorage.setItem(SEAT_STORAGE_KEY, JSON.stringify({ roomId, seatToken, myColor: color }));
    } catch {
      // ignore
    }
  };

  const clearSeatSession = () => {
    try {
      sessionStorage.removeItem(SEAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const ensureSocket = (onReady: (sock: WebSocket) => void) => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      onReady(existing);
      return;
    }
    if (existing && existing.readyState === WebSocket.CONNECTING) {
      existing.addEventListener('open', () => onReady(existing), { once: true });
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/arena`);
    wsRef.current = ws;

    ws.addEventListener('open', () => {
      setWsConnected(true);
      onReady(ws);
    });
    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {
          type?: string;
          roomId?: string;
          myColor?: PieceColor | 'spectator';
          seatToken?: string;
          eloBand?: number;
          waitedSec?: number;
          room?: ServerArenaRoom;
          error?: string;
        };
        if (msg.type === 'queue:waiting') {
          setQueueWaiting(true);
          setQueueBandInfo({
            eloBand: typeof msg.eloBand === 'number' ? msg.eloBand : 150,
            waitedSec: typeof msg.waitedSec === 'number' ? msg.waitedSec : 0,
          });
          setErrorMsg(null);
        } else if (msg.type === 'room:assigned' && msg.myColor) {
          setMyColor(msg.myColor);
          setQueueWaiting(false);
          setQueueBandInfo(null);
          setErrorMsg(null);
          if (msg.seatToken && msg.roomId && (msg.myColor === 'w' || msg.myColor === 'b')) {
            saveSeatSession(msg.roomId, msg.seatToken, msg.myColor);
          }
          if (msg.myColor === 'b') setFlipped(true);
          else if (msg.myColor === 'w') setFlipped(false);
        } else if (msg.type === 'room:reconnect_failed') {
          clearSeatSession();
        } else if (msg.type === 'room:state' && msg.room) {
          const nextRoom = msg.room;
          setRoom((prev) => {
            if (prev && nextRoom.moves.length > prev.moves.length) {
              const lastSan = nextRoom.moves[nextRoom.moves.length - 1]?.san || '';
              if (lastSan.includes('+') || lastSan.includes('#')) soundFX.check();
              else if (lastSan.includes('x')) soundFX.capture();
              else soundFX.move();
            }
            return nextRoom;
          });
          setLocalClocks({ w: nextRoom.whiteMs, b: nextRoom.blackMs });
        } else if (msg.type === 'room:pong') {
          const sentAt = Number((msg as { sentAt?: number }).sentAt);
          if (Number.isFinite(sentAt) && sentAt > 0) {
            setMyLagMs(Math.max(4, Math.min(2000, Date.now() - sentAt)));
          }
        } else if (msg.type === 'arena:error' && msg.error) {
          setErrorMsg(msg.error);
          setQueueWaiting(false);
          setQueueBandInfo(null);
        }
      } catch {
        // Ignore malformed server payload
      }
    });
    ws.addEventListener('close', () => {
      if (wsRef.current === ws) wsRef.current = null;
      setWsConnected(false);
      setQueueWaiting(false);
      setQueueBandInfo(null);
    });
  };

  useEffect(() => {
    const goOnline = () => setBrowserOnline(true);
    const goOffline = () => setBrowserOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
      onActiveRoomChange?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!onActiveRoomChange) return;
    if (room) {
      onActiveRoomChange({
        roomId: room.id,
        variant: room.variant,
        timeControl: room.timeControl,
        status: room.status,
      });
    } else {
      onActiveRoomChange(null);
    }
  }, [room?.id, room?.variant, room?.timeControl, room?.status, onActiveRoomChange]);

  // Auto-join challenge link or spectate room from props
  useEffect(() => {
    if (initialChallengeRoomId) {
      ensureSocket((ws) => {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: initialChallengeRoomId,
            token: authTokenRef.current,
          })
        );
      });
      onClearExternalRoom?.();
    } else if (initialSpectateRoomId) {
      ensureSocket((ws) => {
        ws.send(
          JSON.stringify({
            type: 'room:spectate',
            roomId: initialSpectateRoomId,
            token: authTokenRef.current,
          })
        );
      });
      onClearExternalRoom?.();
    }
    // Attempt auto-reconnect if a previous seat exists in sessionStorage
    if (!initialChallengeRoomId && !initialSpectateRoomId) {
      try {
        const rawSeat = sessionStorage.getItem(SEAT_STORAGE_KEY);
        if (rawSeat) {
          const parsed = JSON.parse(rawSeat) as { roomId?: string; seatToken?: string };
          if (parsed.roomId && parsed.seatToken) {
            ensureSocket((ws) => {
              ws.send(
                JSON.stringify({
                  type: 'room:reconnect',
                  roomId: parsed.roomId,
                  seatToken: parsed.seatToken,
                  token: authTokenRef.current,
                })
              );
            });
          }
        }
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChallengeRoomId, initialSpectateRoomId]);

  // Update tick for disconnect grace OR Move-1 20s abort bar
  useEffect(() => {
    const hasDeadline = Boolean(
      room?.disconnectDeadlines?.w ||
        room?.disconnectDeadlines?.b ||
        (room?.abortDeadlineAt && (room?.moves?.length || 0) < 2)
    );
    if (!hasDeadline || room?.status !== 'active') return;
    setGraceTickMs(Date.now());
    const timer = window.setInterval(() => setGraceTickMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [room?.disconnectDeadlines?.w, room?.disconnectDeadlines?.b, room?.abortDeadlineAt, room?.moves?.length, room?.status]);

  // Smooth client-side clock interpolation + real ping lag heartbeat
  useEffect(() => {
    if (!room || room.status !== 'active') return;
    const pingTimer = window.setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'room:ping',
            roomId: room.id,
            lagMs: myLagMs,
            sentAt: Date.now(),
          })
        );
      }
    }, 5000);
    const clockTimer =
      room.moves.length >= 2
        ? window.setInterval(() => {
            setLocalClocks((prev) => ({
              w: room.turn === 'w' ? Math.max(0, prev.w - 100) : prev.w,
              b: room.turn === 'b' ? Math.max(0, prev.b - 100) : prev.b,
            }));
          }, 100)
        : undefined;
    return () => {
      window.clearInterval(pingTimer);
      if (clockTimer) window.clearInterval(clockTimer);
    };
  }, [room?.id, room?.status, room?.turn, room?.moves.length, myLagMs]);

  // Enter-to-focus SAN keyboard input when enabled
  useEffect(() => {
    if (!prefs.sanKeyboardInput || !room || room.status !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement !== sanInputRef.current) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          sanInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prefs.sanKeyboardInput, room?.status]);

  // Auto-enter fullscreen whenever a live game starts (once per room + round so Exit stays respected)
  useEffect(() => {
    if (!room || room.status !== 'active') return;
    if (myColor !== 'w' && myColor !== 'b') return;
    const sig = `${room.id}-r${room.series.round}`;
    if (autoFsRoundRef.current === sig) return;
    autoFsRoundRef.current = sig;
    setFullScreenGame(true);
  }, [room?.id, room?.status, room?.series.round, myColor]);

  // Record finished match + confetti celebration
  useEffect(() => {
    if (!room || room.status !== 'finished' || !room.winner) return;
    const sig = `${room.id}-r${room.series.round}`;
    if (recordedRoundRef.current === sig) return;
    recordedRoundRef.current = sig;

    if (myColor === 'w' || myColor === 'b') {
      if (room.winner === myColor) {
        soundFX.victory();
        if (room.resultReason?.toLowerCase().includes('checkmate')) {
          confetti({
            particleCount: 70,
            spread: 75,
            origin: { y: 0.55 },
            disableForReducedMotion: true,
          });
        }
      } else if (room.winner !== 'draw') {
        soundFX.defeat();
      }
    }

    if (room.moves.length > 0 && (myColor === 'w' || myColor === 'b')) {
      preFinishRatingRef.current = {
        sig,
        beforeElo: currentLiveCategoryElo,
        category: liveRatingCategory.toUpperCase(),
      };
      const pgnRes =
        room.winner === 'w' ? '1-0' : room.winner === 'b' ? '0-1' : '1/2-1/2';
      const opening = detectOpeningFromMoves(room.moves.map((m) => m.san || ''));
      onGameCompleted({
        id: `live-${room.id}-${room.series.round}-${Date.now()}`,
        white: room.whiteName,
        black: room.blackName,
        whiteElo: 1620,
        blackElo: 1620,
        variant: room.variant,
        timeControl: `${room.timeControl} · Live`,
        result: pgnRes,
        reason: room.resultReason || 'Finished',
        date: new Date().toISOString().slice(0, 10),
        moves: room.moves,
        fens: room.fens,
        pgn: exportPgn({
          white: room.whiteName,
          black: room.blackName,
          variant: room.variant,
          result: pgnRes,
          moves: room.moves,
        }),
        openingEco: opening.eco,
        openingName: opening.name,
        userColor: myColor,
        moveTimesMs: Array.isArray(room.moveTimesMs) ? room.moveTimesMs : undefined,
      });
    } else {
      preFinishRatingRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.winner, room?.series.round]);

  const boardState = useMemo(() => {
    if (!room) return createInitialState(variant);
    try {
      return parseFen(room.fen, room.variant);
    } catch {
      return createInitialState(room.variant);
    }
  }, [room, variant]);

  const lastMove = useMemo(() => {
    if (!room || room.moves.length === 0) return null;
    const mv = room.moves[room.moves.length - 1];
    return { from: mv.from, to: mv.to };
  }, [room]);

  useEffect(() => {
    if (!premovesEnabled || !room || room.status !== 'active') {
      if (premoveQueue.length > 0) setPremoveQueue([]);
    }
  }, [premovesEnabled, room?.id, room?.status, premoveQueue.length]);

  useEffect(() => {
    if (!premovesEnabled || !room || !wsRef.current || room.status !== 'active') return;
    if (myColor !== 'w' && myColor !== 'b') return;
    if (room.turn !== myColor || premoveQueue.length === 0) return;

    const [nextPre, ...restQueue] = premoveQueue;
    const legal = getLegalMoves(boardState);
    const matching = legal.filter(
      (m) =>
        !m.isDrop &&
        m.from &&
        m.from[0] === nextPre.from[0] &&
        m.from[1] === nextPre.from[1] &&
        m.to[0] === nextPre.to[0] &&
        m.to[1] === nextPre.to[1]
    );
    if (matching.length > 0) {
      setPremoveQueue(restQueue);
      const picked = matching.find((m) => m.promotion === 'q') || matching[0];
      wsRef.current.send(
        JSON.stringify({
          type: 'room:move',
          roomId: room.id,
          uci: moveToUci(picked),
          token: authToken,
        })
      );
    } else {
      setPremoveQueue([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premovesEnabled, room?.id, room?.status, room?.turn, room?.fen, myColor, boardState, premoveQueue]);

  const handleJoinQueue = () => {
    setErrorMsg(null);
    setStartedPlayerName(authUser?.username || 'Anonymous');
    ensureSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'queue:join',
          variant,
          timeControl,
          elo: effectiveElo,
          colorPref,
          excludeProvisional,
          token: authToken,
        })
      );
    });
  };

  const handleCancelQueue = () => {
    wsRef.current?.send(JSON.stringify({ type: 'queue:leave' }));
    setQueueWaiting(false);
    setQueueBandInfo(null);
  };

  const handleCreateChallenge = () => {
    setErrorMsg(null);
    setStartedPlayerName(authUser?.username || 'Anonymous');
    const chosenOdds = ODDS_FENS.find((o) => o.id === oddsId);
    ensureSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'room:create',
          variant,
          timeControl,
          customInitialFen: variant === 'standard' && chosenOdds?.fen ? chosenOdds.fen : undefined,
          token: authToken,
        })
      );
    });
  };

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim();
    if (!cleaned) return;
    setStartedPlayerName(authUser?.username || 'Anonymous');
    ensureSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomId: cleaned,
          token: authToken,
        })
      );
    });
  };

  const handleMove = (mv: Move) => {
    if (!room || !wsRef.current || room.status !== 'active') return;
    if (myColor !== 'w' && myColor !== 'b') return;
    if (room.turn !== myColor) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'room:move',
        roomId: room.id,
        uci: moveToUci(mv),
        token: authToken,
      })
    );
  };

  const sendRoomAction = (type: string, extra?: Record<string, unknown>) => {
    if (!room || !wsRef.current) return;
    wsRef.current.send(
      JSON.stringify({
        type,
        roomId: room.id,
        token: authToken,
        ...(extra || {}),
      })
    );
  };

  const topSide: PieceColor = flipped ? 'w' : 'b';
  const bottomSide: PieceColor = flipped ? 'b' : 'w';
  const challengeShareUrl = room
    ? `${window.location.origin}${window.location.pathname}?challenge=${room.id}`
    : '';

  const tenthsPolicy = prefs.tenthsDisplay || 'under10';
  const topLag = room ? (topSide === 'w' ? room.whiteLagMs ?? myLagMs : room.blackLagMs ?? myLagMs) : myLagMs;
  const bottomLag = room ? (bottomSide === 'w' ? room.whiteLagMs ?? myLagMs : room.blackLagMs ?? myLagMs) : myLagMs;
  const oppPlayerName =
    room && (myColor === 'w' || myColor === 'b')
      ? myColor === 'w'
        ? room.blackName
        : room.whiteName
      : '';
  const h2hStats = useMemo(() => {
    if (!oppPlayerName || oppPlayerName.includes('Waiting')) return null;
    const vsGames = games.filter(
      (g) =>
        g.white.toLowerCase() === oppPlayerName.toLowerCase() ||
        g.black.toLowerCase() === oppPlayerName.toLowerCase()
    );
    let w = 0;
    let d = 0;
    let l = 0;
    for (const g of vsGames) {
      if (g.result === '1/2-1/2') d++;
      else if (
        (g.white.toLowerCase() === oppPlayerName.toLowerCase() && g.result === '0-1') ||
        (g.black.toLowerCase() === oppPlayerName.toLowerCase() && g.result === '1-0')
      )
        w++;
      else l++;
    }
    return { total: vsGames.length, w, d, l };
  }, [oppPlayerName, games]);

  const renderLagBars = (ms: number) => {
    const bars = ms < 60 ? 4 : ms < 140 ? 3 : ms < 280 ? 2 : 1;
    return (
      <span className="inline-flex items-end gap-[2px] h-3" title={`Ping ${ms}ms`}>
        {[1, 2, 3, 4].map((lvl) => (
          <span
            key={lvl}
            className={`w-[2.5px] rounded-xs ${
              lvl <= bars ? (bars >= 3 ? 'bg-emerald-500' : 'bg-amber-500') : 'bg-stone-300 dark:bg-zinc-700'
            }`}
            style={{ height: `${lvl * 25}%` }}
          />
        ))}
      </span>
    );
  };

  const liveVariantLabel =
    VARIANTS.find((v) => v.id === (room?.variant || variant))?.name || 'Standard Chess';

  const buildLivePlayerInfo = (side: PieceColor): FullscreenPlayerCardInfo => {
    const rawName = room
      ? side === 'w'
        ? room.whiteName
        : room.blackName
      : side === bottomSide
      ? authUser?.username || 'Anonymous'
      : 'Waiting for Opponent';
    const isWaitingSeat = !room
      ? side !== bottomSide
      : rawName.toLowerCase().includes('waiting');
    const disconnected = Boolean(room?.disconnectDeadlines?.[side]);
    const isOnline = isWaitingSeat
      ? false
      : room
      ? browserOnline && wsConnected && !disconnected
      : browserOnline;
    const connectionLabel = isWaitingSeat
      ? 'Offline (Waiting)'
      : disconnected
      ? 'Offline (Disconnected)'
      : isOnline
      ? 'Online'
      : 'Offline';
    const roleLabel =
      myColor === side ? 'You' : myColor === 'spectator' ? 'Player' : 'Opponent';
    return {
      side,
      name: rawName,
      timeDisplay: formatMs(side === 'w' ? localClocks.w : localClocks.b, tenthsPolicy),
      isActiveTurn: Boolean(room && room.status === 'active' && room.turn === side),
      isOnline,
      connectionLabel,
      roleLabel,
    };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Board Column */}
      <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-zinc-100">
              <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
              <span className="truncate">
                {room
                  ? topSide === 'w'
                    ? room.whiteName
                    : room.blackName
                  : 'Waiting for Live Match'}
              </span>
              {room && (topSide === 'w' ? room.whiteIsGuest : room.blackIsGuest) && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-stone-500">
                  Guest
                </span>
              )}
              {room && renderLagBars(topLag)}
            </div>
            <MaterialStrip state={boardState} side={topSide} pieceSet={prefs.pieceSet} />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`font-mono tabular-nums text-base font-semibold px-2.5 py-1 rounded ${
                room && room.status === 'active' && room.turn === topSide
                  ? 'bg-emerald-600 text-white'
                  : 'bg-stone-100 dark:bg-zinc-800 text-stone-800 dark:text-zinc-200'
              }`}
            >
              {formatMs(topSide === 'w' ? localClocks.w : localClocks.b, tenthsPolicy)}
            </span>
            {onChangePieceSet && (
              <button
                type="button"
                onClick={() => onChangePieceSet(prefs.pieceSet === 'imperial' ? 'classic' : 'imperial')}
                title={
                  prefs.pieceSet === 'imperial'
                    ? 'Switch to 2D Classic pieces'
                    : 'Switch to 3D Chess Game pieces'
                }
                className="px-2 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                {prefs.pieceSet === 'imperial' ? (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5" />
                    2D
                  </>
                ) : (
                  <>
                    <Box className="w-3.5 h-3.5 text-amber-600" />
                    3D
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFullScreenGame(true)}
              title="Full Screen Game"
              className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 cursor-pointer"
            >
              <Expand className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!fullScreenGame && (
          <div className="w-full max-w-[540px] min-h-[260px] rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 px-6 py-10 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Expand className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-xs">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                {room && room.status === 'active'
                  ? 'Live Game in Progress'
                  : room && room.status === 'finished'
                  ? 'Game Finished'
                  : 'Board Opens in Full Screen'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {room && room.status === 'active'
                  ? 'Return to full screen to continue your match on the board.'
                  : room && room.status === 'finished'
                  ? 'Open full screen to inspect the final board position.'
                  : 'The board automatically opens in full screen when the match starts.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFullScreenGame(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Expand className="w-4 h-4" />
              {room && room.status === 'active'
                ? 'Resume Full Screen'
                : 'Open Full Screen Board'}
            </button>
          </div>
        )}

        <FullscreenGameOverlay
          open={fullScreenGame}
          onClose={() => setFullScreenGame(false)}
          startedByName={startedPlayerName}
          variantLabel={liveVariantLabel}
          timeControlLabel={room?.timeControl || timeControl}
          gameActive={Boolean(room && room.status === 'active')}
          isFinished={Boolean(room && room.status === 'finished')}
          resultSummary={
            room && room.status === 'finished'
              ? room.winner === 'draw'
                ? room.resultReason || 'Draw'
                : `${room.winner === 'w' ? room.whiteName : room.blackName} Wins · ${room.resultReason || ''}`
              : null
          }
          matchOutcome={
            !room || room.status !== 'finished'
              ? null
              : room.resultReason?.toLowerCase().includes('abort')
              ? 'aborted'
              : room.winner === 'draw'
              ? 'draw'
              : myColor === 'w' || myColor === 'b'
              ? room.winner === myColor
                ? 'win'
                : 'loss'
              : 'finished'
          }
          eloSummary={
            room && room.status === 'finished' && (myColor === 'w' || myColor === 'b')
              ? (() => {
                  const sig = `${room.id}-r${room.series.round}`;
                  const snap =
                    preFinishRatingRef.current?.sig === sig ? preFinishRatingRef.current : null;
                  const delta =
                    snap && userRatings
                      ? currentLiveCategoryElo - snap.beforeElo
                      : null;
                  return {
                    delta,
                    currentElo: currentLiveCategoryElo,
                    categoryLabel: (snap?.category || liveRatingCategory.toUpperCase()),
                    note:
                      room.moves.length === 0 || room.resultReason?.toLowerCase().includes('abort')
                        ? 'Aborted · No ELO change'
                        : 'Live match',
                  };
                })()
              : null
          }
          onAnalyzeGame={
            room && room.status === 'finished' && onSendToAnalysis
              ? () => {
                  setFullScreenGame(false);
                  onSendToAnalysis({
                    fen: room.fens?.[0],
                    moves: room.moves,
                    fens: room.fens,
                    moveTimesMs: room.moveTimesMs,
                    variant: room.variant,
                  });
                }
              : undefined
          }
          topPlayer={buildLivePlayerInfo(topSide)}
          bottomPlayer={buildLivePlayerInfo(bottomSide)}
          displayedState={boardState}
          pieceSet={prefs.pieceSet}
          moves={room?.moves || []}
          canResign={Boolean(room && room.status === 'active' && (myColor === 'w' || myColor === 'b'))}
          onResign={() => sendRoomAction('room:resign')}
          canAbort={Boolean(room && room.status === 'active' && room.moves.length < 2 && (myColor === 'w' || myColor === 'b'))}
          onAbort={() => sendRoomAction('room:abort')}
          canOfferDraw={Boolean(room && room.status === 'active' && (myColor === 'w' || myColor === 'b'))}
          drawOfferSent={Boolean(room && (myColor === 'w' || myColor === 'b') && room.drawOfferBy === myColor)}
          incomingDrawOffer={Boolean(room && room.status === 'active' && (myColor === 'w' || myColor === 'b') && room.drawOfferBy && room.drawOfferBy !== myColor)}
          onOfferDraw={() => sendRoomAction('room:draw_offer')}
          onAcceptDraw={() => sendRoomAction('room:draw_accept')}
          canTakeback={Boolean(room && room.status === 'active' && room.moves.length > 0 && (myColor === 'w' || myColor === 'b'))}
          takebackOfferSent={Boolean(room && (myColor === 'w' || myColor === 'b') && room.takebackOfferBy === myColor)}
          incomingTakebackOffer={Boolean(room && room.status === 'active' && (myColor === 'w' || myColor === 'b') && room.takebackOfferBy && room.takebackOfferBy !== myColor)}
          onTakeback={() => sendRoomAction('room:takeback_request')}
          onAcceptTakeback={() => sendRoomAction('room:takeback_accept')}
          onFlipBoard={() => setFlipped((f) => !f)}
          flipped={flipped}
          interactive3d={
            Boolean(room) &&
            room?.status === 'active' &&
            (myColor === 'w' || myColor === 'b') &&
            room?.turn === myColor
          }
          allowedColor3d={myColor === 'w' || myColor === 'b' ? myColor : 'both'}
          autoQueen3d={prefs.autoQueen}
          lastMove3d={lastMove}
          onMove3d={handleMove}
          onChangePieceSet={onChangePieceSet}
          offlineNotice={
            room &&
            room.status === 'active' &&
            (room.disconnectDeadlines?.w || room.disconnectDeadlines?.b)
              ? (() => {
                  const oppColor: PieceColor | null =
                    myColor === 'w' ? 'b' : myColor === 'b' ? 'w' : room.disconnectDeadlines?.w ? 'w' : 'b';
                  const deadline = oppColor ? room.disconnectDeadlines?.[oppColor] : null;
                  if (!deadline) return null;
                  const remSec = Math.max(0, Math.ceil((deadline - graceTickMs) / 1000));
                  const mins = Math.floor(remSec / 60);
                  const secs = String(remSec % 60).padStart(2, '0');
                  const oppName = oppColor === 'w' ? room.whiteName : room.blackName;
                  return (
                    <div className="px-3.5 py-2 rounded-xl bg-[#2f2316] border border-amber-500/80 flex items-center gap-3 text-xs text-amber-100 shadow-lg">
                      <span className="font-medium whitespace-nowrap">
                        {oppName} offline — loses in{' '}
                        <span className="font-mono font-bold tabular-nums">
                          {mins}:{secs}
                        </span>
                      </span>
                      {remSec === 0 && (myColor === 'w' || myColor === 'b') && (
                        <button
                          type="button"
                          onClick={() => sendRoomAction('room:claim_victory')}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Claim Win
                        </button>
                      )}
                    </div>
                  );
                })()
              : undefined
          }
          onStartOrRematch={
            room?.status === 'finished' && (myColor === 'w' || myColor === 'b')
              ? () => sendRoomAction('room:rematch')
              : undefined
          }
          startOrRematchLabel={
            room && (myColor === 'w' || myColor === 'b') && room.rematchVotes[myColor]
              ? 'Waiting Rematch...'
              : 'Rematch (Bo3)'
          }
          renderBoard={(px) => (
            <ChessBoard
              state={boardState}
              onMove={handleMove}
              flipped={flipped}
              interactive={
                Boolean(room) &&
                room?.status === 'active' &&
                (myColor === 'w' || myColor === 'b') &&
                (room?.turn === myColor || premovesEnabled)
              }
              allowedColor={myColor === 'w' || myColor === 'b' ? myColor : 'both'}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              boardBorder={prefs.boardBorder}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              showLastMove={prefs.showLastMove !== false}
              pieceScale={prefs.pieceScale || 'normal'}
              boardFx={prefs.boardFx !== false}
              keyboardCursorEnabled={prefs.keyboardCursor}
              autoQueen={prefs.autoQueen}
              confirmMove={prefs.confirmMove}
              moveMethod={prefs.moveMethod}
              blindfoldMode={prefs.blindfoldMode}
              board3d={prefs.board3d}
              boardPxSize={px}
              castlingStyle={prefs.castlingStyle}
              screenReaderMode={prefs.screenReaderMode}
              premoveQueue={premovesEnabled ? premoveQueue : []}
              onPremoveQueueChange={premovesEnabled ? setPremoveQueue : undefined}
              lastMove={lastMove}
            />
          )}
        />

        {premovesEnabled && premoveQueue.length > 0 && (
          <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200">
            <span>
              {premoveQueue.length} {premoveQueue.length === 1 ? 'premove' : 'premoves'} queued — right-click board or click Cancel to clear
            </span>
            <button
              type="button"
              onClick={() => setPremoveQueue([])}
              className="font-semibold underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-zinc-100">
              <User className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                {room
                  ? bottomSide === 'w'
                    ? room.whiteName
                    : room.blackName
                  : authUser
                  ? authUser.username
                  : 'Anonymous'}
              </span>
              {room
                ? (bottomSide === 'w' ? room.whiteIsGuest : room.blackIsGuest) && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-stone-500">
                      Guest
                    </span>
                  )
                : !authUser && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-stone-500">
                      Guest
                    </span>
                  )}
              {room && renderLagBars(bottomLag)}
            </div>
            <MaterialStrip state={boardState} side={bottomSide} pieceSet={prefs.pieceSet} />
          </div>
          <span
            className={`font-mono tabular-nums text-base font-semibold px-2.5 py-1 rounded ${
              room && room.status === 'active' && room.turn === bottomSide
                ? 'bg-emerald-600 text-white'
                : 'bg-stone-100 dark:bg-zinc-800 text-stone-800 dark:text-zinc-200'
            }`}
          >
            {formatMs(bottomSide === 'w' ? localClocks.w : localClocks.b, tenthsPolicy)}
          </span>
        </div>
      </div>

      {/* Matchmaking / Challenge / Controls Column */}
      <div className="lg:col-span-5 space-y-4">
        {!room && (
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                Live Human Multiplayer
              </h2>
              <span className="text-[11px] font-mono text-stone-500">WebSocket Arena</span>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Variant
                </label>
                <select
                  value={variant}
                  onChange={(e) => setVariant(e.target.value as ChessVariant)}
                  className="w-full px-2.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                >
                  {VARIANTS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Time Control (incl. Ultrabullet)
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {LIVE_TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc}
                      type="button"
                      onClick={() => setTimeControl(tc)}
                      className={`py-1.5 rounded border text-[11px] font-mono font-semibold ${
                        timeControl === tc
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                      }`}
                    >
                      {tc === '0.25+0' ? '¼+0' : tc === '0.5+0' ? '½+0' : tc}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Color Preference
                </label>
                <div className="flex gap-1">
                  {(['random', 'w', 'b'] as const).map((cp) => (
                    <button
                      key={cp}
                      type="button"
                      onClick={() => setColorPref(cp)}
                      className={`flex-1 py-1 rounded border text-[11px] font-semibold ${
                        colorPref === cp
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-stone-200 dark:border-zinc-700'
                      }`}
                    >
                      {cp === 'random' ? 'Random' : cp === 'w' ? 'White' : 'Black'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Challenge Piece Odds
                </label>
                <select
                  value={oddsId}
                  onChange={(e) => setOddsId(e.target.value)}
                  className="w-full px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                >
                  {ODDS_FENS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeProvisional}
                onChange={(e) => setExcludeProvisional(e.target.checked)}
                className="accent-emerald-600"
              />
              Exclude provisional (?) opponents in quick pairing
            </label>

            {queueWaiting ? (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="font-medium text-amber-900 dark:text-amber-200">
                    Searching for human opponent ({variant} · {timeControl})...
                  </div>
                  <div className="font-mono tabular-nums text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    Elo band {Math.max(400, effectiveElo - (queueBandInfo?.eloBand ?? 150))}–
                    {effectiveElo + (queueBandInfo?.eloBand ?? 150)} (±{queueBandInfo?.eloBand ?? 150}) · Waited{' '}
                    {queueBandInfo?.waitedSec ?? 0}s
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelQueue}
                  className="px-2.5 py-1 rounded bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 font-semibold shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleJoinQueue}
                  className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Swords className="w-4 h-4" />
                  1v1 Quick Pairing
                </button>
                <button
                  type="button"
                  onClick={handleCreateChallenge}
                  className="py-2.5 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-700 text-stone-900 dark:text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Link2 className="w-4 h-4 text-emerald-600" />
                  Create Challenge Link
                </button>
              </div>
            )}

            <form
              onSubmit={handleJoinCode}
              className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex gap-2"
            >
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Paste Room Code (e.g. rm-xxxx)..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
              >
                Join Room
              </button>
            </form>
          </div>
        )}

        {room && (
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                  <span>Room {room.id}</span>
                  {myColor === 'spectator' && (
                    <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      Spectating
                    </span>
                  )}
                </div>
                <div className="text-xs text-stone-500 font-mono">
                  {room.variant} · {room.timeControl} · Bo3 Round {room.series.round} (W:{room.series.w} / B:{room.series.b} / D:{room.series.draws})
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs font-mono text-stone-500 flex items-center gap-1 mr-1">
                  <Eye className="w-3.5 h-3.5" />
                  {room.spectatorCount}
                </span>
                <button
                  type="button"
                  onClick={() => setFullScreenGame(true)}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                  title="Full Screen Game"
                >
                  <Expand className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400"
                  title="Flip Board"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearSeatSession();
                    wsRef.current?.close();
                    wsRef.current = null;
                    setWsConnected(false);
                    setFullScreenGame(false);
                    setRoom(null);
                    setMyColor(null);
                  }}
                  className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium"
                >
                  Leave
                </button>
              </div>
            </div>

            {h2hStats && (
              <div className="px-3 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 flex items-center justify-between text-[11px] text-stone-600 dark:text-zinc-400">
                <span>Head-to-Head vs {oppPlayerName}:</span>
                <span className="font-mono font-semibold tabular-nums text-stone-900 dark:text-zinc-100">
                  +{h2hStats.w} ={h2hStats.d} −{h2hStats.l} ({h2hStats.total} games)
                </span>
              </div>
            )}

            {room.status === 'active' && room.moves.length < 2 && room.abortDeadlineAt && (() => {
              const remAbort = Math.max(0, Math.ceil((room.abortDeadlineAt - graceTickMs) / 1000));
              const pct = Math.min(100, Math.max(0, Math.round((remAbort / 20) * 100)));
              return (
                <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-600 dark:text-zinc-400">
                      Move 1 Abort Countdown
                    </span>
                    <span className="font-mono font-bold tabular-nums">{remAbort}s</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })()}

            {room.status === 'active' &&
              (room.disconnectDeadlines?.w || room.disconnectDeadlines?.b) && (() => {
                const oppColor: PieceColor | null =
                  myColor === 'w' ? 'b' : myColor === 'b' ? 'w' : room.disconnectDeadlines?.w ? 'w' : 'b';
                const deadline = oppColor ? room.disconnectDeadlines?.[oppColor] : null;
                if (!deadline) return null;
                const remSec = Math.max(0, Math.ceil((deadline - graceTickMs) / 1000));
                const mins = Math.floor(remSec / 60);
                const secs = String(remSec % 60).padStart(2, '0');
                const oppName = oppColor === 'w' ? room.whiteName : room.blackName;
                return (
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                    <div className="flex items-center justify-between gap-2">
                      <span>{oppName} offline — loses in 5m</span>
                      <span className="font-mono font-bold tabular-nums">{mins}:{secs}</span>
                    </div>
                    {remSec === 0 && (myColor === 'w' || myColor === 'b') && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => sendRoomAction('room:claim_victory')}
                          className="flex-1 py-1 rounded bg-emerald-600 text-white font-semibold"
                        >
                          Claim Victory
                        </button>
                        <button
                          type="button"
                          onClick={() => sendRoomAction('room:claim_draw')}
                          className="flex-1 py-1 rounded border border-amber-500 font-semibold"
                        >
                          Call Draw
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

            {room.status === 'waiting' && (
              <div className="p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2 text-xs">
                <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                  Share this Challenge Link with a friend:
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={challengeShareUrl}
                    className="flex-1 px-2 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-zinc-950 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(challengeShareUrl).catch(() => {});
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1 shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {/* Incoming Draw / Takeback Offers */}
            {room.status === 'active' &&
              (myColor === 'w' || myColor === 'b') &&
              room.drawOfferBy &&
              room.drawOfferBy !== myColor && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-center justify-between text-xs">
                  <span>Opponent offered a draw.</span>
                  <button
                    type="button"
                    onClick={() => sendRoomAction('room:draw_accept')}
                    className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold"
                  >
                    Accept Draw
                  </button>
                </div>
              )}

            {room.status === 'active' &&
              (myColor === 'w' || myColor === 'b') &&
              room.takebackOfferBy &&
              room.takebackOfferBy !== myColor && (
                <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-300 dark:border-sky-800 flex items-center justify-between text-xs">
                  <span>Opponent requests a takeback.</span>
                  <button
                    type="button"
                    onClick={() => sendRoomAction('room:takeback_accept')}
                    className="px-2.5 py-1 rounded bg-sky-600 text-white font-semibold"
                  >
                    Allow Takeback
                  </button>
                </div>
              )}

            {/* Finished Banner + Best-of-3 Rematch */}
            {room.status === 'finished' && (
              <div className="p-3 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-stone-300 dark:border-zinc-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      {room.winner === 'draw'
                        ? 'Game Drawn'
                        : `${room.winner === 'w' ? room.whiteName : room.blackName} Wins!`}
                    </div>
                    <div className="text-xs text-stone-500">{room.resultReason}</div>
                  </div>
                  {(myColor === 'w' || myColor === 'b') && (
                    <button
                      type="button"
                      disabled={room.rematchVotes[myColor]}
                      onClick={() => sendRoomAction('room:rematch')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {room.rematchVotes[myColor] ? 'Waiting Rematch...' : 'Rematch (Bo3)'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Live Match Controls */}
            {room.status === 'active' && (myColor === 'w' || myColor === 'b') && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {room.moves.length < 2 && (
                    <button
                      type="button"
                      onClick={() => sendRoomAction('room:abort')}
                      className="py-1.5 px-2.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-semibold"
                    >
                      Abort Game
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={room.moves.length === 0 || room.takebackOfferBy === myColor}
                    onClick={() => sendRoomAction('room:takeback_request')}
                    className="flex-1 py-1.5 px-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium disabled:opacity-40 flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {room.takebackOfferBy === myColor ? 'Takeback Sent' : 'Takeback'}
                  </button>
                  <button
                    type="button"
                    disabled={room.drawOfferBy === myColor}
                    onClick={() => sendRoomAction('room:draw_offer')}
                    className="flex-1 py-1.5 px-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium disabled:opacity-40 flex items-center justify-center gap-1"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    {room.drawOfferBy === myColor ? 'Draw Sent' : 'Offer Draw'}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendRoomAction('room:resign')}
                    className="flex-1 py-1.5 px-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium flex items-center justify-center gap-1"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Resign
                  </button>
                </div>

                {prefs.sanKeyboardInput && room.turn === myColor && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const mv = sanToMove(boardState, sanInput.trim());
                      if (mv) {
                        handleMove(mv);
                        setSanInput('');
                      }
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      ref={sanInputRef}
                      type="text"
                      value={sanInput}
                      onChange={(e) => setSanInput(e.target.value)}
                      placeholder="Type SAN move (e.g. Nf3, O-O) + Enter"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs"
                    />
                  </form>
                )}
              </div>
            )}

            {/* Room Move List */}
            <div className="max-h-32 overflow-y-auto thin-scroll p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-100 dark:border-zinc-800 font-mono text-xs flex flex-wrap gap-1.5">
              {room.moves.length === 0 ? (
                <span className="text-stone-400 font-sans">No moves played yet.</span>
              ) : (
                room.moves.map((m, idx) => (
                  <span key={idx} className="text-stone-800 dark:text-zinc-200">
                    {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ''}
                    {m.san}{' '}
                  </span>
                ))
              )}
            </div>

            {/* Spectator Virtual Coin Prediction */}
            {myColor === 'spectator' && (
              <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    Spectator Outcome Prediction (+25 Coins)
                  </span>
                  {spectatorPick && (
                    <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
                      Pick: {spectatorPick === 'w' ? room.whiteName : spectatorPick === 'b' ? room.blackName : 'Draw'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    ['w', `${room.whiteName}`],
                    ['draw', 'Draw'],
                    ['b', `${room.blackName}`],
                  ] as const).map(([outcome, label]) => (
                    <button
                      key={outcome}
                      type="button"
                      disabled={room.status === 'finished'}
                      onClick={() => setSpectatorPick(outcome)}
                      className={`py-1.5 px-2 rounded-lg border font-semibold truncate transition-colors disabled:opacity-50 ${
                        spectatorPick === outcome
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-900 text-stone-800 dark:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {room.status === 'finished' && spectatorPick && (
                  <div className="font-medium">
                    {room.winner === spectatorPick ? (
                      <button
                        type="button"
                        disabled={predictionSettledKey === `${room.id}-${room.series.round}`}
                        onClick={() => {
                          setPredictionSettledKey(`${room.id}-${room.series.round}`);
                          onPredictionWin?.(25, 'Correct Spectator Prediction');
                        }}
                        className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold"
                      >
                        {predictionSettledKey === `${room.id}-${room.series.round}`
                          ? 'Claimed +25 Caissa Coins!'
                          : 'Prediction Won! Claim +25 Caissa Coins'}
                      </button>
                    ) : (
                      <span className="text-stone-500">
                        Result did not match your prediction — pick again on the rematch!
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Separate Player vs Spectator Room Chat Tabs (hidden in Kid Mode) */}
            {!prefs.kidMode && (
              <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-stone-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    Chat
                  </div>
                  <div className="flex gap-1">
                    {(['player', 'spectator'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setChatTab(tab)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          chatTab === tab
                            ? 'bg-emerald-600 text-white'
                            : 'bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {tab === 'player' ? 'Players' : 'Spectator Room'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-28 overflow-y-auto thin-scroll space-y-1 bg-stone-50 dark:bg-zinc-950 rounded-lg p-2 border border-stone-100 dark:border-zinc-800 text-xs">
                  {((chatTab === 'spectator' ? room.spectatorChat : room.chat) || []).length === 0 ? (
                    <p className="text-stone-400 text-[11px]">
                      {chatTab === 'spectator'
                        ? 'Spectator kibitz room (invisible to players).'
                        : 'Say glhf!'}
                    </p>
                  ) : (
                    ((chatTab === 'spectator' ? room.spectatorChat : room.chat) || []).map((c) => (
                      <div key={c.id} className="leading-snug">
                        <span className="font-semibold text-stone-800 dark:text-zinc-200">
                          {c.author}
                          {c.isGuest ? ' (Guest)' : ''}:{' '}
                        </span>
                        <span className="text-stone-600 dark:text-zinc-400">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = chatInput.trim();
                    if (!clean) return;
                    sendRoomAction('room:chat', {
                      text: clean,
                      channel: myColor === 'spectator' ? 'spectator' : chatTab,
                    });
                    setChatInput('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={chatTab === 'spectator' ? 'Spectator chat...' : 'Chat with opponent...'}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
