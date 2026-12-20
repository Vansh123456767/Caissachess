import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BoardAnnotation,
  ChessVariant,
  GameRecord,
  Move,
  Study,
  StudyChapter,
  StudyCollaborator,
  StudyVisibility,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import {
  createInitialState,
  makeMove,
  parseFen,
  sanToMove,
  toFen,
} from '../engine/chessEngine';
import {
  INFORMANT_NAGS,
  buildRootTreeFromMoves,
  extractMainlineFromTree,
  parseLichessPgnWithMetadata,
  serializeAnnotatedPgn,
} from '../utils/lichessPgn';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { GAME_TAG_META, loadGameNotesMap } from '../utils/gameNotes';
import { TimePaceReportCard } from './TimePaceReportCard';
import { RepertoireStatsCard } from './RepertoireStatsCard';
import { PersonalRecordsCard } from './PersonalRecordsCard';
import { TrainingScheduleCard } from './TrainingScheduleCard';
import { ColorAndLengthCard } from './ColorAndLengthCard';
import { ChessLawsCard } from './ChessLawsCard';
import { WisdomCard } from './WisdomCard';
import { GlossaryCard } from './GlossaryCard';
import { ChampionsTimelineCard } from './ChampionsTimelineCard';
import { FamousGamesCard } from './FamousGamesCard';
import { EloCalculatorCard } from './EloCalculatorCard';
import { TournamentTableCard } from './TournamentTableCard';
import { OpeningTrapsGuideCard } from './OpeningTrapsGuideCard';
import { EndgameRulesCard } from './EndgameRulesCard';
import { KeySquaresGuideCard } from './KeySquaresGuideCard';
import { TimeControlGuideCard } from './TimeControlGuideCard';
import {
  SPACED_REVISION_STUDY_ID,
  build121SpacedRevisionStudy,
  interleaveStudyWithRevisions,
} from '../catalog/spacedRevisionStudy';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Film,
  Globe,
  GraduationCap,
  Layers,
  Lightbulb,
  Lock,
  Microscope,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Shuffle,
  Trash2,
  TrendingUp,
  Unlock,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface StudiesViewProps {
  prefs: UserPreferences;
  games: GameRecord[];
  userRatings?: UserRatings;
  onOpenGameInAnalysis: (game: GameRecord) => void;
  onPlayFromPosition?: (fen: string, variant: ChessVariant) => void;
}

function buildSeedStudies(): Study[] {
  const operaPgn = `[Event "Opera Box Game"]\n[White "Paul Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
  const parsed = parseLichessPgnWithMetadata(operaPgn);
  const startFen = toFen(createInitialState('standard'));
  const mainline = extractMainlineFromTree(parsed.root);
  let st = createInitialState('standard', startFen);
  const moves: Move[] = [];
  const fens: string[] = [startFen];
  for (const node of mainline) {
    const mv = sanToMove(st, node.san);
    if (!mv) break;
    const res = makeMove(st, mv);
    moves.push({ ...mv, san: res.san, uci: res.uci });
    st = res.next;
    fens.push(toFen(st));
  }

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
          moves,
          fens,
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
    build121SpacedRevisionStudy(),
  ];
}

export const StudiesView: React.FC<StudiesViewProps> = ({
  prefs,
  games,
  userRatings,
  onOpenGameInAnalysis,
  onPlayFromPosition,
}) => {
  const [subTab, setSubTab] = useState<'studies' | 'insights'>('studies');
  const [eloCat, setEloCat] = useState<'all' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'chess960'>('all');

  const [studies, setStudies] = useState<Study[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_studies_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasSpaced = parsed.some((s: Study) => s?.id === SPACED_REVISION_STUDY_ID);
          return hasSpaced ? parsed : [...parsed, build121SpacedRevisionStudy()];
        }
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
  const [chapterSearch, setChapterSearch] = useState('');
  const [chapterFilter, setChapterFilter] = useState<'all' | 'lesson' | 'revision' | 'grand-revision'>('all');
  const [grandQueueIds, setGrandQueueIds] = useState<string[]>([]);
  const [grandIndex, setGrandIndex] = useState(0);
  const [grandDeckMode, setGrandDeckMode] = useState<'ordered' | 'shuffled' | 'unmastered'>('ordered');
  const [copiedShare, setCopiedShare] = useState(false);
  const [lessonMode, setLessonMode] = useState(false);
  const [lessonHint, setLessonHint] = useState(false);
  const [lessonFeedback, setLessonFeedback] = useState<string | null>(null);
  const [lessonCorrect, setLessonCorrect] = useState(0);
  const [lessonAttempts, setLessonAttempts] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importPgnText, setImportPgnText] = useState('');
  const [collabInput, setCollabInput] = useState('');
  const [collabRole, setCollabRole] = useState<'contributor' | 'viewer'>('contributor');
  const [quizAuthorOpen, setQuizAuthorOpen] = useState(false);
  const [wrongUciInput, setWrongUciInput] = useState('');
  const [wrongMsgInput, setWrongMsgInput] = useState('');
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [clipRendering, setClipRendering] = useState(false);
  const [clipStatus, setClipStatus] = useState<string | null>(null);

  // Live Study Co-Browsing (/ws/study)
  const [studySyncMode, setStudySyncMode] = useState<'off' | 'follow' | 'broadcast'>('off');
  const [studyPeers, setStudyPeers] = useState(1);
  const [studyHostNotice, setStudyHostNotice] = useState<string | null>(null);
  const studyWsRef = useRef<WebSocket | null>(null);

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

  const lessonChaptersList = useMemo(
    () =>
      (activeStudy?.chapters || []).filter(
        (c) => c.chapterKind !== 'revision' && c.chapterKind !== 'grand-revision'
      ),
    [activeStudy]
  );
  const revisionChaptersList = useMemo(
    () => (activeStudy?.chapters || []).filter((c) => c.chapterKind === 'revision'),
    [activeStudy]
  );
  const revisedMasteredCount = useMemo(
    () => revisionChaptersList.filter((c) => c.revisionMastered).length,
    [revisionChaptersList]
  );

  useEffect(() => {
    if (activeChapter?.chapterKind === 'grand-revision') {
      const ids = lessonChaptersList.map((c) => c.id);
      setGrandQueueIds(ids);
      setGrandIndex(0);
      setGrandDeckMode('ordered');
      setLessonMode(true);
      setPly(0);
      setLessonHint(false);
      setLessonFeedback(null);
    }
  }, [activeChapter?.id, activeChapter?.chapterKind, lessonChaptersList]);

  const activeGrandChapter = useMemo(() => {
    if (activeChapter?.chapterKind !== 'grand-revision') return null;
    const id = grandQueueIds[grandIndex];
    return (
      activeStudy?.chapters.find((c) => c.id === id) ||
      lessonChaptersList[0] ||
      activeChapter
    );
  }, [activeChapter, activeStudy, grandQueueIds, grandIndex, lessonChaptersList]);

  const boardChapter = activeGrandChapter || activeChapter;

  const currentFen =
    boardChapter?.fens[ply] || boardChapter?.initialFen || toFen(createInitialState('standard'));
  const currentState = useMemo(
    () => parseFen(currentFen, boardChapter?.variant || 'standard'),
    [currentFen, boardChapter?.variant]
  );

  const selectChapter = (ch: StudyChapter) => {
    setActiveChapterId(ch.id);
    setPly(0);
    setLessonHint(false);
    setLessonFeedback(null);
    setLessonCorrect(0);
    setLessonAttempts(0);
    if (ch.chapterKind === 'revision' || ch.chapterKind === 'grand-revision') {
      setLessonMode(true);
    } else {
      setLessonMode(false);
    }
  };

  const markChapterRevised = (chapterId: string, pairedSourceId?: string) => {
    if (!activeStudy) return;
    setStudies((prev) =>
      prev.map((s) =>
        s.id === activeStudy.id
          ? {
              ...s,
              updatedAt: Date.now(),
              chapters: s.chapters.map((c) =>
                c.id === chapterId ||
                (pairedSourceId && c.id === pairedSourceId) ||
                c.revisesChapterId === chapterId
                  ? { ...c, revisionMastered: true }
                  : c
              ),
            }
          : s
      )
    );
  };

  const launchGrandDeck = (mode: 'ordered' | 'shuffled' | 'unmastered', startChapterId?: string) => {
    if (!activeStudy) return;
    let pool = lessonChaptersList;
    if (mode === 'unmastered') {
      const pending = lessonChaptersList.filter((c) => !c.revisionMastered);
      pool = pending.length > 0 ? pending : lessonChaptersList;
    }
    let ids = pool.map((c) => c.id);
    if (mode === 'shuffled') {
      ids = [...ids].sort(() => Math.random() - 0.5);
    }
    setGrandDeckMode(mode);
    setGrandQueueIds(ids);
    const startIdx = startChapterId ? Math.max(0, ids.indexOf(startChapterId)) : 0;
    setGrandIndex(startIdx);
    setLessonMode(true);
    setPly(0);
    setLessonHint(false);
    setLessonFeedback(null);
  };

  const restartFullSpacedRevisionPass = () => {
    if (!activeStudy) return;
    const firstCh = activeStudy.chapters[0];
    setStudies((prev) =>
      prev.map((s) =>
        s.id === activeStudy.id
          ? {
              ...s,
              revisionCycleCount: (s.revisionCycleCount || 1) + 1,
              updatedAt: Date.now(),
              chapters: s.chapters.map((c) => ({ ...c, revisionMastered: false })),
            }
          : s
      )
    );
    if (firstCh) {
      selectChapter(firstCh);
    }
  };

  const openOrRestore121Course = () => {
    const existing = studies.find((s) => s.id === SPACED_REVISION_STUDY_ID);
    if (existing) {
      setActiveStudyId(existing.id);
      if (existing.chapters[0]) selectChapter(existing.chapters[0]);
      return;
    }
    const fresh = build121SpacedRevisionStudy(prefs.username);
    setStudies((prev) => [fresh, ...prev]);
    setActiveStudyId(fresh.id);
    if (fresh.chapters[0]) selectChapter(fresh.chapters[0]);
  };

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

  // Live Study Co-Browsing (/ws/study) lifecycle
  useEffect(() => {
    if (!activeStudy?.id || studySyncMode === 'off') {
      if (studyWsRef.current) {
        try {
          studyWsRef.current.close();
        } catch {
          // ignore
        }
        studyWsRef.current = null;
      }
      setStudyPeers(1);
      setStudyHostNotice(null);
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/study`);
    studyWsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'study:join', studyId: activeStudy.id }));
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'study:peers' && msg.studyId === activeStudy.id) {
          setStudyPeers(msg.count || 1);
        } else if (msg.type === 'study:sync_cursor' && studySyncMode === 'follow') {
          if (msg.chapterId && activeStudy.chapters.some((c) => c.id === msg.chapterId)) {
            setActiveChapterId(msg.chapterId);
          }
          if (typeof msg.ply === 'number') {
            setPly(msg.ply);
          }
          if (msg.hostName) {
            setStudyHostNotice(`Synced to ${msg.hostName} (Ply ${msg.ply ?? 0})`);
          }
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      studyWsRef.current = null;
    };

    return () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
      studyWsRef.current = null;
    };
  }, [activeStudy?.id, studySyncMode]);

  useEffect(() => {
    if (studySyncMode !== 'broadcast' || !activeStudy || !activeChapter) return;
    const ws = studyWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const ann = activeChapter.annotations[ply];
    ws.send(
      JSON.stringify({
        type: 'study:sync_cursor',
        studyId: activeStudy.id,
        chapterId: activeChapter.id,
        ply,
        hostName: prefs.username,
        arrows: ann?.arrows || [],
        squares: ann?.squares || [],
      })
    );
  }, [studySyncMode, activeStudy?.id, activeChapter?.id, activeChapter?.annotations, ply, prefs.username]);

  const handleStudyMove = (mv: Move) => {
    if (!activeChapter || !boardChapter) return;
    if (classroomConnected && classroomRole === 'student' && classroomLocked) return;
    const res = makeMove(currentState, mv);
    if (lessonMode && ply < boardChapter.moves.length) {
      const expected = boardChapter.moves[ply];
      setLessonAttempts((a) => a + 1);
      if (res.uci === expected.uci || res.san === expected.san) {
        soundFX.move();
        setLessonCorrect((c) => c + 1);
        setLessonHint(false);
        const nextPly = ply + 1;
        setPly(nextPly);
        if (nextPly >= boardChapter.moves.length) {
          if (activeChapter.chapterKind === 'revision') {
            markChapterRevised(activeChapter.id, activeChapter.revisesChapterId);
            setLessonFeedback(
              `Revision complete! Chapter ${activeChapter.revisesChapterNumber || ''} marked mastered.`
            );
          } else if (activeChapter.chapterKind === 'grand-revision') {
            markChapterRevised(boardChapter.id);
            setLessonFeedback(`Revised "${boardChapter.title}"! Advance to the next flash-card.`);
          } else {
            setLessonFeedback('Chapter complete! Continue to the Revision chapter next.');
          }
        } else {
          setLessonFeedback(`Correct: ${expected.san}! Keep going.`);
        }
      } else {
        soundFX.error();
        const customWrong = boardChapter.lessonQuiz?.moveFeedback?.[res.uci];
        setLessonFeedback(
          customWrong
            ? `${res.san}: ${customWrong}`
            : `Try again — "${res.san}" deviates from the study line.`
        );
      }
      return;
    }

    if (activeChapter.chapterKind === 'grand-revision') return;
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
    const meta = parseLichessPgnWithMetadata(importPgnText);
    const initFen = meta.initialFen || toFen(createInitialState(meta.variant));
    const mainline = extractMainlineFromTree(meta.root);
    let st = createInitialState(meta.variant, initFen);
    const moves: Move[] = [];
    const fens: string[] = [toFen(st)];
    for (const node of mainline) {
      const mv = sanToMove(st, node.san);
      if (!mv) break;
      const res = makeMove(st, mv);
      moves.push({ ...mv, san: res.san, uci: res.uci });
      st = res.next;
      fens.push(toFen(st));
    }

    const title =
      meta.headers['Event'] ||
      (meta.headers['White'] ? `${meta.headers['White']} vs ${meta.headers['Black'] || '?'}` : `Imported Chapter ${activeStudy.chapters.length + 1}`);
    const ch: StudyChapter = {
      id: `ch-${Date.now()}`,
      title,
      initialFen: toFen(createInitialState(meta.variant, initFen)),
      variant: meta.variant,
      moves,
      fens,
      comments: meta.comments,
      nags: meta.nags,
      annotations: meta.drawings,
      tree: meta.root,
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

  const updateActiveStudyMeta = (patch: Partial<Study>) => {
    if (!activeStudy) return;
    setStudies((prev) =>
      prev.map((s) => (s.id === activeStudy.id ? { ...s, ...patch, updatedAt: Date.now() } : s))
    );
  };

  const addCollaborator = () => {
    if (!activeStudy) return;
    const username = collabInput.trim();
    if (!username) return;
    const existing = activeStudy.collaborators || [];
    if (existing.some((c) => c.username.toLowerCase() === username.toLowerCase())) {
      setCollabInput('');
      return;
    }
    const nextCollab: StudyCollaborator = {
      username,
      role: collabRole,
      addedAt: new Date().toISOString().slice(0, 10),
    };
    updateActiveStudyMeta({ collaborators: [...existing, nextCollab] });
    setCollabInput('');
  };

  const handleExportWebmClip = async () => {
    if (!activeChapter || activeChapter.fens.length === 0) return;
    setClipRendering(true);
    setClipStatus('Rendering board frames...');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const fenList = activeChapter.fens.slice(0, 80);
      const unicodePiece: Record<string, string> = {
        wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
        bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
      };

      const drawFrame = (fenStr: string, framePly: number) => {
        const st = parseFen(fenStr, activeChapter.variant);
        const sq = 60;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const light = (r + c) % 2 === 0;
            ctx.fillStyle = light ? '#f0d9b5' : '#b58863';
            ctx.fillRect(c * sq, r * sq, sq, sq);
            const p = st.board[r][c];
            if (p) {
              ctx.fillStyle = p.color === 'w' ? '#ffffff' : '#18181b';
              ctx.strokeStyle = p.color === 'w' ? '#27272a' : '#f4f4f5';
              ctx.lineWidth = 1.5;
              ctx.font = '40px serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const glyph = unicodePiece[`${p.color}${p.type}`] || '';
              ctx.fillText(glyph, c * sq + sq / 2, r * sq + sq / 2 + 2);
              ctx.strokeText(glyph, c * sq + sq / 2, r * sq + sq / 2 + 2);
            }
          }
        }
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 480, 480, 32);
        ctx.fillStyle = '#e4e4e7';
        ctx.font = '13px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `${activeChapter.title.slice(0, 32)} · Ply ${framePly}/${activeChapter.moves.length}`,
          10,
          496
        );
      };

      if (typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function') {
        const stream = canvas.captureStream(15);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const rec = new MediaRecorder(stream, { mimeType: mime });
        const chunks: BlobPart[] = [];
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        rec.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${activeChapter.title.replace(/\s+/g, '_')}.webm`;
          a.click();
          URL.revokeObjectURL(url);
          setClipRendering(false);
          setClipStatus('WebM video clip downloaded.');
        };
        rec.start();
        for (let i = 0; i < fenList.length; i++) {
          drawFrame(fenList[i], i);
          await new Promise((res) => setTimeout(res, 180));
        }
        rec.stop();
      } else {
        drawFrame(currentFen, ply);
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeChapter.title.replace(/\s+/g, '_')}_ply${ply}.png`;
        a.click();
        setClipRendering(false);
        setClipStatus('Snapshot PNG downloaded.');
      }
    } catch {
      setClipRendering(false);
      setClipStatus('Clip export failed in this browser.');
    }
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

    let whiteLosses = 0;
    let whiteDraws = 0;
    let blackLosses = 0;
    let blackDraws = 0;
    for (const g of games) {
      const uCol = g.userColor || 'w';
      const isWin = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      const isDraw = g.result === '1/2-1/2';
      if (uCol === 'w') {
        if (!isWin && isDraw) whiteDraws++;
        else if (!isWin) whiteLosses++;
      } else {
        if (!isWin && isDraw) blackDraws++;
        else if (!isWin) blackLosses++;
      }
    }

    const accuracySeries = [...games]
      .reverse()
      .filter((g) => g.accuracy != null)
      .slice(-14)
      .map((g, idx) => {
        const uCol = g.userColor || 'w';
        const acc =
          typeof g.accuracy === 'number'
            ? g.accuracy
            : uCol === 'b'
            ? g.accuracy!.b
            : g.accuracy!.w;
        const acpl =
          g.acpl == null
            ? null
            : typeof g.acpl === 'number'
            ? g.acpl
            : uCol === 'b'
            ? g.acpl.b
            : g.acpl.w;
        return {
          idx: idx + 1,
          label: g.date || `#${idx + 1}`,
          accuracy: Math.max(0, Math.min(100, Math.round(acc))),
          acpl: acpl !== null ? Math.round(acpl) : null,
          opponent: uCol === 'w' ? g.black : g.white,
        };
      });

    return {
      total,
      wins,
      losses,
      draws,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      whiteGames,
      whiteWins,
      whiteDraws,
      whiteLosses,
      blackGames,
      blackWins,
      blackDraws,
      blackLosses,
      whiteWinRate: whiteGames > 0 ? Math.round((whiteWins / whiteGames) * 100) : 0,
      blackWinRate: blackGames > 0 ? Math.round((blackWins / blackGames) * 100) : 0,
      avgAccuracy,
      accuracySeries,
      topOpenings,
      variants: Array.from(variantMap.entries()),
      dnaScores,
      archetype,
    };
  }, [games]);

  const eloChartPoints = useMemo(() => {
    const rawHistory = userRatings?.history || [];
    const filtered =
      eloCat === 'all'
        ? rawHistory
        : rawHistory.filter((h) => h.category === eloCat);
    if (filtered.length > 0) {
      return filtered.slice(-18).map((h) => ({
        rating: h.rating,
        label: h.date,
        category: h.category,
      }));
    }
    if (userRatings) {
      const fallbackCat = eloCat === 'all' ? 'blitz' : eloCat;
      const base = userRatings[fallbackCat];
      return [{ rating: base, label: 'Current', category: fallbackCat }];
    }
    return [];
  }, [userRatings, eloCat]);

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
            onClick={openOrRestore121Course}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeStudy?.id === SPACED_REVISION_STUDY_ID
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:border-emerald-500'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            121-Ch. Spaced-Revision Study
          </button>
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
                        if (s.chapters[0]) selectChapter(s.chapters[0]);
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        {s.title}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400 tabular-nums">
                        {s.chapters.length} chapters · {s.visibility || 'public'}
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

              {activeStudy.studyMode !== 'spaced-revision' && (
                <button
                  type="button"
                  onClick={() => {
                    const converted = interleaveStudyWithRevisions(activeStudy);
                    setStudies((prev) =>
                      prev.map((s) => (s.id === activeStudy.id ? converted : s))
                    );
                    if (converted.chapters[0]) selectChapter(converted.chapters[0]);
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-amber-400/70 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 hover:bg-amber-100/70 dark:hover:bg-amber-950/50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Add Revision After Every Chapter
                </button>
              )}

              {/* Study Visibility & Collaborators */}
              <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    Visibility
                  </span>
                  <select
                    aria-label="Study visibility"
                    value={activeStudy.visibility || 'public'}
                    onChange={(e) =>
                      updateActiveStudyMeta({ visibility: e.target.value as StudyVisibility })
                    }
                    className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px] font-medium"
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 flex items-center gap-1">
                    <UserPlus className="w-3 h-3" />
                    Collaborators ({(activeStudy.collaborators || []).length})
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={collabInput}
                      onChange={(e) => setCollabInput(e.target.value)}
                      placeholder="Username"
                      className="flex-1 min-w-0 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    />
                    <select
                      aria-label="Collaborator role"
                      value={collabRole}
                      onChange={(e) => setCollabRole(e.target.value as 'contributor' | 'viewer')}
                      className="px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    >
                      <option value="contributor">Contributor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      onClick={addCollaborator}
                      className="px-2 py-1 rounded bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-semibold"
                    >
                      Add
                    </button>
                  </div>
                  {(activeStudy.collaborators || []).length > 0 && (
                    <div className="space-y-1 max-h-24 overflow-y-auto thin-scroll">
                      {(activeStudy.collaborators || []).map((c) => (
                        <div
                          key={c.username}
                          className="flex items-center justify-between px-2 py-1 rounded bg-stone-50 dark:bg-zinc-950 text-[11px]"
                        >
                          <span className="truncate">
                            <strong>{c.username}</strong> · {c.role}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveStudyMeta({
                                collaborators: (activeStudy.collaborators || []).filter(
                                  (x) => x.username !== c.username
                                ),
                              })
                            }
                            className="text-stone-400 hover:text-red-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">
                    Chapters ({activeStudy.chapters.length})
                  </h3>
                  {revisionChaptersList.length > 0 && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                      {revisedMasteredCount}/{revisionChaptersList.length} revised · Pass #{activeStudy.revisionCycleCount || 1}
                    </div>
                  )}
                </div>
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

              {activeStudy.chapters.length > 6 && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={chapterSearch}
                      onChange={(e) => setChapterSearch(e.target.value)}
                      placeholder="Filter 121 chapters..."
                      className="w-full pl-7 pr-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold">
                    {([
                      ['all', 'All'],
                      ['lesson', 'Lessons'],
                      ['revision', 'Revise'],
                      ['grand-revision', 'Final'],
                    ] as const).map(([fKey, fLabel]) => (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => setChapterFilter(fKey)}
                        className={`py-1 rounded border transition-colors ${
                          chapterFilter === fKey
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {fLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1 max-h-[380px] overflow-y-auto thin-scroll pr-1">
                {activeStudy.chapters
                  .filter((ch) => {
                    const kind = ch.chapterKind || 'lesson';
                    if (chapterFilter !== 'all' && kind !== chapterFilter) return false;
                    const q = chapterSearch.trim().toLowerCase();
                    if (q && !ch.title.toLowerCase().includes(q)) return false;
                    return true;
                  })
                  .map((ch) => {
                    const isRev = ch.chapterKind === 'revision';
                    const isGrand = ch.chapterKind === 'grand-revision';
                    const isSelected = ch.id === activeChapter.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => selectChapter(ch)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : isGrand
                            ? 'border border-amber-400/70 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 font-medium'
                            : isRev
                            ? 'pl-4 border-l-2 border-amber-500/70 hover:bg-amber-50/60 dark:hover:bg-amber-950/20 text-stone-700 dark:text-zinc-300'
                            : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                        }`}
                      >
                        <span className="truncate flex-1">{ch.title}</span>
                        {ch.revisionMastered && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        )}
                        {!ch.revisionMastered && isRev && (
                          <RefreshCw className="w-3 h-3 text-amber-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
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
              annotations={boardChapter?.annotations[ply]}
              onUpdateAnnotations={(nextAnn: BoardAnnotation) => {
                if (activeChapter.chapterKind === 'grand-revision') return;
                updateActiveChapter((ch) => ({
                  ...ch,
                  annotations: { ...ch.annotations, [ply]: nextAnn },
                }));
              }}
              suggestedArrows={
                lessonMode && lessonHint && boardChapter?.moves[ply]?.uci
                  ? [
                      {
                        from: boardChapter.moves[ply].uci!.slice(0, 2),
                        to: boardChapter.moves[ply].uci!.slice(2, 4),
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
                ply > 0 && boardChapter?.moves[ply - 1]
                  ? { from: boardChapter.moves[ply - 1].from, to: boardChapter.moves[ply - 1].to }
                  : null
              }
            />

            <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-lg px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPly((p) => Math.max(0, p - 1))}
                  disabled={ply === 0}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono tabular-nums text-xs px-2">
                  Ply {ply} / {boardChapter?.moves.length || 0}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPly((p) => Math.min(boardChapter?.moves.length || 0, p + 1))
                  }
                  disabled={ply >= (boardChapter?.moves.length || 0)}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {(() => {
                const idx = activeStudy.chapters.findIndex((c) => c.id === activeChapter.id);
                const prevCh = idx > 0 ? activeStudy.chapters[idx - 1] : null;
                const nextCh =
                  idx >= 0 && idx < activeStudy.chapters.length - 1
                    ? activeStudy.chapters[idx + 1]
                    : null;
                return (
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      disabled={!prevCh}
                      onClick={() => prevCh && selectChapter(prevCh)}
                      className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 font-medium disabled:opacity-35"
                    >
                      Prev Ch.
                    </button>
                    <button
                      type="button"
                      disabled={!nextCh}
                      onClick={() => nextCh && selectChapter(nextCh)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-35 flex items-center gap-1"
                    >
                      {nextCh?.chapterKind === 'revision'
                        ? 'Next: Revise Ch.'
                        : nextCh?.chapterKind === 'grand-revision'
                        ? 'Final Ch.'
                        : 'Next Ch.'}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                );
              })()}
              <div className="flex flex-wrap items-center gap-1.5">
                {onPlayFromPosition && (
                  <button
                    type="button"
                    onClick={() => onPlayFromPosition(currentFen, boardChapter?.variant || 'standard')}
                    className="px-2 py-1 rounded border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-1"
                    title="Practice this position against computer"
                  >
                    <Play className="w-3 h-3" />
                    Practice vs Computer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEmbedModalOpen(true)}
                  className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Embed &amp; Clip
                </button>
                <button
                  type="button"
                  onClick={handleShareStudy}
                  className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                  {copiedShare ? 'Copied' : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const tree =
                      activeChapter.tree ||
                      buildRootTreeFromMoves(
                        activeChapter.variant,
                        activeChapter.initialFen,
                        activeChapter.moves,
                        activeChapter.comments,
                        activeChapter.nags
                      );
                    const pgn = serializeAnnotatedPgn({
                      white: activeStudy.author,
                      black: activeChapter.title,
                      variant: activeChapter.variant,
                      initialFen: activeChapter.initialFen,
                      root: tree,
                      drawings: activeChapter.annotations,
                    });
                    const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeChapter.title.replace(/\s+/g, '_')}.pgn`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  PGN
                </button>
              </div>
            </div>

            {/* Live Study Co-Browsing (/ws/study) */}
            <div className="w-full max-w-[540px] bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  Study Co-Browsing
                  {studySyncMode !== 'off' && (
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      {studyPeers} synced
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {(['off', 'follow', 'broadcast'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setStudySyncMode(m)}
                      className={`px-2 py-1 rounded text-[11px] font-medium border ${
                        studySyncMode === m
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      {m === 'off' ? 'Solo' : m === 'follow' ? 'Follow Host' : 'Broadcast Sync'}
                    </button>
                  ))}
                </div>
              </div>
              {studyHostNotice && studySyncMode === 'follow' && (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {studyHostNotice}
                </div>
              )}
            </div>

            {/* Live Coach Classroom Sync */}
            <div className="w-full max-w-[540px] bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-zinc-100">
                  <Radio className={`w-3.5 h-3.5 ${classroomConnected ? 'text-emerald-500' : 'text-stone-400'}`} />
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
            {activeChapter.chapterKind === 'revision' && (
              <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                    Revising Just-Completed Chapter {activeChapter.revisesChapterNumber || ''}
                  </span>
                  {activeChapter.revisionMastered && (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Revised
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-700 dark:text-zinc-300">
                  Recall the moves you studied in the previous chapter directly on the board, or jump back to review annotations.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {activeChapter.revisesChapterId && (
                    <button
                      type="button"
                      onClick={() => {
                        const src = activeStudy.chapters.find(
                          (c) => c.id === activeChapter.revisesChapterId
                        );
                        if (src) selectChapter(src);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium"
                    >
                      Revisit Ch. {activeChapter.revisesChapterNumber}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      markChapterRevised(activeChapter.id, activeChapter.revisesChapterId);
                      const idx = activeStudy.chapters.findIndex((c) => c.id === activeChapter.id);
                      const next = activeStudy.chapters[idx + 1];
                      if (next) selectChapter(next);
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Revised &amp; Next
                  </button>
                </div>
              </div>
            )}

            {activeChapter.chapterKind === 'grand-revision' && (
              <div className="bg-white dark:bg-zinc-900 border-2 border-amber-400/80 dark:border-amber-700 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-amber-500" />
                    Final Chapter · Revise All Chapters Again
                  </div>
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Pass #{activeStudy.revisionCycleCount || 1} · {revisedMasteredCount}/{lessonChaptersList.length}
                  </span>
                </div>

                <p className="text-xs text-stone-600 dark:text-zinc-400">
                  Revise every chapter you studied again — either restart a full interleaved pass from Chapter 1, or drill all {lessonChaptersList.length} chapters right here on this board.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={restartFullSpacedRevisionPass}
                    className="sm:col-span-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Revise All Chapters Again (Start New Pass from Ch. 1)
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGrandDeck('ordered')}
                    className={`py-1.5 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 ${
                      grandDeckMode === 'ordered'
                        ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    Drill In Order
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGrandDeck('shuffled')}
                    className={`py-1.5 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 ${
                      grandDeckMode === 'shuffled'
                        ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    <Shuffle className="w-3 h-3" />
                    Shuffle All
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGrandDeck('unmastered')}
                    className={`sm:col-span-2 py-1.5 px-2.5 rounded-lg border text-xs font-medium ${
                      grandDeckMode === 'unmastered'
                        ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    Drill Only Unrevised Chapters ({lessonChaptersList.filter((c) => !c.revisionMastered).length} left)
                  </button>
                </div>

                {boardChapter && (
                  <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                      <span>Flashcard {grandIndex + 1} / {Math.max(1, grandQueueIds.length)}</span>
                      <span>{boardChapter.revisionMastered ? 'Mastered' : 'In Review'}</span>
                    </div>
                    <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate">
                      {boardChapter.title}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={grandIndex <= 0}
                        onClick={() => {
                          setGrandIndex((i) => Math.max(0, i - 1));
                          setPly(0);
                          setLessonHint(false);
                          setLessonFeedback(null);
                        }}
                        className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] disabled:opacity-40"
                      >
                        Prev Card
                      </button>
                      <button
                        type="button"
                        disabled={grandIndex >= grandQueueIds.length - 1}
                        onClick={() => {
                          setGrandIndex((i) => Math.min(grandQueueIds.length - 1, i + 1));
                          setPly(0);
                          setLessonHint(false);
                          setLessonFeedback(null);
                        }}
                        className="px-2.5 py-1 rounded bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-semibold disabled:opacity-40"
                      >
                        Next Card
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-stone-600 dark:text-zinc-400">
                    All {lessonChaptersList.length} Chapters Mastery Grid (Click to Revise)
                  </div>
                  <div className="grid grid-cols-10 gap-1 max-h-32 overflow-y-auto thin-scroll">
                    {lessonChaptersList.map((lc, i) => (
                      <button
                        key={lc.id}
                        type="button"
                        title={lc.title}
                        onClick={() => launchGrandDeck('ordered', lc.id)}
                        className={`py-1 rounded text-[10px] font-mono tabular-nums border ${
                          boardChapter?.id === lc.id
                            ? 'border-stone-900 dark:border-zinc-100 ring-1 ring-emerald-500 font-bold'
                            : lc.revisionMastered
                            ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {lessonMode && boardChapter && (
              <div className="bg-white dark:bg-zinc-900 border border-emerald-500/50 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {activeChapter.chapterKind === 'revision'
                      ? 'Active Recall Revision'
                      : activeChapter.chapterKind === 'grand-revision'
                      ? 'Final Revision Recall'
                      : 'Interactive Lesson · Guess the Line'}
                  </span>
                  <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                    {lessonCorrect}/{lessonAttempts} accurate
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-zinc-400">
                  {boardChapter.lessonQuiz?.enabled && boardChapter.lessonQuiz.prompt
                    ? boardChapter.lessonQuiz.prompt
                    : ply < boardChapter.moves.length
                    ? `Find ${currentState.turn === 'w' ? 'White' : 'Black'}'s move at ply ${ply + 1}.`
                    : 'All moves in this chapter completed!'}
                </p>
                {lessonHint && (boardChapter.lessonQuiz?.hint || boardChapter.moves[ply]?.san) && (
                  <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                    Hint: {boardChapter.lessonQuiz?.hint || `Next move starts with ${boardChapter.moves[ply]?.san}`}
                  </div>
                )}
                {lessonFeedback && (
                  <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                    {lessonFeedback}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLessonHint((h) => !h)}
                    disabled={ply >= boardChapter.moves.length}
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

            {/* Interactive Quiz Authoring */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                  Chapter Lesson Quiz Config
                </span>
                <button
                  type="button"
                  onClick={() => setQuizAuthorOpen((v) => !v)}
                  className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                >
                  {quizAuthorOpen ? 'Hide' : 'Configure'}
                </button>
              </div>
              {quizAuthorOpen && (
                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(activeChapter.lessonQuiz?.enabled)}
                      onChange={(e) =>
                        updateActiveChapter((ch) => ({
                          ...ch,
                          lessonQuiz: {
                            ...(ch.lessonQuiz || { enabled: false }),
                            enabled: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>Enable custom prompt &amp; wrong-move feedback</span>
                  </label>
                  <input
                    type="text"
                    value={activeChapter.lessonQuiz?.prompt || ''}
                    onChange={(e) =>
                      updateActiveChapter((ch) => ({
                        ...ch,
                        lessonQuiz: {
                          ...(ch.lessonQuiz || { enabled: true }),
                          prompt: e.target.value,
                        },
                      }))
                    }
                    placeholder="Quiz prompt (e.g. Find Morphy's deflecting sacrifice)..."
                    className="w-full px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                  />
                  <input
                    type="text"
                    value={activeChapter.lessonQuiz?.hint || ''}
                    onChange={(e) =>
                      updateActiveChapter((ch) => ({
                        ...ch,
                        lessonQuiz: {
                          ...(ch.lessonQuiz || { enabled: true }),
                          hint: e.target.value,
                        },
                      }))
                    }
                    placeholder="Optional student hint..."
                    className="w-full px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={wrongUciInput}
                      onChange={(e) => setWrongUciInput(e.target.value.toLowerCase())}
                      placeholder="Wrong UCI (e.g. e2e4)"
                      className="w-28 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      value={wrongMsgInput}
                      onChange={(e) => setWrongMsgInput(e.target.value)}
                      placeholder="Coaching reply for that move..."
                      className="flex-1 min-w-0 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const uci = wrongUciInput.trim();
                        const msg = wrongMsgInput.trim();
                        if (!uci || !msg) return;
                        updateActiveChapter((ch) => ({
                          ...ch,
                          lessonQuiz: {
                            ...(ch.lessonQuiz || { enabled: true }),
                            enabled: true,
                            moveFeedback: { ...(ch.lessonQuiz?.moveFeedback || {}), [uci]: msg },
                          },
                        }));
                        setWrongUciInput('');
                        setWrongMsgInput('');
                      }}
                      className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                Moves &amp; Informant Glyphs
              </h3>
              <div className="max-h-56 overflow-y-auto thin-scroll flex flex-wrap gap-1.5 font-mono text-xs bg-stone-50 dark:bg-zinc-950 p-2.5 rounded-lg border border-stone-100 dark:border-zinc-800">
                {(boardChapter?.moves.length || 0) === 0 ? (
                  <span className="text-stone-400 font-sans">Play moves on the board to build this chapter.</span>
                ) : (
                  (boardChapter?.moves || [])
                    .slice(0, lessonMode ? ply : boardChapter?.moves.length || 0)
                    .map((m, idx) => {
                      const mPly = idx + 1;
                      const nag = boardChapter?.nags[mPly] || '';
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
                {lessonMode && boardChapter && ply < boardChapter.moves.length && (
                  <span className="text-stone-400 dark:text-zinc-500 font-sans italic">
                    ({boardChapter.moves.length - ply} moves hidden in recall mode)
                  </span>
                )}
              </div>

              {/* Full 17 Informant NAG Symbol Selector */}
              <div className="space-y-1.5 pt-1">
                <span className="text-xs text-stone-500 dark:text-zinc-400 block">
                  Informant NAG Symbol (Ply {ply})
                </span>
                <div className="flex flex-wrap gap-1">
                  {INFORMANT_NAGS.map((nag) => (
                    <button
                      key={nag.code}
                      type="button"
                      disabled={ply === 0}
                      title={`${nag.glyph} — ${nag.label} ($${nag.code})`}
                      onClick={() =>
                        updateActiveChapter((ch) => ({
                          ...ch,
                          nags: {
                            ...ch.nags,
                            [ply]: ch.nags[ply] === nag.glyph ? '' : nag.glyph,
                          },
                        }))
                      }
                      className={`px-2 py-0.5 rounded text-xs font-mono border disabled:opacity-40 ${
                        activeChapter.nags[ply] === nag.glyph
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {nag.glyph}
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
                  value={boardChapter?.comments[ply] || ''}
                  readOnly={activeChapter.chapterKind === 'grand-revision'}
                  onChange={(e) => {
                    if (activeChapter.chapterKind === 'grand-revision') return;
                    updateActiveChapter((ch) => ({
                      ...ch,
                      comments: { ...ch.comments, [ply]: e.target.value },
                    }));
                  }}
                  placeholder="Write your strategic notes, variations, or tactical explanations..."
                  className="w-full p-2.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Embed & Replay Video Clip Modal */}
          {embedModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl max-w-lg w-full p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-emerald-600" />
                    Embed Study &amp; Export Replay Clip
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEmbedModalOpen(false)}
                    className="p-1 rounded hover:bg-stone-100 dark:hover:bg-zinc-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                    Embeddable Study Frame Snippet
                  </div>
                  <pre className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono text-[11px] overflow-x-auto select-all">
                    {`<iframe src="${window.location.origin}/?embed=study&study=${encodeURIComponent(activeStudy.id)}&chapter=${encodeURIComponent(activeChapter.id)}&ply=${ply}" width="600" height="440" frameborder="0"></iframe>`}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      const snippet = `<iframe src="${window.location.origin}/?embed=study&study=${encodeURIComponent(activeStudy.id)}&chapter=${encodeURIComponent(activeChapter.id)}&ply=${ply}" width="600" height="440" frameborder="0"></iframe>`;
                      navigator.clipboard.writeText(snippet).catch(() => {});
                      setCopiedEmbed(true);
                      setTimeout(() => setCopiedEmbed(false), 1600);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5"
                  >
                    {copiedEmbed ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedEmbed ? 'Copied iframe code' : 'Copy iframe snippet'}
                  </button>
                </div>

                <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">
                    {clipStatus || 'Export chapter moves as a WebM video clip or snapshot.'}
                  </div>
                  <button
                    type="button"
                    disabled={clipRendering}
                    onClick={handleExportWebmClip}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Film className="w-3.5 h-3.5" />
                    {clipRendering ? 'Rendering...' : 'Export WebM Clip'}
                  </button>
                </div>
              </div>
            </div>
          )}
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

          {/* Elo Trajectory & Accuracy / Color Split Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Elo Rating Trajectory */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Elo Trajectory
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Rating progression across rated games
                  </p>
                </div>
                <select
                  aria-label="Filter Elo chart category"
                  value={eloCat}
                  onChange={(e) =>
                    setEloCat(
                      e.target.value as 'all' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'chess960'
                    )
                  }
                  className="px-2.5 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-medium text-stone-800 dark:text-zinc-200"
                >
                  <option value="all">All Controls</option>
                  <option value="bullet">Bullet</option>
                  <option value="blitz">Blitz</option>
                  <option value="rapid">Rapid</option>
                  <option value="classical">Classical</option>
                  <option value="chess960">Chess960</option>
                </select>
              </div>

              {eloChartPoints.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-500 dark:text-zinc-400">
                  Play rated games to track your live Elo curve.
                </div>
              ) : (
                (() => {
                  const vals = eloChartPoints.map((p) => p.rating);
                  const latest = vals[vals.length - 1];
                  const first = vals[0];
                  const delta = latest - first;
                  const minR = Math.min(...vals) - 25;
                  const maxR = Math.max(...vals) + 25;
                  const span = Math.max(40, maxR - minR);
                  const w = 360;
                  const h = 132;
                  const padX = 14;
                  const padY = 14;
                  const coords = eloChartPoints.map((pt, i) => {
                    const x =
                      eloChartPoints.length === 1
                        ? w / 2
                        : padX + (i / (eloChartPoints.length - 1)) * (w - padX * 2);
                    const y = h - padY - ((pt.rating - minR) / span) * (h - padY * 2);
                    return { x, y, ...pt };
                  });
                  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
                  const areaPts =
                    coords.length > 1
                      ? `${coords[0].x.toFixed(1)},${h - padY} ${linePts} ${coords[coords.length - 1].x.toFixed(1)},${h - padY}`
                      : '';
                  return (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                        <div>
                          <span className="text-stone-500 dark:text-zinc-400">Latest: </span>
                          <strong className="text-base text-stone-900 dark:text-zinc-100">
                            {latest}
                          </strong>
                        </div>
                        <span
                          className={`font-semibold ${
                            delta > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : delta < 0
                              ? 'text-red-500'
                              : 'text-stone-500 dark:text-zinc-400'
                          }`}
                        >
                          {delta >= 0 ? `+${delta}` : delta} net · {vals.length} pts
                        </span>
                      </div>
                      <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="w-full h-36 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/80 dark:border-zinc-800"
                      >
                        {[0.25, 0.5, 0.75].map((frac) => (
                          <line
                            key={frac}
                            x1={padX}
                            x2={w - padX}
                            y1={padY + frac * (h - padY * 2)}
                            y2={padY + frac * (h - padY * 2)}
                            stroke="currentColor"
                            className="text-stone-200 dark:text-zinc-800"
                            strokeDasharray="3 3"
                            strokeWidth="1"
                          />
                        ))}
                        {areaPts && (
                          <polygon points={areaPts} fill="rgba(16, 185, 129, 0.14)" />
                        )}
                        {coords.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={linePts}
                          />
                        )}
                        {coords.map((c, idx) => (
                          <circle
                            key={idx}
                            cx={c.x}
                            cy={c.y}
                            r={coords.length === 1 ? 4.5 : 2.8}
                            fill="#10b981"
                          >
                            <title>
                              {c.category} {c.rating} ({c.label})
                            </title>
                          </circle>
                        ))}
                      </svg>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Accuracy Trend & Color W/D/L Split */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Accuracy Trend &amp; Color Results
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Game review precision &amp; White vs Black W/D/L split
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Avg {insights.avgAccuracy}%
                </span>
              </div>

              {insights.accuracySeries.length > 0 ? (
                (() => {
                  const pts = insights.accuracySeries;
                  const w = 360;
                  const h = 92;
                  const padX = 14;
                  const padY = 12;
                  const coords = pts.map((pt, i) => {
                    const x =
                      pts.length === 1
                        ? w / 2
                        : padX + (i / (pts.length - 1)) * (w - padX * 2);
                    const y = h - padY - (pt.accuracy / 100) * (h - padY * 2);
                    return { x, y, ...pt };
                  });
                  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
                  const acpls = pts
                    .map((p) => p.acpl)
                    .filter((v): v is number => v !== null);
                  const avgAcpl =
                    acpls.length > 0
                      ? Math.round(acpls.reduce((a, b) => a + b, 0) / acpls.length)
                      : null;
                  return (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                        <span>Last {pts.length} analyzed games</span>
                        {avgAcpl !== null && <span>Avg ACPL: {avgAcpl} cp</span>}
                      </div>
                      <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="w-full h-24 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/80 dark:border-zinc-800"
                      >
                        <line
                          x1={padX}
                          x2={w - padX}
                          y1={padY + 0.5 * (h - padY * 2)}
                          y2={padY + 0.5 * (h - padY * 2)}
                          stroke="currentColor"
                          className="text-stone-200 dark:text-zinc-800"
                          strokeDasharray="3 3"
                        />
                        {coords.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#3b82f6"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={linePts}
                          />
                        )}
                        {coords.map((c, idx) => (
                          <circle
                            key={idx}
                            cx={c.x}
                            cy={c.y}
                            r="3"
                            fill="#3b82f6"
                          >
                            <title>
                              vs {c.opponent}: {c.accuracy}% accuracy{c.acpl !== null ? ` (${c.acpl} ACPL)` : ''}
                            </title>
                          </circle>
                        ))}
                      </svg>
                    </div>
                  );
                })()
              ) : (
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/80 dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400">
                  Run Game Review in the Analysis tab to populate your per-game accuracy &amp; ACPL curve.
                </div>
              )}

              {/* White vs Black W/D/L Stacked Bars */}
              <div className="space-y-2.5 pt-1 text-xs">
                {[
                  {
                    label: 'White Pieces',
                    total: insights.whiteGames,
                    wins: insights.whiteWins,
                    draws: insights.whiteDraws,
                    losses: insights.whiteLosses,
                  },
                  {
                    label: 'Black Pieces',
                    total: insights.blackGames,
                    wins: insights.blackWins,
                    draws: insights.blackDraws,
                    losses: insights.blackLosses,
                  },
                ].map((row) => {
                  const wPct = row.total > 0 ? (row.wins / row.total) * 100 : 0;
                  const dPct = row.total > 0 ? (row.draws / row.total) * 100 : 0;
                  const lPct = row.total > 0 ? (row.losses / row.total) * 100 : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between font-mono tabular-nums text-[11px]">
                        <span className="font-sans font-semibold text-stone-800 dark:text-zinc-200">
                          {row.label} ({row.total})
                        </span>
                        <span className="text-stone-500 dark:text-zinc-400">
                          {row.wins}W · {row.draws}D · {row.losses}L
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden flex">
                        {wPct > 0 && (
                          <div className="bg-emerald-500 h-full" style={{ width: `${wPct}%` }} />
                        )}
                        {dPct > 0 && (
                          <div className="bg-stone-400 dark:bg-zinc-500 h-full" style={{ width: `${dPct}%` }} />
                        )}
                        {lPct > 0 && (
                          <div className="bg-rose-500 h-full" style={{ width: `${lPct}%` }} />
                        )}
                      </div>
                    </div>
                  );
                })}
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

          <WisdomCard />

          <GlossaryCard />

          <ChampionsTimelineCard />

          <FamousGamesCard />

          <EloCalculatorCard />

          <TournamentTableCard />

          <OpeningTrapsGuideCard />

          <EndgameRulesCard />

          <KeySquaresGuideCard />

          <TimeControlGuideCard />

          <PersonalRecordsCard games={games} />

          <TrainingScheduleCard />

          <ColorAndLengthCard games={games} />

          <ChessLawsCard />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TimePaceReportCard games={games} />
            <RepertoireStatsCard games={games} />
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
                  (() => {
                    const notesMap = loadGameNotesMap();
                    return games.map((g) => {
                      const meta = notesMap[g.id];
                      return (
                        <div
                          key={g.id}
                          className="p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                                {meta?.bookmarked && <span className="text-amber-500 mr-1">★</span>}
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
                          {meta && (meta.tags.length > 0 || meta.note) && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {meta.tags.map((tid) => {
                                const info = GAME_TAG_META.find((t) => t.id === tid);
                                if (!info) return null;
                                return (
                                  <span
                                    key={tid}
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${info.colorClass}`}
                                  >
                                    {info.label}
                                  </span>
                                );
                              })}
                              {meta.note && (
                                <span className="text-[11px] text-stone-500 dark:text-zinc-400 italic truncate">
                                  {meta.note}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
