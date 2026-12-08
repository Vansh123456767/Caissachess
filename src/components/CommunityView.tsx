import React, { useEffect, useMemo, useState } from 'react';
import {
  AuthUser,
  BoardState,
  BroadcastEvent as ServerBroadcastEvent,
  ChessVariant,
  ClubInfo,
  DirectMessage,
  ForumPost,
  Friend,
  GameRecord,
  LiveGameSummary,
  Move,
  RatingCategory,
  ServerDmMessage,
  Team,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import {
  createInitialState,
  evaluateGameResult,
  makeMove,
  parseFen,
  parsePgn,
  toFen,
  VARIANTS,
} from '../engine/chessEngine';
import { evaluatePosition, findBestMove } from '../engine/aiSearch';
import {
  INITIAL_FORUM_POSTS,
  INITIAL_FRIENDS,
  INITIAL_TEAMS,
} from '../catalog/puzzlesAndLessons';
import {
  DAILY_ALL_GOALS_BONUS_XP,
  getLevelFromXp,
  loadProgressionState,
  type ProgressionState,
} from '../catalog/progression';
import { ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';
import { isBotAccount } from '../utils/botFilter';
import {
  ArrowLeftRight,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  ExternalLink,
  Flame,
  Gift,
  Globe,
  GraduationCap,
  Grid,
  MessageSquare,
  Microscope,
  Newspaper,
  Plus,
  Puzzle as PuzzleIcon,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  ThumbsUp,
  Trophy,
  Tv,
  User,
  Users,
} from 'lucide-react';

interface CommunityViewProps {
  prefs: UserPreferences;
  authUser?: AuthUser | null;
  authToken?: string | null;
  visitorId?: string;
  games?: GameRecord[];
  userRatings?: UserRatings;
  progression?: ProgressionState;
  onNavigateGoal?: (questId: string) => void;
  onOpenRewards?: () => void;
  onChallengeStart: (variant: ChessVariant) => void;
  onSpectateLiveRoom?: (roomId: string) => void;
  onSendToAnalysis: (payload: { moves: Move[]; fens: string[]; variant: ChessVariant }) => void;
}

type CommSubTab =
  | 'tv'
  | 'goals'
  | 'streamers'
  | 'broadcasts'
  | 'players'
  | 'coaches'
  | 'teams'
  | 'forum'
  | 'friends';

interface BroadcastBoard {
  id: string;
  white: string;
  whiteElo: number;
  black: string;
  blackElo: number;
  result: string;
  pgn: string;
}

interface BroadcastEvent {
  id: string;
  name: string;
  location: string;
  roundLabel: string;
  boards: BroadcastBoard[];
}

const BROADCAST_EVENTS: BroadcastEvent[] = [
  {
    id: 'bc-candidates',
    name: '2026 Candidates Tournament',
    location: 'Toronto · Classical 120+30',
    roundLabel: 'Round 9',
    boards: [
      {
        id: 'bc-c-1',
        white: 'GM Nakamura',
        whiteElo: 2802,
        black: 'GM Gukesh',
        blackElo: 2787,
        result: '1-0',
        pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 12. Nbd2',
      },
      {
        id: 'bc-c-2',
        white: 'GM Caruana',
        whiteElo: 2805,
        black: 'GM Praggnanandhaa',
        blackElo: 2758,
        result: '1/2-1/2',
        pgn: '1. d4 Nf6 2. c4 e6 3. Nf3 d5 4. Nc3 dxc4 5. e4 Bb4 6. Bg5 c5 7. Bxc4 cxd4 8. Nxd4 Bxc3+ 9. bxc3 Qa5',
      },
    ],
  },
  {
    id: 'bc-tata',
    name: 'Tata Steel Masters 2026',
    location: 'Wijk aan Zee · Classical',
    roundLabel: 'Round 11',
    boards: [
      {
        id: 'bc-t-1',
        white: 'GM Abdusattorov',
        whiteElo: 2777,
        black: 'GM Wei Yi',
        blackElo: 2755,
        result: '1-0',
        pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O',
      },
      {
        id: 'bc-t-2',
        white: 'GM Firouzja',
        whiteElo: 2763,
        black: 'GM Keymer',
        blackElo: 2732,
        result: '1/2-1/2',
        pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7 9. Ne1 Nd7',
      },
    ],
  },
];

interface CoachListing {
  id: string;
  name: string;
  title: string;
  fide: number;
  languages: string[];
  rate: string;
  rateNumericInr: number;
  ratingStars: number;
  reviews: { author: string; text: string }[];
  specialty: string;
  bio: string;
}

const COACHES: CoachListing[] = [
  {
    id: 'coach-1',
    name: 'Aurelia Vance',
    title: 'GM',
    fide: 2610,
    languages: ['English', 'French'],
    rate: '₹2,500 / hr',
    rateNumericInr: 2500,
    ratingStars: 4.9,
    reviews: [
      { author: 'Rohan_1950', text: 'Gained +160 FIDE over 4 months working on Lucena & Philidor conversions.' },
    ],
    specialty: 'Endgame Technique & Calculation',
    bio: 'Grandmaster with 12 years coaching 1400–2300 tournament players in classical positional play.',
  },
  {
    id: 'coach-2',
    name: 'Vikramaditya Rao',
    title: 'IM',
    fide: 2475,
    languages: ['English', 'Hindi'],
    rate: '₹1,400 / hr',
    rateNumericInr: 1400,
    ratingStars: 4.8,
    reviews: [
      { author: 'Ananya_BLZ', text: 'Clear Najdorf setups and practical 3+2 blitz time management drills.' },
    ],
    specialty: 'Sicilian Najdorf & Attacking Chess',
    bio: 'Two-time national junior coach focusing on tactical pattern speed and dynamic pawn structures.',
  },
  {
    id: 'coach-3',
    name: 'Elena Lindqvist',
    title: 'WGM',
    fide: 2390,
    languages: ['English', 'German'],
    rate: '₹1,600 / hr',
    rateNumericInr: 1600,
    ratingStars: 4.9,
    reviews: [
      { author: 'Klara_C60', text: 'Structured study chapters with quiz prompts made mistakes memorable.' },
    ],
    specialty: 'Opening Repertoires & Mistake Review',
    bio: 'Builds practical, low-theory club repertoires tailored to rapid and blitz time controls.',
  },
  {
    id: 'coach-4',
    name: 'Mateo Herrera',
    title: 'FM',
    fide: 2335,
    languages: ['Spanish', 'English'],
    rate: '₹950 / hr',
    rateNumericInr: 950,
    ratingStars: 4.7,
    reviews: [
      { author: 'Diego_1100', text: 'Went from 980 to 1480 rapid using custom tactical homework packs.' },
    ],
    specialty: 'Beginner Foundations & Tactics',
    bio: 'Patient structured training for players climbing from 800 to 1600 Elo.',
  },
];

interface TvChannel {
  id: string;
  label: string;
  variant: ChessVariant;
  white: string;
  black: string;
}

const TV_CHANNELS: TvChannel[] = [
  { id: 'tv-blitz', label: 'Top Blitz TV', variant: 'standard', white: 'GM_Aurelia (2640)', black: 'GM_Kenji (2615)' },
  { id: 'tv-960', label: 'Chess960 TV', variant: 'chess960', white: 'IM_Soren (2480)', black: 'Marcus_960 (2455)' },
  { id: 'tv-crazy', label: 'Crazyhouse TV', variant: 'crazyhouse', white: 'DropMaster (2390)', black: 'FM_Henrik (2375)' },
  { id: 'tv-atomic', label: 'Atomic TV', variant: 'atomic', white: 'AtomicWizard (2310)', black: 'BlastKing (2285)' },
];

interface StreamerInfo {
  id: string;
  handle: string;
  title: string;
  rating: number;
  viewers: number;
  topic: string;
  variant: ChessVariant;
  opponent: string;
  platform: 'Twitch' | 'YouTube';
  channelUrl: string;
}

const LIVE_STREAMERS: StreamerInfo[] = [
  {
    id: 'str-1',
    handle: 'GM_Aurelia_Live',
    title: 'GM',
    rating: 2640,
    viewers: 1420,
    topic: 'Titled Arena Speedrun · 3+0 Blitz & Post-Game Reviews',
    variant: 'standard',
    opponent: 'IM_Soren (2520)',
    platform: 'Twitch',
    channelUrl: 'https://www.twitch.tv/directory/category/chess',
  },
  {
    id: 'str-2',
    handle: 'DropMaster960',
    title: 'FM',
    rating: 2390,
    viewers: 685,
    topic: 'Crazyhouse Tactics & Pocket Sacrifice Masterclass',
    variant: 'crazyhouse',
    opponent: 'EightVariants (2290)',
    platform: 'YouTube',
    channelUrl: 'https://www.youtube.com/results?search_query=chess+variants',
  },
  {
    id: 'str-3',
    handle: 'WGM_Elena_Endgames',
    title: 'WGM',
    rating: 2435,
    viewers: 510,
    topic: 'Viewer Challenges & Rook Endgame Clinic (5+3)',
    variant: 'standard',
    opponent: 'Marcus_960 (2180)',
    platform: 'Twitch',
    channelUrl: 'https://www.twitch.tv/directory/category/chess',
  },
  {
    id: 'str-4',
    handle: 'AtomicWizard_TV',
    title: 'NM',
    rating: 2310,
    viewers: 340,
    topic: 'Atomic Opening Traps & Variant Arena Prep',
    variant: 'atomic',
    opponent: 'BlastKing (2260)',
    platform: 'YouTube',
    channelUrl: 'https://www.youtube.com/results?search_query=atomic+chess',
  },
];

// Safe React JSX Markdown & inline {fen:...} / {study:...} renderer (no raw HTML injection)
function renderInlineTokens(text: string, boardTheme: UserPreferences['boardTheme'], pieceSet: UserPreferences['pieceSet']) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\{fen:[^}]+\}|\{study:[^}]+\})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-semibold text-stone-900 dark:text-zinc-100">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-mono text-xs text-emerald-700 dark:text-emerald-300">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('{fen:') && part.endsWith('}')) {
      const fenStr = part.slice(5, -1).trim();
      try {
        const parsedState = parseFen(fenStr, 'standard');
        return (
          <div key={idx} className="my-3 p-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 inline-flex flex-col items-center gap-1.5">
            <div className="w-56">
              <ChessBoard
                state={parsedState}
                interactive={false}
                boardTheme={boardTheme}
                pieceSet={pieceSet}
                showCoordinates={true}
                maxWidthClass="max-w-[224px]"
              />
            </div>
            <span className="font-mono text-[10px] text-stone-500 truncate max-w-[220px]">{fenStr}</span>
          </div>
        );
      } catch {
        return <span key={idx} className="font-mono text-xs text-stone-500">{part}</span>;
      }
    }
    if (part.startsWith('{study:') && part.endsWith('}')) {
      const label = part.slice(7, -1).trim();
      return (
        <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <BookOpen className="w-3 h-3" />
          Study: {label}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  prefs,
  authUser = null,
  authToken = null,
  visitorId = '',
  games = [],
  userRatings,
  progression,
  onNavigateGoal,
  onOpenRewards,
  onChallengeStart,
  onSpectateLiveRoom,
  onSendToAnalysis,
}) => {
  const effectiveUsername = authUser ? authUser.username : 'Anonymous';
  const [subTab, setSubTab] = useState<CommSubTab>('tv');

  const resolvedProgression = useMemo(
    () => progression || loadProgressionState(),
    [progression]
  );

  const dailyGoalStats = useMemo(() => {
    const quests = resolvedProgression.quests || [];
    const totalCount = quests.length;
    const completedCount = quests.filter((q) => q.claimed || q.progress >= q.target).length;
    const totalUnits = quests.reduce((sum, q) => sum + Math.max(1, q.target), 0);
    const doneUnits = quests.reduce((sum, q) => sum + Math.min(q.target, q.progress), 0);
    const overallPct =
      totalUnits > 0 ? Math.min(100, Math.round((doneUnits / totalUnits) * 100)) : 0;
    const bonusUnlocked =
      totalCount > 0 &&
      completedCount === totalCount &&
      resolvedProgression.dailyBonusClaimedDate === resolvedProgression.questsDate;
    const { level, intoLevel, needed } = getLevelFromXp(resolvedProgression.xp);
    const levelPct = Math.min(100, Math.round((intoLevel / Math.max(1, needed)) * 100));

    return {
      quests,
      totalCount,
      completedCount,
      overallPct,
      bonusUnlocked,
      level,
      intoLevel,
      needed,
      levelPct,
    };
  }, [resolvedProgression]);

  // ==================== LIVE TV & LIVE HUMAN ROOMS STATE ====================
  const [liveRooms, setLiveRooms] = useState<LiveGameSummary[]>([]);
  const [loadingLiveRooms, setLoadingLiveRooms] = useState(false);
  const [channelIdx, setChannelIdx] = useState(0);
  const activeChannel = TV_CHANNELS[channelIdx];
  const [tvState, setTvState] = useState<BoardState>(() => createInitialState(activeChannel.variant));
  const [tvMoves, setTvMoves] = useState<Move[]>([]);
  const [tvFens, setTvFens] = useState<string[]>(() => [toFen(createInitialState(activeChannel.variant))]);
  const [tvEval, setTvEval] = useState(0);
  const [tvFlipped, setTvFlipped] = useState(false);

  const fetchLiveRooms = async () => {
    setLoadingLiveRooms(true);
    try {
      const resp = await fetch('/api/live-games');
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.games)) {
          setLiveRooms(data.games);
        }
      }
    } catch {
      // ignore offline
    } finally {
      setLoadingLiveRooms(false);
    }
  };

  useEffect(() => {
    if (subTab !== 'tv') return;
    void fetchLiveRooms();
    const id = window.setInterval(() => void fetchLiveRooms(), 8000);
    return () => window.clearInterval(id);
  }, [subTab]);

  // ==================== STREAMERS LIVE PREVIEW STATE ====================
  const [streamerIdx, setStreamerIdx] = useState(0);
  const activeStreamer = LIVE_STREAMERS[streamerIdx];
  const [streamState, setStreamState] = useState<BoardState>(() =>
    createInitialState(activeStreamer.variant)
  );
  const [streamMoves, setStreamMoves] = useState<Move[]>([]);
  const [streamFens, setStreamFens] = useState<string[]>(() => [
    toFen(createInitialState(activeStreamer.variant)),
  ]);
  const [streamEval, setStreamEval] = useState(0);
  const [streamFlipped, setStreamFlipped] = useState(false);

  useEffect(() => {
    const init = createInitialState(activeStreamer.variant);
    setStreamState(init);
    setStreamMoves([]);
    setStreamFens([toFen(init)]);
    setStreamEval(0);
  }, [activeStreamer]);

  useEffect(() => {
    if (subTab !== 'streamers') return;
    const id = window.setInterval(() => {
      setStreamState((prev) => {
        const term = evaluateGameResult(prev);
        if (term) {
          const fresh = createInitialState(activeStreamer.variant);
          setStreamMoves([]);
          setStreamFens([toFen(fresh)]);
          setStreamEval(0);
          return fresh;
        }
        const { move, evalCp } = findBestMove(prev, 4);
        if (!move) return prev;
        const res = makeMove(prev, move);
        setStreamMoves((m) => [...m, { ...move, san: res.san, uci: res.uci }]);
        setStreamFens((f) => [...f, toFen(res.next)]);
        setStreamEval(evalCp || evaluatePosition(res.next));
        return res.next;
      });
    }, 1250);
    return () => window.clearInterval(id);
  }, [subTab, activeStreamer.variant]);

  useEffect(() => {
    const init = createInitialState(activeChannel.variant);
    setTvState(init);
    setTvMoves([]);
    setTvFens([toFen(init)]);
    setTvEval(0);
  }, [activeChannel]);

  useEffect(() => {
    if (subTab !== 'tv') return;
    const id = window.setInterval(() => {
      setTvState((prev) => {
        const term = evaluateGameResult(prev);
        if (term) {
          const fresh = createInitialState(activeChannel.variant);
          setTvMoves([]);
          setTvFens([toFen(fresh)]);
          setTvEval(0);
          return fresh;
        }
        const { move, evalCp } = findBestMove(prev, 5);
        if (!move) return prev;
        const res = makeMove(prev, move);
        setTvMoves((m) => [...m, { ...move, san: res.san, uci: res.uci }]);
        setTvFens((f) => [...f, toFen(res.next)]);
        setTvEval(evalCp || evaluatePosition(res.next));
        return res.next;
      });
    }, 1150);
    return () => window.clearInterval(id);
  }, [subTab, activeChannel.variant]);

  // ==================== TEAMS & CLUB WARS LEADERBOARD ====================
  const [clubs, setClubs] = useState<ClubInfo[]>([]);
  const [clubNotice, setClubNotice] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_teams_v1');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_TEAMS;
  });
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('caissa_teams_v1', JSON.stringify(teams));
    } catch {
      // ignore
    }
  }, [teams]);

  const fetchClubs = async () => {
    try {
      const resp = await fetch('/api/clubs');
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.clubs)) {
          setClubs(data.clubs);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (subTab === 'teams') {
      void fetchClubs();
    }
  }, [subTab]);

  const handleJoinClub = async (clubId: string) => {
    setClubNotice(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const resp = await fetch(`/api/clubs/${encodeURIComponent(clubId)}/join`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ visitorId }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.club) {
        await fetchClubs();
      } else {
        setClubNotice(data?.error || 'Could not update club membership.');
      }
    } catch {
      setClubNotice('Network error updating club membership.');
    }
  };

  const createTeam = async () => {
    if (!newTeamName.trim()) return;
    setClubNotice(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const resp = await fetch('/api/clubs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newTeamName.trim(),
          description: newTeamDesc.trim() || 'Community-organized Caissa chess club.',
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.club) {
        await fetchClubs();
        setNewTeamName('');
        setNewTeamDesc('');
        setClubNotice(`Founded "${data.club.name}" (+50 Club War pts)!`);
        return;
      }
    } catch {
      // fallback to local
    }

    const t: Team = {
      id: `team-${Date.now()}`,
      name: newTeamName.trim(),
      members: 1,
      location: 'Open Club',
      description: newTeamDesc.trim() || 'Community-organized Caissa chess team.',
      joined: true,
      leader: prefs.username,
    };
    setTeams((prev) => [t, ...prev]);
    setNewTeamName('');
    setNewTeamDesc('');
  };

  // ==================== FORUM & BLOG STATE ====================
  const [posts, setPosts] = useState<ForumPost[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_forum_v1');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_FORUM_POSTS;
  });
  const [postFilter, setPostFilter] = useState<'all' | 'blog' | 'forum'>('all');
  const [forumCategoryFilter, setForumCategoryFilter] = useState<string>('All');
  const [forumSearch, setForumSearch] = useState('');
  const [selectedPostId, setSelectedPostId] = useState<string>(INITIAL_FORUM_POSTS[0].id);
  const [replyText, setReplyText] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostBody, setNewPostBody] = useState('');
  const [newPostCategory, setNewPostCategory] = useState<ForumPost['category']>('General');
  const [showNewPost, setShowNewPost] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('caissa_forum_v1', JSON.stringify(posts));
    } catch {
      // ignore
    }
  }, [posts]);

  const filteredPosts = posts.filter((p) => {
    if (postFilter === 'blog' && !p.isBlog) return false;
    if (postFilter === 'forum' && p.isBlog) return false;
    if (forumCategoryFilter !== 'All' && p.category !== forumCategoryFilter) return false;
    const q = forumSearch.trim().toLowerCase();
    if (q && !p.title.toLowerCase().includes(q) && !p.body.toLowerCase().includes(q)) return false;
    return true;
  });
  const selectedPost = posts.find((p) => p.id === selectedPostId) || filteredPosts[0];

  const submitReply = () => {
    if (!selectedPost || !replyText.trim()) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === selectedPost.id
          ? {
              ...p,
              replies: [
                ...p.replies,
                {
                  id: `rep-${Date.now()}`,
                  author: prefs.username,
                  text: replyText.trim(),
                  createdAt: new Date().toISOString().slice(0, 10),
                },
              ],
            }
          : p
      )
    );
    setReplyText('');
  };

  const createPost = () => {
    if (!newPostTitle.trim() || !newPostBody.trim()) return;
    const p: ForumPost = {
      id: `post-${Date.now()}`,
      category: newPostCategory,
      title: newPostTitle.trim(),
      author: prefs.username,
      createdAt: new Date().toISOString().slice(0, 10),
      body: newPostBody.trim(),
      upvotes: 1,
      isBlog: newPostCategory === 'Blog',
      replies: [],
    };
    setPosts((prev) => [p, ...prev]);
    setSelectedPostId(p.id);
    setNewPostTitle('');
    setNewPostBody('');
    setShowNewPost(false);
  };

  const upvotePost = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, upvotes: (p.upvotes || 0) + 1 } : p))
    );
  };

  // ==================== BROADCASTS STUDIO (SSRF-SAFE SERVER + MULTI-BOARD GRID) ====================
  const [serverBroadcasts, setServerBroadcasts] = useState<ServerBroadcastEvent[]>([]);
  const [bcViewMode, setBcViewMode] = useState<'focus' | 'grid'>('focus');
  const [bcNewOpen, setBcNewOpen] = useState(false);
  const [bcNewTitle, setBcNewTitle] = useState('');
  const [bcNewPgnUrl, setBcNewPgnUrl] = useState('');
  const [bcNewPgn, setBcNewPgn] = useState('');
  const [bcNotice, setBcNotice] = useState<string | null>(null);
  const [broadcastEventIdx, setBroadcastEventIdx] = useState(0);
  const [broadcastBoardIdx, setBroadcastBoardIdx] = useState(0);
  const [broadcastPly, setBroadcastPly] = useState(0);
  const [broadcastFlipped, setBroadcastFlipped] = useState(false);

  const loadBroadcasts = async () => {
    try {
      const resp = await fetch('/api/broadcasts');
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.broadcasts)) setServerBroadcasts(data.broadcasts);
      }
    } catch {
      // fallback to bundled events
    }
  };

  useEffect(() => {
    if (subTab === 'broadcasts') void loadBroadcasts();
  }, [subTab]);

  const combinedBroadcastEvents: BroadcastEvent[] = useMemo(() => {
    const mappedServer: BroadcastEvent[] = serverBroadcasts.map((sb) => ({
      id: sb.id,
      name: sb.title,
      location: sb.pgnUrl ? 'Remote PGN Relay · Live' : 'Caissa Broadcast Studio',
      roundLabel: sb.lastSyncedAt ? `Synced ${sb.lastSyncedAt.slice(11, 16)} UTC` : 'Live',
      boards: sb.rounds.map((r) => ({
        id: r.id,
        white: `${r.whiteTitle ? `${r.whiteTitle} ` : ''}${r.white}${r.whiteFed ? ` [${r.whiteFed}]` : ''}`,
        whiteElo: r.whiteElo || 2700,
        black: `${r.blackTitle ? `${r.blackTitle} ` : ''}${r.black}${r.blackFed ? ` [${r.blackFed}]` : ''}`,
        blackElo: r.blackElo || 2700,
        result: r.result,
        pgn: r.pgn,
      })),
    }));
    return [...mappedServer, ...BROADCAST_EVENTS];
  }, [serverBroadcasts]);

  const activeBroadcastEvent =
    combinedBroadcastEvents[broadcastEventIdx] || combinedBroadcastEvents[0] || BROADCAST_EVENTS[0];
  const activeBroadcastBoard =
    activeBroadcastEvent.boards[broadcastBoardIdx] ||
    activeBroadcastEvent.boards[0] ||
    BROADCAST_EVENTS[0].boards[0];
  const parsedBroadcast = useMemo(
    () => parsePgn(activeBroadcastBoard.pgn),
    [activeBroadcastBoard.pgn]
  );

  useEffect(() => {
    setBroadcastPly(parsedBroadcast.moves.length);
  }, [parsedBroadcast]);

  const broadcastCurrentState = useMemo(() => {
    const fen =
      parsedBroadcast.fens[broadcastPly] ||
      parsedBroadcast.fens[parsedBroadcast.fens.length - 1];
    return parseFen(fen, 'standard');
  }, [parsedBroadcast, broadcastPly]);

  const broadcastEval = useMemo(
    () => evaluatePosition(broadcastCurrentState),
    [broadcastCurrentState]
  );

  const createBroadcast = async () => {
    if (!bcNewTitle.trim()) return;
    setBcNotice(null);
    try {
      const resp = await fetch('/api/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: bcNewTitle.trim(),
          pgnUrl: bcNewPgnUrl.trim() || undefined,
          pgn: bcNewPgn.trim() || undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBcNotice(data?.error || 'Could not create broadcast.');
        return;
      }
      await loadBroadcasts();
      setBroadcastEventIdx(0);
      setBroadcastBoardIdx(0);
      setBcNewTitle('');
      setBcNewPgnUrl('');
      setBcNewPgn('');
      setBcNewOpen(false);
      setBcNotice('Broadcast created & synced.');
    } catch {
      setBcNotice('Network error reaching broadcast server.');
    }
  };

  const syncBroadcast = async (id: string) => {
    setBcNotice(null);
    try {
      const resp = await fetch(`/api/broadcasts/${encodeURIComponent(id)}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBcNotice(data?.error || 'Sync failed.');
        return;
      }
      await loadBroadcasts();
      setBcNotice(`Synced round (${data?.rounds?.length || 0} boards).`);
    } catch {
      setBcNotice('Sync failed.');
    }
  };

  const [leaderCategory, setLeaderCategory] = useState<RatingCategory>('blitz');
  const [hideBots, setHideBots] = useState<boolean>(true);
  const [playerSearch, setPlayerSearch] = useState('');
  const [coachSearch, setCoachSearch] = useState('');
  const [coachLang, setCoachLang] = useState('All');
  const [coachMaxRate, setCoachMaxRate] = useState<number>(3000);
  const [coachMinFide, setCoachMinFide] = useState<number>(2000);
  const [serverPlayers, setServerPlayers] = useState<
    { id: string; username: string; rating: number; isBot?: boolean; isYou?: boolean; source?: string }[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    const fetchLeaderboard = () => {
      const params = new URLSearchParams({
        category: leaderCategory,
      });
      if (!hideBots) {
        params.set('includeBots', '1');
      }
      if (!authToken && visitorId) {
        params.set('visitorId', visitorId);
      }
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      fetch(`/api/leaderboard?${params.toString()}`, { headers })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              players?: {
                id: string;
                username: string;
                rating: number;
                isBot?: boolean;
                isYou?: boolean;
                source?: string;
              }[];
            } | null
          ) => {
            if (!cancelled && Array.isArray(data?.players)) {
              setServerPlayers(data.players);
            }
          }
        )
        .catch(() => {
          // Offline / static fallback
        });
    };

    fetchLeaderboard();
    window.addEventListener('caissa:leaderboard-updated', fetchLeaderboard);
    return () => {
      cancelled = true;
      window.removeEventListener('caissa:leaderboard-updated', fetchLeaderboard);
    };
  }, [
    leaderCategory,
    hideBots,
    authToken,
    authUser?.id,
    authUser?.username,
    visitorId,
    prefs.isBot,
    userRatings?.bullet,
    userRatings?.blitz,
    userRatings?.rapid,
    userRatings?.classical,
    userRatings?.chess960,
  ]);

  const isUserBot = isBotAccount({
    name: authUser ? authUser.username : '',
    isBot: Boolean(prefs.isBot || authUser?.isBot),
  });

  const leaderboardRows = useMemo(() => {
    const userScore = (userRatings ? userRatings[leaderCategory] : undefined) ?? 1620;

    const entries: {
      name: string;
      title: string;
      rating: number;
      country: string;
      isBot: boolean;
      isUser: boolean;
      isGuest: boolean;
    }[] = serverPlayers.map((u) => {
      const bot = isBotAccount({ username: u.username, isBot: u.isBot });
      const isCurrentUser = Boolean(
        u.isYou ||
          (authUser &&
            u.source === 'account' &&
            u.username.toLowerCase() === authUser.username.toLowerCase())
      );
      const isGuest = u.source === 'visitor' || (!authUser && isCurrentUser);
      const displayName = isGuest ? 'Anonymous' : u.username;
      return {
        name: displayName,
        title: bot ? 'BOT' : '',
        rating: isCurrentUser ? userScore : u.rating,
        country: isCurrentUser ? 'YOU' : isGuest ? 'ANON' : 'CAISSA',
        isBot: bot,
        isUser: isCurrentUser,
        isGuest,
      };
    });

    const hasCurrentUser = entries.some((e) => e.isUser);
    if (!hasCurrentUser) {
      const isGuestUser = !authUser;
      entries.push({
        name: effectiveUsername,
        title: isUserBot ? 'BOT' : '',
        rating: userScore,
        country: 'YOU',
        isBot: isUserBot,
        isUser: true,
        isGuest: isGuestUser,
      });
    }

    const q = playerSearch.trim().toLowerCase();
    return entries
      .filter((e) => !hideBots || !isBotAccount(e))
      .sort((a, b) => b.rating - a.rating)
      .filter(
        (e) =>
          !q ||
          e.name.toLowerCase().includes(q) ||
          e.country.toLowerCase().includes(q) ||
          (e.isGuest && 'guest'.includes(q))
      );
  }, [
    leaderCategory,
    hideBots,
    authUser,
    visitorId,
    effectiveUsername,
    isUserBot,
    userRatings,
    playerSearch,
    serverPlayers,
  ]);

  const handleExportAllGamesPgn = () => {
    if (games.length === 0) return;
    const bundle = games.map((g) => g.pgn).join('\n\n');
    const blob = new Blob([bundle], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${effectiveUsername}-all-games-${new Date().toISOString().slice(0, 10)}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const userWdlStats = useMemo(() => {
    let w = 0;
    let d = 0;
    let l = 0;
    for (const g of games) {
      if (g.result === '1/2-1/2') d += 1;
      else if (g.userColor === 'w') g.result === '1-0' ? w++ : l++;
      else if (g.userColor === 'b') g.result === '0-1' ? w++ : l++;
      else w += 1;
    }
    const total = Math.max(1, w + d + l);
    return { w, d, l, total };
  }, [games]);

  // ==================== FRIENDS, MESSAGING (/api/messages) & BLOCKS (/api/blocks) ====================
  const [friends, setFriends] = useState<Friend[]>(INITIAL_FRIENDS);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [activeFriendId, setActiveFriendId] = useState<string>(INITIAL_FRIENDS[0].id);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [challengeVariant, setChallengeVariant] = useState<ChessVariant>('standard');
  const [dmNotice, setDmNotice] = useState<string | null>(null);

  const visibleFriends = friends.filter((f) => !blockedUsers.includes(f.name.toLowerCase()));
  const activeFriend = visibleFriends.find((f) => f.id === activeFriendId) || visibleFriends[0] || friends[0];
  const friendMessages = messages.filter((m) => m.friendId === activeFriend.id);

  const dmHeaders = useMemo<Record<string, string>>(
    () => ({
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : { 'x-caissa-username': prefs.username }),
    }),
    [authToken, prefs.username]
  );

  useEffect(() => {
    if (subTab !== 'friends') return;
    fetch('/api/blocks', { headers: dmHeaders })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.blocked)) setBlockedUsers(d.blocked);
      })
      .catch(() => {});
  }, [subTab, dmHeaders]);

  useEffect(() => {
    if (subTab !== 'friends' || !activeFriend) return;
    fetch(`/api/messages?with=${encodeURIComponent(activeFriend.name)}`, { headers: dmHeaders })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.messages)) {
          const mapped: DirectMessage[] = (d.messages as ServerDmMessage[]).map((sm) => ({
            id: sm.id,
            friendId: activeFriend.id,
            sender: sm.fromUser.toLowerCase() === prefs.username.toLowerCase() ? 'me' : 'them',
            text: sm.body,
            timestamp: sm.createdAt.slice(11, 16),
          }));
          setMessages((prev) => {
            const others = prev.filter((m) => m.friendId !== activeFriend.id);
            return [...others, ...mapped];
          });
        }
      })
      .catch(() => {});
  }, [subTab, activeFriend?.id, activeFriend?.name, dmHeaders, prefs.username]);

  const toggleBlockFriend = async (username: string, action: 'block' | 'unblock') => {
    try {
      const resp = await fetch('/api/blocks', {
        method: 'POST',
        headers: dmHeaders,
        body: JSON.stringify({ username, action }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && Array.isArray(data?.blocked)) {
        setBlockedUsers(data.blocked);
        setDmNotice(action === 'block' ? `Blocked ${username}.` : `Unblocked ${username}.`);
      }
    } catch {
      setDmNotice('Unable to update block list.');
    }
  };

  const rivalryRecord = useMemo(() => {
    const targetLower = activeFriend.name.toLowerCase();
    let wins = 0;
    let draws = 0;
    let losses = 0;
    for (const g of games) {
      const wMatch = g.white.toLowerCase() === targetLower;
      const bMatch = g.black.toLowerCase() === targetLower;
      if (!wMatch && !bMatch) continue;
      if (g.result === '1/2-1/2') {
        draws++;
      } else if ((wMatch && g.result === '0-1') || (bMatch && g.result === '1-0')) {
        wins++;
      } else {
        losses++;
      }
    }
    const localGames = wins + draws + losses;
    return {
      wins,
      draws,
      losses,
      localGames,
      trailing: losses > wins,
    };
  }, [games, activeFriend.name]);

  const openCoachMessage = (coach: CoachListing) => {
    const existing = friends.find((f) => f.id === coach.id);
    if (!existing) {
      setFriends((prev) => [
        {
          id: coach.id,
          name: coach.name,
          rating: coach.fide,
          title: coach.title,
          online: true,
          bio: `${coach.specialty} · ${coach.rate}`,
        },
        ...prev,
      ]);
      setMessages((prev) => [
        ...prev,
        {
          id: `dm-coach-${Date.now()}`,
          friendId: coach.id,
          sender: 'them',
          text: `Hello ${prefs.username}! Feel free to share a game or ask about ${coach.specialty}.`,
          timestamp: new Date().toTimeString().slice(0, 5),
        },
      ]);
    }
    setActiveFriendId(coach.id);
    setSubTab('friends');
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || prefs.kidMode) return;
    const text = chatInput.trim();
    setChatInput('');
    setDmNotice(null);
    try {
      const resp = await fetch('/api/messages', {
        method: 'POST',
        headers: dmHeaders,
        body: JSON.stringify({ toUser: activeFriend.name, body: text }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setDmNotice(data?.error || 'Could not send message.');
        return;
      }
      const msg: DirectMessage = {
        id: data?.message?.id || `dm-${Date.now()}`,
        friendId: activeFriend.id,
        sender: 'me',
        text,
        timestamp: new Date().toTimeString().slice(0, 5),
      };
      setMessages((prev) => [...prev, msg]);
    } catch {
      const msg: DirectMessage = {
        id: `dm-${Date.now()}`,
        friendId: activeFriend.id,
        sender: 'me',
        text,
        timestamp: new Date().toTimeString().slice(0, 5),
      };
      setMessages((prev) => [...prev, msg]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg overflow-x-auto">
          {([
            ['tv', 'Live TV', Tv],
            ['goals', 'Daily Goals', Target],
            ['streamers', 'Streamers', Radio],
            ['broadcasts', 'Broadcasts', Globe],
            ['players', 'Players & Ranks', Award],
            ['coaches', 'Coaches', GraduationCap],
            ['teams', 'Teams', Users],
            ['forum', 'Blog & Forum', Newspaper],
            ['friends', 'Friends & Messaging', MessageSquare],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== COMMUNITY DAILY GOALS VISUALIZATION ==================== */}
      <section
        aria-label="Community Daily Goals Visualization"
        className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                Daily Goals &amp; Milestone Progress
              </h2>
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {dailyGoalStats.completedCount}/{dailyGoalStats.totalCount} Milestones · {dailyGoalStats.overallPct}%
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {dailyGoalStats.bonusUnlocked
                ? `All daily milestones complete for ${resolvedProgression.questsDate}! +${DAILY_ALL_GOALS_BONUS_XP} Bonus XP claimed.`
                : `Finish all ${dailyGoalStats.totalCount} community milestones today to earn +${DAILY_ALL_GOALS_BONUS_XP} Bonus XP & Streak Shields.`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-mono flex items-center gap-2">
              <span className="font-bold text-stone-900 dark:text-zinc-100">
                Lv.{dailyGoalStats.level}
              </span>
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {resolvedProgression.coins}
              </span>
            </div>
            {subTab !== 'goals' && (
              <button
                type="button"
                onClick={() => setSubTab('goals')}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-700 dark:text-zinc-200 cursor-pointer"
              >
                Detailed View
              </button>
            )}
            {onOpenRewards && (
              <button
                type="button"
                onClick={onOpenRewards}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                Rewards
              </button>
            )}
          </div>
        </div>

        {/* Overall Daily Milestone Completion Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 dark:text-zinc-400">
            <span>Overall Daily Completion</span>
            <span className="font-semibold text-stone-800 dark:text-zinc-200">
              {dailyGoalStats.overallPct}% ({dailyGoalStats.completedCount} of {dailyGoalStats.totalCount} complete)
            </span>
          </div>
          <div
            className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden flex border border-stone-200/80 dark:border-zinc-700/80"
            role="progressbar"
            aria-valuenow={dailyGoalStats.overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall Daily Goals Progress"
          >
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-500"
              style={{ width: `${dailyGoalStats.overallPct}%` }}
            />
          </div>
        </div>

        {/* Visual Milestone Bars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {dailyGoalStats.quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
            const done = q.claimed || q.progress >= q.target;
            const actionLabel =
              q.id === 'q-puzzles'
                ? 'Solve'
                : q.id === 'q-analyze'
                ? 'Analyze'
                : 'Play';

            return (
              <div
                key={q.id}
                className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                  done
                    ? 'border-emerald-500/60 bg-emerald-50/50 dark:bg-emerald-950/25'
                    : 'border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : q.id === 'q-puzzles' ? (
                      <PuzzleIcon className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : q.id === 'q-analyze' ? (
                      <Microscope className="w-4 h-4 text-sky-500 shrink-0" />
                    ) : (
                      <Swords className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="text-xs font-bold text-stone-900 dark:text-zinc-100 truncate">
                      {q.title}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-stone-700 dark:text-zinc-300 shrink-0 tabular-nums">
                    {q.progress}/{q.target}
                  </span>
                </div>

                <div className="space-y-1">
                  <div
                    className="h-2 w-full rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${q.title}: ${pct}%`}
                  >
                    <div
                      className={`h-full transition-all duration-500 ${
                        done
                          ? 'bg-emerald-500'
                          : pct > 0
                          ? 'bg-emerald-600'
                          : 'bg-stone-300 dark:bg-zinc-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                      {done ? `Completed (+${q.xpReward} XP)` : `+${q.xpReward} XP · ${pct}%`}
                    </span>
                    {!done && onNavigateGoal ? (
                      <button
                        type="button"
                        onClick={() => onNavigateGoal(q.id)}
                        className="font-semibold text-stone-700 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 underline underline-offset-2 cursor-pointer"
                      >
                        {actionLabel}
                      </button>
                    ) : q.shieldReward > 0 ? (
                      <span className="font-mono text-amber-600 dark:text-amber-400 flex items-center gap-0.5">
                        <Shield className="w-3 h-3" />+{q.shieldReward}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== EXPANDED DAILY GOALS TAB ==================== */}
      {subTab === 'goals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Daily Milestone Breakdown ({resolvedProgression.questsDate})
                </h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                  Every game played, puzzle solved, and game analyzed updates these milestone bars in real time.
                </p>
              </div>
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {dailyGoalStats.overallPct}% Complete
              </span>
            </div>

            <div className="space-y-4">
              {dailyGoalStats.quests.map((q) => {
                const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                const done = q.claimed || q.progress >= q.target;
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/70 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Flame className="w-5 h-5 text-amber-500 shrink-0" />
                        )}
                        <div>
                          <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                            {q.title}
                          </div>
                          <div className="text-xs text-stone-500 dark:text-zinc-400">
                            Reward: +{q.xpReward} XP
                            {q.shieldReward > 0 ? ` · +${q.shieldReward} Streak Shield` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold text-stone-900 dark:text-zinc-100 tabular-nums">
                          {q.progress} / {q.target} ({pct}%)
                        </span>
                        {!done && onNavigateGoal && (
                          <button
                            type="button"
                            onClick={() => onNavigateGoal(q.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            {q.id === 'q-puzzles'
                              ? 'Open Puzzles'
                              : q.id === 'q-analyze'
                              ? 'Open Analysis'
                              : 'Play Now'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-3 w-full rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          done ? 'bg-emerald-500' : 'bg-gradient-to-r from-emerald-600 to-teal-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  Player Level &amp; Daily Bonus
                </h3>
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Lv.{dailyGoalStats.level}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-stone-500 dark:text-zinc-400 font-mono">
                  <span>{resolvedProgression.xp} Total XP</span>
                  <span>
                    {dailyGoalStats.intoLevel}/{dailyGoalStats.needed} to Lv.{dailyGoalStats.level + 1}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all duration-500"
                    style={{ width: `${dailyGoalStats.levelPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                  <div className="text-stone-500 dark:text-zinc-400">Games Played</div>
                  <div className="font-mono text-base font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                    {resolvedProgression.gamesPlayed}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                  <div className="text-stone-500 dark:text-zinc-400">Puzzles Solved</div>
                  <div className="font-mono text-base font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                    {resolvedProgression.puzzlesSolved}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                  <div className="text-stone-500 dark:text-zinc-400">Games Won</div>
                  <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {resolvedProgression.gamesWon}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                  <div className="text-stone-500 dark:text-zinc-400">Streak Shields</div>
                  <div className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                    {resolvedProgression.streakShields}
                  </div>
                </div>
              </div>

              <div
                className={`p-3.5 rounded-lg border text-xs flex items-center gap-2.5 ${
                  dailyGoalStats.bonusUnlocked
                    ? 'border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-600 dark:text-zinc-400'
                }`}
              >
                <Gift className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {dailyGoalStats.bonusUnlocked
                    ? `All Goals Bonus Claimed: +${DAILY_ALL_GOALS_BONUS_XP} XP & +100 Coins!`
                    : `Complete every daily milestone to unlock +${DAILY_ALL_GOALS_BONUS_XP} Bonus XP and +100 Coins.`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STREAMERS DIRECTORY ==================== */}
      {subTab === 'streamers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Live Chess Streamers ({LIVE_STREAMERS.length} Online)
            </h2>
            {LIVE_STREAMERS.map((s, idx) => (
              <div
                key={s.id}
                className={`p-4 rounded-xl border transition-colors space-y-2 ${
                  idx === streamerIdx
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                    <span className="text-emerald-600 dark:text-emerald-400 mr-1.5">{s.title}</span>
                    {s.handle}
                    <span className="ml-1.5 font-mono text-xs font-normal text-stone-500">
                      ({s.rating})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-red-600 dark:text-red-400 font-semibold">
                    LIVE · {s.viewers.toLocaleString()} watching
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
                  {s.topic}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                    Playing {VARIANTS.find((v) => v.id === s.variant)?.name} vs {s.opponent}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStreamerIdx(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      idx === streamerIdx
                        ? 'bg-emerald-600 text-white'
                        : 'border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {idx === streamerIdx ? 'Watching' : 'Watch Stream'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-900 dark:text-zinc-100">
                {streamFlipped ? `${activeStreamer.title} ${activeStreamer.handle}` : activeStreamer.opponent}
              </span>
              <span className="font-mono text-red-600 dark:text-red-400 font-semibold tabular-nums">
                LIVE · {activeStreamer.viewers.toLocaleString()} viewers
              </span>
            </div>

            <div className="w-full max-w-[540px] flex items-stretch justify-center gap-2.5">
              <EvalBar evalCp={streamEval} flipped={streamFlipped} />
              <ChessBoard
                state={streamState}
                interactive={false}
                flipped={streamFlipped}
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                showCoordinates={prefs.showCoordinates}
                showLastMove={prefs.showLastMove ?? true}
                pieceScale={prefs.pieceScale || 'normal'}
                lastMove={
                  streamMoves.length > 0
                    ? {
                        from: streamMoves[streamMoves.length - 1].from,
                        to: streamMoves[streamMoves.length - 1].to,
                      }
                    : null
                }
              />
            </div>

            <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-900 dark:text-zinc-100">
                {streamFlipped ? activeStreamer.opponent : `${activeStreamer.title} ${activeStreamer.handle} (${activeStreamer.rating})`}
              </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStreamFlipped((f) => !f)}
                    className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    title="Flip Board"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={activeStreamer.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 font-medium flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {activeStreamer.platform}
                  </a>
                  <button
                    type="button"
                    onClick={() => onChallengeStart(activeStreamer.variant)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 font-medium"
                  >
                    Play Same Variant
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToAnalysis({
                        moves: streamMoves,
                        fens: streamFens,
                        variant: activeStreamer.variant,
                      })
                    }
                    className="px-3 py-1 rounded bg-emerald-600 text-white font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Microscope className="w-3.5 h-3.5" />
                    Open in Analysis
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* ==================== TOURNAMENT BROADCASTS STUDIO ==================== */}
      {subTab === 'broadcasts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-600" />
                Live Tournament Broadcast Studio
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Relay public PGN feeds or inspect SuperGM rounds in multi-board overview or focus mode.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setBcViewMode('focus')}
                  className={`px-2.5 py-1 rounded font-medium ${bcViewMode === 'focus' ? 'bg-white dark:bg-zinc-800 shadow-xs text-stone-900 dark:text-zinc-100' : 'text-stone-500'}`}
                >
                  Board Focus
                </button>
                <button
                  type="button"
                  onClick={() => setBcViewMode('grid')}
                  className={`px-2.5 py-1 rounded font-medium flex items-center gap-1 ${bcViewMode === 'grid' ? 'bg-white dark:bg-zinc-800 shadow-xs text-stone-900 dark:text-zinc-100' : 'text-stone-500'}`}
                >
                  <Grid className="w-3 h-3" />
                  Multi-Board Grid
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBcNewOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Relay
              </button>
            </div>
          </div>

          {bcNotice && (
            <div className="px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
              {bcNotice}
            </div>
          )}

          {bcNewOpen && (
            <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={bcNewTitle}
                  onChange={(e) => setBcNewTitle(e.target.value)}
                  placeholder="Broadcast Event Title (e.g. Grand Swiss Round 4)..."
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <input
                  type="url"
                  value={bcNewPgnUrl}
                  onChange={(e) => setBcNewPgnUrl(e.target.value)}
                  placeholder="Public HTTPS PGN feed URL (optional)..."
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono"
                />
              </div>
              <textarea
                rows={3}
                value={bcNewPgn}
                onChange={(e) => setBcNewPgn(e.target.value)}
                placeholder="Or paste multi-game PGN text directly..."
                className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBcNewOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void createBroadcast()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                >
                  Publish Broadcast
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="space-y-2">
                {combinedBroadcastEvents.map((ev, idx) => (
                  <div
                    key={ev.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      idx === broadcastEventIdx
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setBroadcastEventIdx(idx);
                        setBroadcastBoardIdx(0);
                      }}
                      className="w-full text-left"
                    >
                      <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        {ev.name}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                        {ev.roundLabel} · {ev.location}
                      </div>
                    </button>
                    {serverBroadcasts.some((sb) => sb.id === ev.id) && (
                      <button
                        type="button"
                        onClick={() => void syncBroadcast(ev.id)}
                        className="mt-2 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-medium flex items-center gap-1 hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Sync Round
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Featured Boards ({activeBroadcastEvent.roundLabel})
                </div>
                {activeBroadcastEvent.boards.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBroadcastBoardIdx(idx);
                      setBcViewMode('focus');
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      idx === broadcastBoardIdx
                        ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        {b.white} ({b.whiteElo})
                      </div>
                      <div className="text-stone-600 dark:text-zinc-400 truncate">
                        {b.black} ({b.blackElo})
                      </div>
                    </div>
                    <span className="font-mono font-bold text-stone-800 dark:text-zinc-200 shrink-0 tabular-nums">
                      {b.result}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8">
              {bcViewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeBroadcastEvent.boards.map((b, idx) => {
                    const parsed = parsePgn(b.pgn);
                    const lastFen = parsed.fens[parsed.fens.length - 1];
                    const st = parseFen(lastFen, 'standard');
                    return (
                      <div
                        key={b.id}
                        className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className="truncate">{b.black} ({b.blackElo})</span>
                          <span className="font-mono text-emerald-600">{b.result}</span>
                        </div>
                        <ChessBoard
                          state={st}
                          interactive={false}
                          boardTheme={prefs.boardTheme}
                          pieceSet={prefs.pieceSet}
                          showCoordinates={false}
                          maxWidthClass="max-w-[260px]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{b.white} ({b.whiteElo})</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setBroadcastBoardIdx(idx);
                                setBcViewMode('focus');
                              }}
                              className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 font-medium"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSendToAnalysis({ moves: parsed.moves, fens: parsed.fens, variant: 'standard' })
                              }
                              className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold"
                            >
                              Analyze
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-full max-w-[560px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
                    <span className="font-semibold text-stone-900 dark:text-zinc-100">
                      {broadcastFlipped
                        ? `${activeBroadcastBoard.white} (${activeBroadcastBoard.whiteElo})`
                        : `${activeBroadcastBoard.black} (${activeBroadcastBoard.blackElo})`}
                    </span>
                    <span className="font-mono text-stone-500 dark:text-zinc-400">
                      {activeBroadcastEvent.name}
                    </span>
                  </div>

                  <div className="w-full max-w-[560px] flex items-stretch justify-center gap-2.5">
                    <EvalBar evalCp={broadcastEval} flipped={broadcastFlipped} />
                    <ChessBoard
                      state={broadcastCurrentState}
                      interactive={false}
                      flipped={broadcastFlipped}
                      boardTheme={prefs.boardTheme}
                      pieceSet={prefs.pieceSet}
                      showCoordinates={prefs.showCoordinates}
                      lastMove={
                        broadcastPly > 0 && parsedBroadcast.moves[broadcastPly - 1]
                          ? {
                              from: parsedBroadcast.moves[broadcastPly - 1].from,
                              to: parsedBroadcast.moves[broadcastPly - 1].to,
                            }
                          : null
                      }
                    />
                  </div>

                  <div className="w-full max-w-[560px] flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
                    <span className="font-semibold text-stone-900 dark:text-zinc-100">
                      {broadcastFlipped
                        ? `${activeBroadcastBoard.black} (${activeBroadcastBoard.blackElo})`
                        : `${activeBroadcastBoard.white} (${activeBroadcastBoard.whiteElo})`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBroadcastFlipped((f) => !f)}
                        className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300"
                        title="Flip Board"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBroadcastPly((p) => Math.max(0, p - 1))}
                        disabled={broadcastPly === 0}
                        className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 disabled:opacity-30"
                        title="Previous move"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono tabular-nums px-1.5 text-stone-600 dark:text-zinc-300">
                        Ply {broadcastPly}/{parsedBroadcast.moves.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBroadcastPly((p) => Math.min(parsedBroadcast.moves.length, p + 1))
                        }
                        disabled={broadcastPly >= parsedBroadcast.moves.length}
                        className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 disabled:opacity-30"
                        title="Next move"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToAnalysis({
                            moves: parsedBroadcast.moves,
                            fens: parsedBroadcast.fens,
                            variant: 'standard',
                          })
                        }
                        className="ml-1 px-3 py-1 rounded bg-emerald-600 text-white font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Microscope className="w-3.5 h-3.5" />
                        Open in Analysis
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== LEADERBOARD & PLAYER PROFILE ==================== */}
      {subTab === 'players' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Top Players Leaderboard
              </h2>
              <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg text-xs overflow-x-auto">
                {(['bullet', 'blitz', 'rapid', 'classical', 'chess960'] as RatingCategory[]).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setLeaderCategory(cat)}
                      className={`px-2.5 py-1 rounded font-medium capitalize whitespace-nowrap shrink-0 ${
                        leaderCategory === cat
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                          : 'text-stone-500 dark:text-zinc-400'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search player handle or tag..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-medium text-stone-700 dark:text-zinc-200 cursor-pointer select-none whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={hideBots}
                  onChange={(e) => setHideBots(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-emerald-600 cursor-pointer"
                />
                <span>Hide Bots</span>
              </label>
            </div>

            <div className="text-[11px] text-stone-500 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                {hideBots
                  ? 'Human players only · Everyone worldwide except bots'
                  : 'Showing all accounts · Unchecked Hide Bots'}
              </span>
              <span className="font-mono tabular-nums font-medium text-stone-600 dark:text-zinc-300">
                {leaderboardRows.length.toLocaleString()}{' '}
                {leaderboardRows.length === 1 ? 'player' : 'players'} · Unlimited
              </span>
            </div>

            {isUserBot && hideBots && (
              <div className="px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
                Your account (<span className="font-mono font-semibold">{effectiveUsername}</span>) is flagged as a BOT and is hidden while Hide Bots is enabled.
              </div>
            )}

            <div className="divide-y divide-stone-100 dark:divide-zinc-800 max-h-[480px] overflow-y-auto thin-scroll pr-1">
              {leaderboardRows.length === 0 ? (
                <div className="py-6 text-center text-xs text-stone-500 dark:text-zinc-400">
                  No human players on the leaderboard yet.
                </div>
              ) : (
                leaderboardRows.map((row, idx) => (
                  <div
                    key={`${row.name}-${idx}`}
                    className={`py-2.5 px-2.5 rounded flex items-center justify-between text-xs ${
                      row.isUser
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono tabular-nums text-stone-400 w-7 shrink-0">
                        #{idx + 1}
                      </span>
                      {row.isGuest && (
                        <User
                          className="w-3.5 h-3.5 text-stone-400 dark:text-zinc-500 shrink-0"
                          aria-label="Unregistered guest player"
                        />
                      )}
                      <span
                        className={`truncate ${
                          row.isGuest
                            ? 'text-stone-700 dark:text-zinc-300 italic'
                            : 'text-stone-900 dark:text-zinc-100'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.isGuest && (
                        <span
                          className="px-1.5 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-300 text-[10px] font-medium shrink-0"
                          title="Unregistered player without an account"
                        >
                          Guest
                        </span>
                      )}
                      {row.isBot && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-semibold shrink-0">
                          BOT
                        </span>
                      )}
                      {(!row.isGuest || row.isUser) && (
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            row.isUser
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-stone-400'
                          }`}
                        >
                          {row.country}
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100 shrink-0">
                      {row.rating}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* User Profile & SVG Rating Progression Graph */}
          <div className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                  <span>{effectiveUsername} · Player Profile</span>
                  {isUserBot && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold">
                      BOT
                    </span>
                  )}
                </h2>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  {games.length} total recorded games · {userWdlStats.w}W / {userWdlStats.d}D / {userWdlStats.l}L
                  {!authUser ? ' · Guest mode (listed as Anonymous)' : ''}
                  {isUserBot ? ' · Excluded from leaderboards' : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportAllGamesPgn}
                  disabled={games.length === 0}
                  className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
                  title="Download all your games as a PGN archive"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Games
                </button>
                <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {userRatings ? userRatings[leaderCategory] : 1620} Elo
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {(['bullet', 'blitz', 'rapid', 'classical', 'chess960'] as RatingCategory[]).map(
                (cat) => (
                  <div
                    key={cat}
                    className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      {cat}
                    </div>
                    <div className="text-sm font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100 mt-0.5">
                      {userRatings ? userRatings[cat] : 1620}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* W / D / L Distribution Bar */}
            <div className="space-y-1">
              <div className="text-xs font-medium text-stone-600 dark:text-zinc-400">
                Win / Draw / Loss Split
              </div>
              <div className="h-3 w-full rounded overflow-hidden flex border border-stone-200 dark:border-zinc-700">
                <div
                  style={{ width: `${(userWdlStats.w / userWdlStats.total) * 100}%` }}
                  className="bg-emerald-600"
                  title={`Wins: ${userWdlStats.w}`}
                />
                <div
                  style={{ width: `${(userWdlStats.d / userWdlStats.total) * 100}%` }}
                  className="bg-stone-400"
                  title={`Draws: ${userWdlStats.d}`}
                />
                <div
                  style={{ width: `${(userWdlStats.l / userWdlStats.total) * 100}%` }}
                  className="bg-red-500"
                  title={`Losses: ${userWdlStats.l}`}
                />
              </div>
            </div>

            {/* Rating Progression SVG Chart */}
            {(() => {
              const pts = (userRatings?.history || []).slice(-12);
              const vals = pts.length > 0 ? pts.map((p) => p.rating) : [1560, 1585, 1605, 1620];
              const minR = Math.min(...vals) - 25;
              const maxR = Math.max(...vals) + 25;
              const span = Math.max(10, maxR - minR);
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
                    <span>Rating Progression</span>
                    <span className="font-mono tabular-nums">
                      Range {Math.min(...vals)}–{Math.max(...vals)}
                    </span>
                  </div>
                  <div className="h-28 w-full rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 p-2">
                    <svg viewBox="0 0 240 80" className="w-full h-full" preserveAspectRatio="none">
                      <polyline
                        fill="none"
                        stroke="#059669"
                        strokeWidth="2.5"
                        points={vals
                          .map((r, i) => {
                            const x =
                              vals.length === 1 ? 120 : (i / (vals.length - 1)) * 224 + 8;
                            const y = 72 - ((r - minR) / span) * 62;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                    </svg>
                  </div>
                </div>
              );
            })()}

            {/* Activity Timeline */}
            <div className="border-t border-stone-200 dark:border-zinc-800 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Recent Activity Timeline
                </h3>
                <span className="text-[11px] font-mono tabular-nums text-stone-400">
                  Latest {Math.min(6, games.length)} games
                </span>
              </div>
              <div className="divide-y divide-stone-100 dark:divide-zinc-800/80 max-h-56 overflow-y-auto thin-scroll">
                {games.length === 0 ? (
                  <p className="text-xs text-stone-400 py-3">
                    Play a rated game or tournament match to populate your activity feed.
                  </p>
                ) : (
                  games.slice(0, 6).map((g) => {
                    const userWon =
                      (g.userColor === 'w' && g.result === '1-0') ||
                      (g.userColor === 'b' && g.result === '0-1');
                    const isDraw = g.result === '1/2-1/2';
                    return (
                      <div
                        key={g.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-stone-900 dark:text-zinc-100 truncate">
                            {g.white} vs {g.black}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                            {g.date} · {g.timeControl} ·{' '}
                            <span
                              className={
                                isDraw
                                  ? 'text-stone-500 font-semibold'
                                  : userWon
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : 'text-red-500 font-semibold'
                              }
                            >
                              {g.result} ({g.reason})
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSendToAnalysis({
                              moves: g.moves,
                              fens: g.fens,
                              variant: g.variant,
                            })
                          }
                          className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                        >
                          Analyze
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== COACHES DIRECTORY ==================== */}
      {subTab === 'coaches' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Titled Chess Coaches
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Filter FIDE-titled coaches by specialty or language and send a direct message.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={coachSearch}
                onChange={(e) => setCoachSearch(e.target.value)}
                placeholder="Search specialty or name..."
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
              />
              <select
                value={coachLang}
                onChange={(e) => setCoachLang(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
              >
                {['All', 'English', 'French', 'German', 'Hindi', 'Spanish'].map((lang) => (
                  <option key={lang} value={lang}>
                    {lang === 'All' ? 'All Languages' : lang}
                  </option>
                ))}
              </select>
              <select
                value={coachMaxRate}
                onChange={(e) => setCoachMaxRate(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-mono"
              >
                <option value={3000}>Any Rate</option>
                <option value={1500}>≤ ₹1,500/hr</option>
                <option value={2000}>≤ ₹2,000/hr</option>
              </select>
              <select
                value={coachMinFide}
                onChange={(e) => setCoachMinFide(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-mono"
              >
                <option value={2000}>All Ratings</option>
                <option value={2400}>2400+ FIDE</option>
                <option value={2500}>2500+ GM</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {COACHES.filter((c) => {
              const langOk = coachLang === 'All' || c.languages.includes(coachLang);
              const rateOk = c.rateNumericInr <= coachMaxRate;
              const fideOk = c.fide >= coachMinFide;
              const q = coachSearch.trim().toLowerCase();
              const qOk =
                !q ||
                c.name.toLowerCase().includes(q) ||
                c.specialty.toLowerCase().includes(q);
              return langOk && rateOk && fideOk && qOk;
            }).map((coach) => (
              <div
                key={coach.id}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                      <span className="text-emerald-600 dark:text-emerald-400 mr-1.5">
                        {coach.title}
                      </span>
                      {coach.name}
                    </h3>
                    <span className="font-mono text-xs font-semibold text-stone-700 dark:text-zinc-300 tabular-nums flex items-center gap-1.5">
                      <Star className="w-3 h-3 text-amber-500" />
                      {coach.ratingStars} · {coach.fide} FIDE · {coach.rate}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                    {coach.specialty} · {coach.languages.join(', ')}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">
                    {coach.bio}
                  </p>
                  {coach.reviews.map((rev, rIdx) => (
                    <div
                      key={rIdx}
                      className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-[11px] text-stone-600 dark:text-zinc-400"
                    >
                      <span className="font-semibold text-stone-800 dark:text-zinc-200">
                        “{rev.text}”
                      </span>{' '}
                      — {rev.author}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => openCoachMessage(coach)}
                  className="self-start px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Message Coach
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== LIVE TV ==================== */}
      {subTab === 'tv' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                  <Tv className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Live Human Arenas (Spectator TV)
                </h2>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Watch active 1v1 multiplayer games in real time and join spectator kibitz chat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void fetchLiveRooms()}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1 hover:bg-stone-50 dark:hover:bg-zinc-800"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLiveRooms ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
            {liveRooms.length === 0 ? (
              <div className="text-xs text-stone-500 dark:text-zinc-400 py-2">
                No live human multiplayer rooms are currently underway. Start a 1v1 Arena match in Play or watch featured studio channels below.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {liveRooms.map((room) => (
                  <div
                    key={room.roomId}
                    className="p-3.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 flex flex-col justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-[11px] text-stone-500">
                        <span>
                          {room.variant} · {room.timeControl}
                        </span>
                        <span>{room.spectatorCount} watching</span>
                      </div>
                      <div className="font-semibold text-stone-900 dark:text-zinc-100">
                        {room.whiteName} vs {room.blackName}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {room.moveCount} plies · {room.status}
                      </div>
                    </div>
                    {onSpectateLiveRoom && (
                      <button
                        type="button"
                        onClick={() => onSpectateLiveRoom(room.roomId)}
                        className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        Spectate Live
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2.5">
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Studio Showcase Channels
              </h2>
              {TV_CHANNELS.map((ch, idx) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelIdx(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    idx === channelIdx
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                    {ch.label}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                    {ch.white} vs {ch.black}
                  </div>
                </button>
              ))}
            </div>

          <div className="lg:col-span-8 flex flex-col items-center gap-3">
            <div className="w-full max-w-[560px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-900 dark:text-zinc-100">
                {tvFlipped ? activeChannel.white : activeChannel.black}
              </span>
              <span className="text-stone-500 dark:text-zinc-400 font-mono">
                {activeChannel.label} · Move {tvState.fullmoveNumber}
              </span>
            </div>

            <div className="w-full max-w-[560px] flex items-stretch justify-center gap-2.5">
              <EvalBar evalCp={tvEval} flipped={tvFlipped} />
              <ChessBoard
                state={tvState}
                interactive={false}
                flipped={tvFlipped}
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                showCoordinates={prefs.showCoordinates}
                lastMove={
                  tvMoves.length > 0
                    ? { from: tvMoves[tvMoves.length - 1].from, to: tvMoves[tvMoves.length - 1].to }
                    : null
                }
              />
            </div>

            <div className="w-full max-w-[560px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-900 dark:text-zinc-100">
                {tvFlipped ? activeChannel.black : activeChannel.white}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTvFlipped((f) => !f)}
                  className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300"
                  title="Flip Board"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToAnalysis({
                      moves: tvMoves,
                      fens: tvFens,
                      variant: activeChannel.variant,
                    })
                  }
                  className="px-3 py-1 rounded bg-emerald-600 text-white font-medium flex items-center gap-1"
                >
                  <Microscope className="w-3.5 h-3.5" />
                  Analyze Live Game
                </button>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* ==================== TEAMS & CLUB WARS ==================== */}
      {subTab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* Global Club Wars Leaderboard */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    Global Club Wars Leaderboard
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Join a persistent club to earn war points whenever you recruit members or compete.
                  </p>
                </div>
                <span className="text-xs font-mono text-stone-500">
                  {clubs.length} clubs
                </span>
              </div>

              {clubNotice && (
                <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
                  {clubNotice}
                </div>
              )}

              <div className="divide-y divide-stone-100 dark:divide-zinc-800">
                {clubs.map((club, idx) => {
                  const memberKey = authUser
                    ? authUser.username
                    : visitorId
                    ? `Guest-${visitorId.slice(-4)}`
                    : 'Anonymous';
                  const isMember = club.members.includes(memberKey);
                  return (
                    <div
                      key={club.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-stone-400 w-5">
                            #{idx + 1}
                          </span>
                          <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                            {club.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {club.totalScore} pts
                          </span>
                        </div>
                        <div className="text-xs text-stone-500 dark:text-zinc-400 pl-7">
                          {club.memberCount} members · Founded by {club.createdBy} · {club.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleJoinClub(club.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                          isMember
                            ? 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                            : 'border-emerald-600 bg-emerald-600 text-white'
                        }`}
                      >
                        {isMember ? 'Joined (Leave)' : 'Join Club War'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {teams.map((team) => (
              <div
                key={team.id}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-xl">
                  <div className="text-base font-bold text-stone-900 dark:text-zinc-100">
                    {team.name}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-400">
                    {team.members.toLocaleString()} members · {team.location} · Leader: {team.leader}
                  </div>
                  <p className="text-xs text-stone-600 dark:text-zinc-300 pt-1">
                    {team.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTeams((prev) =>
                      prev.map((t) =>
                        t.id === team.id
                          ? {
                              ...t,
                              joined: !t.joined,
                              members: t.joined ? t.members - 1 : t.members + 1,
                            }
                          : t
                      )
                    )
                  }
                  className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
                    team.joined
                      ? 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                      : 'border-emerald-600 bg-emerald-600 text-white'
                  }`}
                >
                  {team.joined ? 'Member (Leave)' : 'Join Team'}
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              Found New Club
            </h3>
            <input
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="Club name..."
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
            />
            <textarea
              rows={3}
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              placeholder="Club focus, weekly arenas, or description..."
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
            />
            <button
              type="button"
              onClick={() => void createTeam()}
              className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Found Club
            </button>
          </div>
        </div>
      )}

      {/* ==================== BLOG & FORUM ==================== */}
      {subTab === 'forum' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg text-xs">
                {(['all', 'blog', 'forum'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPostFilter(f)}
                    className={`px-2.5 py-1 rounded font-medium capitalize ${
                      postFilter === f
                        ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                        : 'text-stone-500'
                    }`}
                  >
                    {f === 'all' ? 'All' : f === 'blog' ? 'Blog' : 'Forum'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowNewPost((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                New Topic
              </button>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={forumSearch}
                  onChange={(e) => setForumSearch(e.target.value)}
                  placeholder="Search posts & blog..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <select
                value={forumCategoryFilter}
                onChange={(e) => setForumCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              >
                {['All', 'General', 'Game Analysis', 'Variants', 'Blog', 'Feedback', 'Off-Topic'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {showNewPost && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                    placeholder="Topic title..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                  />
                  <select
                    value={newPostCategory}
                    onChange={(e) => setNewPostCategory(e.target.value as ForumPost['category'])}
                    className="px-2 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                  >
                    {(['General', 'Game Analysis', 'Variants', 'Blog', 'Feedback', 'Off-Topic'] as ForumPost['category'][]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={4}
                  value={newPostBody}
                  onChange={(e) => setNewPostBody(e.target.value)}
                  placeholder="Write post... Supports **bold**, `code`, {fen:FEN}, and {study:Name}."
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={createPost}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                >
                  Publish Topic
                </button>
              </div>
            )}

            <div className="space-y-2">
              {filteredPosts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPostId(p.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    selectedPost?.id === p.id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
                    <span>{p.category} · {p.createdAt}</span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      ▲ {p.upvotes || 0}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100 mt-0.5">
                    {p.title}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                    By {p.author} · {p.replies.length} replies
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            {selectedPost && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-stone-500 dark:text-zinc-400">
                      {selectedPost.category} · Published {selectedPost.createdAt} · By {selectedPost.author}
                    </div>
                    <h2 className="font-display text-xl font-bold text-stone-900 dark:text-zinc-100 mt-1">
                      {selectedPost.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => upvotePost(selectedPost.id)}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold flex items-center gap-1.5 tabular-nums"
                  >
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                    {selectedPost.upvotes || 0} Upvote
                  </button>
                </div>
                <div className="text-sm text-stone-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {renderInlineTokens(selectedPost.body, prefs.boardTheme, prefs.pieceSet)}
                </div>

                <div className="border-t border-stone-200 dark:border-zinc-800 pt-4 space-y-3">
                  <h3 className="text-xs font-semibold text-stone-600 dark:text-zinc-400">
                    Replies ({selectedPost.replies.length})
                  </h3>
                  {selectedPost.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-100 dark:border-zinc-800 text-xs space-y-1"
                    >
                      <div className="font-semibold text-stone-900 dark:text-zinc-100">
                        {rep.author}{' '}
                        <span className="font-normal text-stone-400 ml-1">{rep.createdAt}</span>
                      </div>
                      <p className="text-stone-700 dark:text-zinc-300">{rep.text}</p>
                    </div>
                  ))}
                  {!prefs.kidMode && (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a reply..."
                        className="flex-1 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                      />
                      <button
                        type="button"
                        onClick={submitReply}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== FRIENDS, MESSAGING & BLOCKS ==================== */}
      {subTab === 'friends' && (
        prefs.kidMode ? (
          <div className="p-6 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center space-y-2 text-xs text-stone-500 dark:text-zinc-400">
            <Shield className="w-6 h-6 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">Kid Mode Active</div>
            <p>Direct messaging and friend chats are hidden while Kid Mode is enabled in Preferences.</p>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Friends & Clubmates ({visibleFriends.length})
            </h2>
            {visibleFriends.map((fr) => (
              <button
                key={fr.id}
                type="button"
                onClick={() => setActiveFriendId(fr.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  activeFriend.id === fr.id
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                    {fr.title ? `${fr.title} ` : ''}
                    {fr.name}
                  </span>
                  <span className="font-mono text-xs text-stone-500 dark:text-zinc-400">
                    {fr.rating}
                  </span>
                </div>
                <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                  {fr.online ? 'Online' : 'Offline'} · {fr.bio}
                </div>
              </button>
            ))}
            {blockedUsers.length > 0 && (
              <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-1.5 text-xs">
                <div className="text-[11px] font-semibold text-stone-400 uppercase">Blocked ({blockedUsers.length})</div>
                {blockedUsers.map((bu) => (
                  <div key={bu} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-900">
                    <span className="font-mono text-stone-600 dark:text-zinc-400">{bu}</span>
                    <button
                      type="button"
                      onClick={() => void toggleBlockFriend(bu, 'unblock')}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            {dmNotice && (
              <div className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 text-xs text-stone-700 dark:text-zinc-300">
                {dmNotice}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                  {activeFriend.name} ({activeFriend.rating})
                </h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400">{activeFriend.bio}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={challengeVariant}
                  onChange={(e) => setChallengeVariant(e.target.value as ChessVariant)}
                  className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs"
                >
                  {VARIANTS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onChallengeStart(challengeVariant)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Swords className="w-3.5 h-3.5" />
                  {rivalryRecord.trailing ? 'Revenge Rematch' : 'Send Challenge'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleBlockFriend(activeFriend.name, 'block')}
                  className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-1"
                  title="Block user"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Block
                </button>
              </div>
            </div>

            {/* Head-to-Head Rivalry Banner */}
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <div>
                  <div className="font-semibold text-stone-900 dark:text-zinc-100">
                    Head-to-Head Rivalry · You {rivalryRecord.wins} – {rivalryRecord.losses} {activeFriend.name}
                    {rivalryRecord.draws > 0 ? ` (${rivalryRecord.draws} draws)` : ''}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                    {rivalryRecord.localGames > 0
                      ? `${rivalryRecord.localGames} recorded game${rivalryRecord.localGames === 1 ? '' : 's'} in your match archive`
                      : 'No local games logged yet — start a match to begin tracking your rivalry score!'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChallengeStart(challengeVariant)}
                className="px-3 py-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-semibold hover:brightness-95 whitespace-nowrap shrink-0"
              >
                Revenge Rematch
              </button>
            </div>

            <div className="h-64 overflow-y-auto thin-scroll space-y-2 p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-100 dark:border-zinc-800">
              {friendMessages.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-8">
                  Start a conversation or send a match challenge to {activeFriend.name}.
                </p>
              ) : (
                friendMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[75%] px-3 py-2 rounded-xl text-xs ${
                        m.sender === 'me'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-stone-800 dark:text-zinc-200'
                      }`}
                    >
                      <div>{m.text}</div>
                      <div className="text-[10px] opacity-70 mt-0.5 text-right">{m.timestamp}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void sendChatMessage();
                }}
                placeholder={`Message ${activeFriend.name}...`}
                className="flex-1 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
              />
              <button
                type="button"
                onClick={() => void sendChatMessage()}
                className="px-4 py-2 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </div>
          </div>
        </div>
        )
      )}
    </div>
  );
};
