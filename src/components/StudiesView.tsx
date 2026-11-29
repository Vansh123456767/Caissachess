import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BoardAnnotation,
  GameRecord,
  Move,
  Study,
  StudyChapter,
  UserPreferences,
} from '../types/chess';
import {
  createInitialState,
  exportPgn,
  makeMove,
  parseFen,
  parsePgn,
  toFen,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  BarChart3,
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  GraduationCap,
  Lightbulb,
  Lock,
  Microscope,
  Plus,
  Radio,
  RotateCcw,
  Share2,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';

interface StudiesViewProps {
  prefs: UserPreferences;
  games: GameRecord[];
  onOpenGameInAnalysis: (game: GameRecord) => void;
}

function buildSeedStudies(): Study[] {
  const operaPgn = `[Event "Opera Box Game"]\n[White "Paul Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
  const parsed = parsePgn(operaPgn);
  const startFen = toFen(createInitialState('standard'));

  return [
    {
      id: 'study-opera',
      title: "Morphy's Opera Game — Development & Sacrifice",
      author: 'Caissa Library',
      description: 'Classic demonstration of rapid piece development, pinning, and exchange sacrifices.',
      updatedAt: Date.now() - 86400000,
      chapters: [
        {
          id: 'ch-opera-1',
          title: 'Chapter 1: Full Annotated Game',
          initialFen: startFen,
          variant: 'standard',
          moves: parsed.moves,
          fens: parsed.fens,
          comments: {
            19: '10. Nxb5! Morphy sacrifices a knight to open the d-file and accelerate attack on the uncastled king.',
            25: '13. Rxd7! Eliminating a key defender before bringing the second rook into the pin.',
            31: '16. Qb8+! Deflecting the knight away from d8 so Rd8# delivers a picturesque mate.',
          },
          nags: { 19: '!!', 25: '!', 31: '!!' },
          annotations: {
            19: { arrows: [{ from: 'c3', to: 'b5', color: '#10b981' }], squares: [] },
            31: { arrows: [{ from: 'b3', to: 'b8', color: '#10b981' }, { from: 'd1', to: 'd8', color: '#d97706' }], squares: [] },
          },
        },
      ],
    },
  ];
}

export const StudiesView: React.FC<StudiesViewProps> = ({
  prefs,
  games,
  onOpenGameInAnalysis,
}) => {
  const [subTab, setSubTab] = useState<'studies' | 'insights'>('studies');

  const [studies, setStudies] = useState<Study[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_studies_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return buildSeedStudies();
  });

  useEffect(() => {
    try {
      localStorage.setItem('caissa_studies_v1', JSON.stringify(studies));
    } catch {
      // ignore
    }
  }, [studies]);

  const [activeStudyId, setActiveStudyId] = useState<string>(studies[0]?.id || '');
  const activeStudy = studies.find((s) => s.id === activeStudyId) || studies[0];
  const [activeChapterId, setActiveChapterId] = useState<string>(activeStudy?.chapters[0]?.id || '');
  const activeChapter =
    activeStudy?.chapters.find((c) => c.id === activeChapterId) || activeStudy?.chapters[0];

  const [ply, setPly] = useState(0);
  const [newStudyTitle, setNewStudyTitle] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [lessonMode, setLessonMode] = useState(false);
  const [lessonHint, setLessonHint] = useState(false);
  const [lessonFeedback, setLessonFeedback] = useState<string | null>(null);
  const [lessonCorrect, setLessonCorrect] = useState(0);
  const [lessonAttempts, setLessonAttempts] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importPgnText, setImportPgnText] = useState('');

  // Live Coach Classroom Sync state
  const [classroomRoom, setClassroomRoom] = useState('');
  const [classroomInput, setClassroomInput] = useState('');
  const [classroomRole, setClassroomRole] = useState<'host' | 'student'>('host');
  const [classroomConnected, setClassroomConnected] = useState(false);
  const [classroomLocked, setClassroomLocked] = useState(true);
  const [classroomCount, setClassroomCount] = useState(1);
  const classroomWsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (activeStudy && !activeStudy.chapters.some((c) => c.id === activeChapterId)) {
      setActiveChapterId(activeStudy.chapters[0]?.id || '');
      setPly(0);
    }
  }, [activeStudy, activeChapterId]);

  const currentFen = activeChapter?.fens[ply] || activeChapter?.initialFen || toFen(createInitialState('standard'));
  const currentState = useMemo(
    () => parseFen(currentFen, activeChapter?.variant || 'standard'),
    [currentFen, activeChapter?.variant]
  );

  const updateActiveChapter = (updater: (ch: StudyChapter) => StudyChapter) => {
    if (!activeStudy || !activeChapter) return;
    setStudies((prev) =>
      prev.map((s) =>
        s.id === activeStudy.id
          ? {
              ...s,
              updatedAt: Date.now(),
              chapters: s.chapters.map((c) => (c.id === activeChapter.id ? updater(c) : c)),
            }
          : s
      )
    );
  };

  // Classroom WebSocket lifecycle & sync broadcast
  useEffect(() => {
    return () => {
      if (classroomWsRef.current) {
        try {
          classroomWsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const connectClassroom = (code: string, role: 'host' | 'student') => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    if (classroomWsRef.current) {
      try {
        classroomWsRef.current.close();
      } catch {
        // ignore
      }
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/classroom?room=${encodeURIComponent(clean)}&role=${role}`);
    classroomWsRef.current = ws;
    setClassroomRoom(clean);
    setClassroomRole(role);

    ws.onopen = () => {
      setClassroomConnected(true);
      if (role === 'host' && activeChapter) {
        ws.send(
          JSON.stringify({
            type: 'classroom_sync',
            room: clean,
            ply,
            locked: classroomLocked,
            chapterTitle: activeChapter.title,
            initialFen: activeChapter.initialFen,
            variant: activeChapter.variant,
            moves: activeChapter.moves,
            fens: activeChapter.fens,
            annotations: activeChapter.annotations,
            comments: activeChapter.comments,
            nags: activeChapter.nags,
          })
        );
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'classroom_peers') {
          setClassroomCount(msg.count || 1);
        } else if (msg.type === 'classroom_sync' && role === 'student') {
          if (typeof msg.locked === 'boolean') setClassroomLocked(msg.locked);
          if (typeof msg.ply === 'number') setPly(msg.ply);
          if (Array.isArray(msg.moves) && Array.isArray(msg.fens)) {
            updateActiveChapter((ch) => ({
              ...ch,
              title: msg.chapterTitle || ch.title,
              initialFen: msg.initialFen || ch.initialFen,
              moves: msg.moves,
              fens: msg.fens,
              annotations: msg.annotations || ch.annotations,
              comments: msg.comments || ch.comments,
              nags: msg.nags || ch.nags,
            }));
          }
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      setClassroomConnected(false);
    };
  };

  useEffect(() => {
    if (!classroomConnected || classroomRole !== 'host' || !classroomWsRef.current || !activeChapter) return;
    if (classroomWsRef.current.readyState !== WebSocket.OPEN) return;
    classroomWsRef.current.send(
      JSON.stringify({
        type: 'classroom_sync',
        room: classroomRoom,
        ply,
        locked: classroomLocked,
        chapterTitle: activeChapter.title,
        initialFen: activeChapter.initialFen,
        variant: activeChapter.variant,
        moves: activeChapter.moves,
        fens: activeChapter.fens,
        annotations: activeChapter.annotations,
        comments: activeChapter.comments,
        nags: activeChapter.nags,
      })
    );
  }, [classroomConnected, classroomRole, classroomRoom, ply, classroomLocked, activeChapter]);

  const handleStudyMove = (mv: Move) => {
    if (!activeChapter) return;
    if (classroomConnected && classroomRole === 'student' && classroomLocked) return;
    const res = makeMove(currentState, mv);
    if (lessonMode && ply < activeChapter.moves.length) {
      const expected = activeChapter.moves[ply];
      setLessonAttempts((a) => a + 1);
      if (res.uci === expected.uci || res.san === expected.san) {
        soundFX.move();
        setLessonCorrect((c) => c + 1);
        setLessonHint(false);
        const nextPly = ply + 1;
        setPly(nextPly);
        setLessonFeedback(
          nextPly >= activeChapter.moves.length
            ? 'Chapter complete! Every move mastered.'
            : `Correct: ${expected.san}! Keep going.`
        );
      } else {
        soundFX.error();
        setLessonFeedback(`Try again — "${res.san}" deviates from the study line.`);
      }
      return;
    }

    const committed: Move = { ...mv, san: res.san, uci: res.uci };
    const nextMoves = [...activeChapter.moves.slice(0, ply), committed];
    const nextFens = [...activeChapter.fens.slice(0, ply + 1), toFen(res.next)];
    updateActiveChapter((ch) => ({
      ...ch,
      moves: nextMoves,
      fens: nextFens,
    }));
    setPly(nextMoves.length);
  };

  const createStudy = () => {
    const title = newStudyTitle.trim() || `Study #${studies.length + 1}`;
    const initFen = toFen(createInitialState('standard'));
    const st: Study = {
      id: `study-${Date.now()}`,
      title,
      author: prefs.username,
      description: 'Personal annotated analysis study.',
      updatedAt: Date.now(),
      chapters: [
        {
          id: `ch-${Date.now()}`,
          title: 'Chapter 1',
          initialFen: initFen,
          variant: 'standard',
          moves: [],
          fens: [initFen],
          comments: {},
          nags: {},
          annotations: {},
        },
      ],
    };
    setStudies((prev) => [st, ...prev]);
    setActiveStudyId(st.id);
    setActiveChapterId(st.chapters[0].id);
    setPly(0);
    setNewStudyTitle('');
  };

  const addChapter = () => {
    if (!activeStudy) return;
    const initFen = toFen(createInitialState('standard'));
    const ch: StudyChapter = {
      id: `ch-${Date.now()}`,
      title: `Chapter ${activeStudy.chapters.length + 1}`,
      initialFen: initFen,
      variant: 'standard',
      moves: [],
      fens: [initFen],
      comments: {},
      nags: {},
      annotations: {},
    };
    setStudies((prev) =>
      prev.map((s) =>
        s.id === activeStudy.id ? { ...s, chapters: [...s.chapters, ch], updatedAt: Date.now() } : s
      )
    );
    setActiveChapterId(ch.id);
    setPly(0);
  };

  const handleImportChapterPgn = () => {
    if (!activeStudy || !importPgnText.trim()) return;
    const parsed = parsePgn(importPgnText);
    const initFen = parsed.initialFen || toFen(createInitialState(parsed.variant));
    const title =
      parsed.headers['Event'] ||
      (parsed.headers['White'] ? `${parsed.headers['White']} vs ${parsed.headers['Black'] || '?'}` : `Imported Chapter ${activeStudy.chapters.length + 1}`);
    const ch: StudyChapter = {
      id: `ch-${Date.now()}`,
      title,
      initialFen: initFen,
      variant: parsed.variant,
      moves: parsed.moves,
      fens: parsed.fens,
      comments: {},
      nags: {},
      annotations: {},
    };
    setStudies((prev) =>
      prev.map((s) =>
        s.id === activeStudy.id ? { ...s, chapters: [...s.chapters, ch], updatedAt: Date.now() } : s
      )
    );
    setActiveChapterId(ch.id);
    setPly(0);
    setImportPgnText('');
    setImportOpen(false);
  };

  const handleShareStudy = () => {
    if (!activeStudy) return;
    const payload = JSON.stringify(activeStudy, null, 2);
    navigator.clipboard.writeText(payload).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  // ==================== CHESS INSIGHTS CALCULATIONS ====================
  const insights = useMemo(() => {
    const total = games.length;
    let wins = 0;
    let losses = 0;
    let draws = 0;
    let whiteGames = 0;
    let whiteWins = 0;
    let blackGames = 0;
    let blackWins = 0;
    const openingMap = new Map<string, { name: string; count: number; wins: number }>();
    const variantMap = new Map<string, number>();

    for (const g of games) {
      const uCol = g.userColor || 'w';
      const isWin = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      const isDraw = g.result === '1/2-1/2';
      if (isWin) wins++;
      else if (isDraw) draws++;
      else losses++;

      if (uCol === 'w') {
        whiteGames++;
        if (isWin) whiteWins++;
      } else {
        blackGames++;
        if (isWin) blackWins++;
      }

      const opKey = g.openingName || 'Standard Opening';
      const opEntry = openingMap.get(opKey) || { name: opKey, count: 0, wins: 0 };
      opEntry.count++;
      if (isWin) opEntry.wins++;
      openingMap.set(opKey, opEntry);

      variantMap.set(g.variant, (variantMap.get(g.variant) || 0) + 1);
    }

    const topOpenings = Array.from(openingMap.values()).sort((a, b) => b.count - a.count).slice(0, 6);

    // 5-Axis Playstyle DNA Radar calculation
    const shortWins = games.filter((g) => {
      const uCol = g.userColor || 'w';
      const isWin = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      return isWin && g.moves.length <= 56;
    }).length;
    const longWins = games.filter((g) => {
      const uCol = g.userColor || 'w';
      const isWin = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      return isWin && g.moves.length >= 64;
    }).length;
    const decisiveRate = total > 0 ? Math.round(((wins + losses) / total) * 100) : 72;
    const accuracyGames = games.filter((g) => g.accuracy != null);
    const avgAccuracy =
      accuracyGames.length > 0
        ? Math.round(
            accuracyGames.reduce((s, g) => {
              const val =
                typeof g.accuracy === 'number'
                  ? g.accuracy
                  : g.accuracy
                  ? Math.round((g.accuracy.w + g.accuracy.b) / 2)
                  : 75;
              return s + val;
            }, 0) / accuracyGames.length
          )
        : 76;

    const dnaScores = {
      tactics: Math.min(98, Math.max(42, Math.round(avgAccuracy * 0.75 + (total > 0 ? (shortWins / total) * 45 : 18)))),
      openings: Math.min(98, Math.max(40, Math.round(52 + Math.min(28, openingMap.size * 4) + (total > 0 ? (wins / total) * 18 : 10)))),
      endgames: Math.min(98, Math.max(38, Math.round(48 + (total > 0 ? (longWins / total) * 75 : 20) + (draws > 0 ? 10 : 0)))),
      aggression: Math.min(98, Math.max(35, Math.round(decisiveRate * 0.7 + (total > 0 ? (shortWins / total) * 50 : 14)))),
      clutch: Math.min(98, Math.max(40, Math.round(50 + (total > 0 ? (wins / total) * 42 : 22)))),
    };
    const archetype =
      dnaScores.aggression >= dnaScores.endgames + 8
        ? 'Tactical Attacker'
        : dnaScores.endgames >= dnaScores.openings + 6
        ? 'Endgame Technician'
        : dnaScores.openings >= 78
        ? 'Opening Theorist'
        : 'Universal Strategist';

    return {
      total,
      wins,
      losses,
      draws,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      whiteWinRate: whiteGames > 0 ? Math.round((whiteWins / whiteGames) * 100) : 0,
      blackWinRate: blackGames > 0 ? Math.round((blackWins / blackGames) * 100) : 0,
      topOpenings,
      variants: Array.from(variantMap.entries()),
      dnaScores,
      archetype,
    };
  }, [games]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('studies')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              subTab === 'studies'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            Studies (Persistent & Shareable)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('insights')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              subTab === 'insights'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Chess Insights
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !lessonMode;
              setLessonMode(next);
              setLessonHint(false);
              setLessonFeedback(null);
              if (next) {
                setPly(0);
                setLessonCorrect(0);
                setLessonAttempts(0);
              }
            }}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              lessonMode
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            {lessonMode ? 'Interactive Lesson: ON' : 'Practice as Lesson'}
          </button>
          <span className="text-xs text-stone-500 dark:text-zinc-400">
            Right-click or drag arrows to annotate
          </span>
        </div>
      </div>

      {/* ==================== STUDIES WORKSPACE ==================== */}
      {subTab === 'studies' && activeStudy && activeChapter && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left sidebar: Studies & Chapters */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                Your Studies
              </h2>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newStudyTitle}
                  onChange={(e) => setNewStudyTitle(e.target.value)}
                  placeholder="New study title..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                />
                <button
                  type="button"
                  onClick={createStudy}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium shrink-0"
                  title="Create Study"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto thin-scroll">
                {studies.map((s) => (
                  <div
                    key={s.id}
                    className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      s.id === activeStudy.id
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-zinc-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudyId(s.id);
                        setActiveChapterId(s.chapters[0]?.id || '');
                        setPly(0);
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        {s.title}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                        {s.chapters.length} chapters
                      </div>
                    </button>
                    {studies.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setStudies((prev) => prev.filter((x) => x.id !== s.id))}
                        className="text-stone-400 hover:text-red-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Chapters
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportOpen((v) => !v)}
                    className="text-xs text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 font-medium flex items-center gap-0.5"
                    title="Import PGN into new chapter"
                  >
                    <Upload className="w-3 h-3" />
                    PGN
                  </button>
                  <button
                    type="button"
                    onClick={addChapter}
                    className="text-xs text-emerald-600 font-medium flex items-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
              {importOpen && (
                <div className="space-y-1.5 p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                  <textarea
                    rows={3}
                    value={importPgnText}
                    onChange={(e) => setImportPgnText(e.target.value)}
                    placeholder="Paste PGN to add as a chapter..."
                    className="w-full p-1.5 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-[11px]"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setImportOpen(false)}
                      className="px-2 py-1 text-[11px] text-stone-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleImportChapterPgn}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                    >
                      Import
                    </button>
                  </div>
                </div>
              )}
              <div className="space-y-1">
                {activeStudy.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChapterId(ch.id);
                      setPly(0);
                      setLessonHint(false);
                      setLessonFeedback(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${
                      ch.id === activeChapter.id
                        ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium'
                        : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    {ch.title}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Center Board */}
          <div className="lg:col-span-5 flex flex-col items-center gap-3">
            <ChessBoard
              state={currentState}
              onMove={handleStudyMove}
              interactive
              allowAnnotations
              annotations={activeChapter.annotations[ply]}
              onUpdateAnnotations={(nextAnn: BoardAnnotation) =>
                updateActiveChapter((ch) => ({
                  ...ch,
                  annotations: { ...ch.annotations, [ply]: nextAnn },
                }))
              }
              suggestedArrows={
                lessonMode && lessonHint && activeChapter.moves[ply]?.uci
                  ? [
                      {
                        from: activeChapter.moves[ply].uci!.slice(0, 2),
                        to: activeChapter.moves[ply].uci!.slice(2, 4),
                        color: '#f59e0b',
                      },
                    ]
                  : []
              }
              boardTheme={prefs.boardTheme}
              boardBorder={prefs.boardBorder}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              showLastMove={prefs.showLastMove !== false}
              pieceScale={prefs.pieceScale || 'normal'}
              keyboardCursorEnabled={prefs.keyboardCursor}
              boardFx={prefs.boardFx !== false}
              lastMove={
                ply > 0 && activeChapter.moves[ply - 1]
                  ? { from: activeChapter.moves[ply - 1].from, to: activeChapter.moves[ply - 1].to }
                  : null
              }
            />

            <div className="w-full max-w-[540px] flex items-center justify-between bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-lg px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPly((p) => Math.max(0, p - 1))}
                  disabled={ply === 0}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs px-2">
                  Ply {ply} / {activeChapter.moves.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPly((p) => Math.min(activeChapter.moves.length, p + 1))}
                  disabled={ply >= activeChapter.moves.length}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleShareStudy}
                  className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                  {copiedShare ? 'Copied Study JSON' : 'Share Study'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pgn = exportPgn({
                      event: activeStudy.title,
                      initialFen: activeChapter.initialFen,
                      moves: activeChapter.moves,
                    });
                    const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeChapter.title.replace(/\s+/g, '_')}.pgn`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  PGN
                </button>
              </div>
            </div>

            {/* Live Coach Classroom Sync */}
            <div className="w-full max-w-[540px] bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-zinc-100">
                  <Radio className={`w-3.5 h-3.5 ${classroomConnected ? 'text-emerald-500 animate-pulse' : 'text-stone-400'}`} />
                  Live Coach Classroom
                  {classroomConnected && (
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      Room {classroomRoom} · <Users className="w-3 h-3 inline" /> {classroomCount}
                    </span>
                  )}
                </div>
                {classroomConnected ? (
                  <div className="flex items-center gap-1.5">
                    {classroomRole === 'host' && (
                      <button
                        type="button"
                        onClick={() => setClassroomLocked((l) => !l)}
                        className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-medium flex items-center gap-1"
                      >
                        {classroomLocked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3 text-emerald-500" />}
                        {classroomLocked ? 'Students Locked' : 'Students Unlocked'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        classroomWsRef.current?.close();
                        setClassroomConnected(false);
                        setClassroomRoom('');
                      }}
                      className="px-2 py-1 rounded border border-red-300 dark:border-red-900 text-[11px] text-red-600 dark:text-red-400"
                    >
                      Leave
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const code = Math.random().toString(36).slice(2, 8).toUpperCase();
                        connectClassroom(code, 'host');
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                    >
                      Host Room
                    </button>
                    <input
                      type="text"
                      value={classroomInput}
                      onChange={(e) => setClassroomInput(e.target.value.toUpperCase())}
                      placeholder="Room code"
                      maxLength={8}
                      className="w-24 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px] font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => connectClassroom(classroomInput, 'student')}
                      disabled={!classroomInput.trim()}
                      className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-medium disabled:opacity-40"
                    >
                      Join
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Annotations & Move Notation */}
          <div className="lg:col-span-4 space-y-4">
            {lessonMode && (
              <div className="bg-white dark:bg-zinc-900 border border-emerald-500/50 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Interactive Lesson · Guess the Line
                  </span>
                  <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                    {lessonCorrect}/{lessonAttempts} accurate
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-zinc-400">
                  {ply < activeChapter.moves.length
                    ? `Find ${currentState.turn === 'w' ? 'White' : 'Black'}'s move at ply ${ply + 1}.`
                    : 'All moves in this chapter completed!'}
                </p>
                {lessonFeedback && (
                  <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                    {lessonFeedback}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLessonHint((h) => !h)}
                    disabled={ply >= activeChapter.moves.length}
                    className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1 disabled:opacity-40"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                    Hint
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPly(0);
                      setLessonHint(false);
                      setLessonFeedback(null);
                      setLessonCorrect(0);
                      setLessonAttempts(0);
                    }}
                    className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restart
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                Moves & Glyphs
              </h3>
              <div className="max-h-56 overflow-y-auto thin-scroll flex flex-wrap gap-1.5 font-mono text-xs bg-stone-50 dark:bg-zinc-950 p-2.5 rounded-lg border border-stone-100 dark:border-zinc-800">
                {activeChapter.moves.length === 0 ? (
                  <span className="text-stone-400 font-sans">Play moves on the board to build this chapter.</span>
                ) : (
                  activeChapter.moves
                    .slice(0, lessonMode ? ply : activeChapter.moves.length)
                    .map((m, idx) => {
                      const mPly = idx + 1;
                      const nag = activeChapter.nags[mPly] || '';
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPly(mPly)}
                          className={`px-1.5 py-0.5 rounded ${
                            ply === mPly
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'hover:bg-stone-200 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                          }`}
                        >
                          {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ''}
                          {m.san}
                          {nag}
                        </button>
                      );
                    })
                )}
                {lessonMode && ply < activeChapter.moves.length && (
                  <span className="text-stone-400 dark:text-zinc-500 font-sans italic">
                    ({activeChapter.moves.length - ply} moves hidden in lesson mode)
                  </span>
                )}
              </div>

              {/* NAG Symbol Selector */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-stone-500 dark:text-zinc-400">Move Symbol (Ply {ply})</span>
                <div className="flex gap-1">
                  {['!!', '!', '!?', '?!', '?', '??'].map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      disabled={ply === 0}
                      onClick={() =>
                        updateActiveChapter((ch) => ({
                          ...ch,
                          nags: {
                            ...ch.nags,
                            [ply]: ch.nags[ply] === sym ? '' : sym,
                          },
                        }))
                      }
                      className={`px-2 py-0.5 rounded text-xs font-mono border disabled:opacity-40 ${
                        activeChapter.nags[ply] === sym
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comment Box */}
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Comment at Ply {ply}
                </label>
                <textarea
                  rows={4}
                  value={activeChapter.comments[ply] || ''}
                  onChange={(e) =>
                    updateActiveChapter((ch) => ({
                      ...ch,
                      comments: { ...ch.comments, [ply]: e.target.value },
                    }))
                  }
                  placeholder="Write your strategic notes, variations, or tactical explanations..."
                  className="w-full p-2.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CHESS INSIGHTS ANALYTICS ==================== */}
      {subTab === 'insights' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Games Recorded</div>
              <div className="text-2xl font-mono font-bold text-stone-900 dark:text-zinc-100 mt-1">
                {insights.total}
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Overall Win Rate</div>
              <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {insights.winRate}%
              </div>
              <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 font-mono">
                {insights.wins}W · {insights.draws}D · {insights.losses}L
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-stone-500 dark:text-zinc-400">As White</div>
              <div className="text-2xl font-mono font-bold text-stone-900 dark:text-zinc-100 mt-1">
                {insights.whiteWinRate}%
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-stone-500 dark:text-zinc-400">As Black</div>
              <div className="text-2xl font-mono font-bold text-stone-900 dark:text-zinc-100 mt-1">
                {insights.blackWinRate}%
              </div>
            </div>
          </div>

          {/* Playstyle DNA 5-Axis SVG Radar Chart */}
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                  Playstyle DNA Profile
                </h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  5-axis performance radar derived from your game history &amp; accuracy
                </p>
              </div>
              <span className="px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                Archetype: {insights.archetype}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="flex justify-center">
                <svg viewBox="0 0 260 240" className="w-full max-w-[260px]">
                  {[25, 50, 75, 100].map((rPct) => {
                    const r = (rPct / 100) * 84;
                    const pts = [0, 1, 2, 3, 4]
                      .map((i) => {
                        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                        return `${130 + r * Math.cos(a)},${122 + r * Math.sin(a)}`;
                      })
                      .join(' ');
                    return (
                      <polygon
                        key={rPct}
                        points={pts}
                        fill="none"
                        stroke="currentColor"
                        className="text-stone-200 dark:text-zinc-800"
                        strokeWidth="1"
                      />
                    );
                  })}
                  {[0, 1, 2, 3, 4].map((i) => {
                    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                    return (
                      <line
                        key={i}
                        x1="130"
                        y1="122"
                        x2={130 + 84 * Math.cos(a)}
                        y2={122 + 84 * Math.sin(a)}
                        stroke="currentColor"
                        className="text-stone-200 dark:text-zinc-800"
                        strokeWidth="1"
                      />
                    );
                  })}
                  <polygon
                    points={[
                      insights.dnaScores.tactics,
                      insights.dnaScores.openings,
                      insights.dnaScores.endgames,
                      insights.dnaScores.aggression,
                      insights.dnaScores.clutch,
                    ]
                      .map((val, i) => {
                        const r = (val / 100) * 84;
                        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                        return `${130 + r * Math.cos(a)},${122 + r * Math.sin(a)}`;
                      })
                      .join(' ')}
                    fill="rgba(16, 185, 129, 0.25)"
                    stroke="#10b981"
                    strokeWidth="2.5"
                  />
                  {[
                    { label: 'Tactics', val: insights.dnaScores.tactics },
                    { label: 'Openings', val: insights.dnaScores.openings },
                    { label: 'Endgames', val: insights.dnaScores.endgames },
                    { label: 'Aggression', val: insights.dnaScores.aggression },
                    { label: 'Clutch', val: insights.dnaScores.clutch },
                  ].map((axis, i) => {
                    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                    const lx = 130 + 104 * Math.cos(a);
                    const ly = 122 + 102 * Math.sin(a);
                    return (
                      <text
                        key={axis.label}
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-stone-700 dark:fill-zinc-300 text-[10px] font-semibold"
                      >
                        {axis.label} ({axis.val})
                      </text>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'Tactics & Calculation', val: insights.dnaScores.tactics, note: 'Accuracy & sharp tactical conversions' },
                  { label: 'Opening Repertoire', val: insights.dnaScores.openings, note: 'Breadth & win rate out of the opening' },
                  { label: 'Endgame Technique', val: insights.dnaScores.endgames, note: 'Conversion in 32+ move games' },
                  { label: 'Aggression & Initiative', val: insights.dnaScores.aggression, note: 'Decisive rate & quick attacks' },
                  { label: 'Clutch Factor', val: insights.dnaScores.clutch, note: 'Overall conversion under pressure' },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-stone-800 dark:text-zinc-200">{row.label}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{row.val}/100</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${row.val}%` }} />
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-zinc-400">{row.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Openings Repertoire Breakdown */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Top Openings Played
              </h3>
              {insights.topOpenings.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-zinc-400 py-4">
                  Play or import games to populate your opening repertoire insights.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {insights.topOpenings.map((op) => {
                    const wr = Math.round((op.wins / op.count) * 100);
                    return (
                      <div key={op.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-stone-800 dark:text-zinc-200 truncate">
                            {op.name}
                          </span>
                          <span className="font-mono text-stone-500 dark:text-zinc-400">
                            {op.count} games · {wr}% win
                          </span>
                        </div>
                        <div className="h-2 bg-stone-100 dark:bg-zinc-800 rounded overflow-hidden">
                          <div className="h-full bg-emerald-600" style={{ width: `${wr}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Game Archive & Quick Analysis */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Recent Game Archive
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto thin-scroll">
                {games.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-zinc-400 py-4">
                    No games recorded yet.
                  </p>
                ) : (
                  games.map((g) => (
                    <div
                      key={g.id}
                      className="p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                          {g.white} vs {g.black}
                        </div>
                        <div className="text-stone-500 dark:text-zinc-400 font-mono">
                          {g.result} · {g.variant} · {g.timeControl} · {g.date}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenGameInAnalysis(g)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium flex items-center gap-1 shrink-0"
                      >
                        <Microscope className="w-3.5 h-3.5" />
                        Analyze
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
