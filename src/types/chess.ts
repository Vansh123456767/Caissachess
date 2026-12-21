export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  color: PieceColor;
  type: PieceType;
  promoted?: boolean; // Used in Crazyhouse so captured promoted pieces revert to pawns
}

export type ChessVariant =
  | 'standard'
  | 'chess960'
  | 'kingOfTheHill'
  | 'threeCheck'
  | 'antichess'
  | 'atomic'
  | 'horde'
  | 'racingKings'
  | 'crazyhouse';

export interface VariantInfo {
  id: ChessVariant;
  name: string;
  shortDesc: string;
  rules: string;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
  // Chess960 rook files (0..7)
  wKingsideRookFile?: number;
  wQueensideRookFile?: number;
  bKingsideRookFile?: number;
  bQueensideRookFile?: number;
}

export interface CrazyhousePockets {
  w: Record<Exclude<PieceType, 'k'>, number>;
  b: Record<Exclude<PieceType, 'k'>, number>;
}

export interface BoardState {
  board: (Piece | null)[][]; // 8x8: row 0 = rank 8, row 7 = rank 1; col 0 = a, col 7 = h
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: [number, number] | null; // [row, col]
  halfmoveClock: number;
  fullmoveNumber: number;
  variant: ChessVariant;
  checksGiven: { w: number; b: number }; // For Three-check
  pockets: CrazyhousePockets; // For Crazyhouse
  kingStartFile?: number; // For Chess960
}

export interface Move {
  from: [number, number] | null; // null if Crazyhouse drop
  to: [number, number];
  piece: PieceType;
  color: PieceColor;
  captured?: PieceType;
  promotion?: PieceType;
  isEnPassant?: boolean;
  isCastle?: 'K' | 'Q';
  isDrop?: boolean;
  san?: string;
  uci?: string;
}

export type GameStatus =
  | 'ongoing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_50move'
  | 'draw_insufficient'
  | 'draw_agreement'
  | 'resigned'
  | 'timeout'
  | 'aborted'
  | 'variant_win';

export interface GameResult {
  status: GameStatus;
  winner: PieceColor | 'draw' | null;
  reason: string;
}

export interface AnalyzedMove {
  ply: number;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number; // centipawns from White's perspective
  evalAfter: number;
  bestMoveSan: string;
  bestMoveUci: string;
  cpLoss: number;
  classification: 'Brilliant' | 'Best' | 'Great' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder';
}

export type EngineSearchMode = 'standard' | 'grandmaster';

export interface GameRecord {
  id: string;
  white: string;
  black: string;
  whiteElo: number;
  blackElo: number;
  variant: ChessVariant;
  timeControl: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  date: string;
  moves: Move[];
  fens: string[];
  pgn: string;
  openingEco?: string;
  openingName?: string;
  userColor?: PieceColor;
  moveTimesMs?: number[];
  accuracy?: { w: number; b: number };
  acpl?: { w: number; b: number };
  analysis?: AnalyzedMove[];
}

export interface TournamentGameRecord {
  id: string;
  tournamentId: string;
  round?: number;
  white: string;
  black: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason?: string;
  variant: ChessVariant;
  timeControl: string;
  pgn: string;
  moveCount?: number;
  createdAt: string;
}

export interface ConditionalPremove {
  id: string;
  ifOpponentSan: string;
  thenMySan: string;
}

export interface CorrespondenceGame {
  id: string;
  opponent: string;
  opponentElo: number;
  userColor: PieceColor;
  variant: ChessVariant;
  daysPerMove: number;
  lastMoveAt: number;
  state: BoardState;
  moves: Move[];
  fens: string[];
  conditionals: ConditionalPremove[];
  status: GameResult | null;
}

export interface BoardAnnotation {
  arrows: { from: string; to: string; color: string }[];
  squares: { square: string; color: string }[];
}

export interface StudyLessonQuiz {
  enabled: boolean;
  prompt?: string;
  targetPly?: number;
  hint?: string;
  moveFeedback?: Record<string, string>; // uci -> feedback comment
}

export interface StudyChapter {
  id: string;
  title: string;
  initialFen: string;
  variant: ChessVariant;
  moves: Move[];
  fens: string[];
  comments: Record<number, string>; // ply -> text comment
  nags: Record<number, string>; // ply -> '!' | '?' | '!!' | '!?' | '?!' | '??' | '□' | '∞' | '±' | '∓' | '+=' | '=+' | 'N' | '⇆'
  annotations: Record<number, BoardAnnotation>; // ply -> drawings
  tree?: VariationNode;
  lessonQuiz?: StudyLessonQuiz;
  chapterKind?: 'lesson' | 'revision' | 'grand-revision';
  revisesChapterId?: string;
  revisesChapterNumber?: number;
  revisionMastered?: boolean;
}

export type StudyVisibility = 'public' | 'unlisted' | 'private';

export interface StudyCollaborator {
  username: string;
  role: 'contributor' | 'viewer';
  addedAt?: string;
}

export interface Study {
  id: string;
  title: string;
  author: string;
  description: string;
  updatedAt: number;
  visibility?: StudyVisibility;
  collaborators?: StudyCollaborator[];
  studyMode?: 'standard' | 'spaced-revision';
  revisionCycleCount?: number;
  chapters: StudyChapter[];
}

export interface Puzzle {
  id: string;
  title: string;
  rating: number;
  themes: string[];
  fen: string;
  solutionUci: string[]; // Alternating player move, opponent reply, player move...
  playerColor: PieceColor;
  source?: string; // e.g. 'Curated' or 'From Your Game'
  openingTag?: string;
  timeControlTag?: string;
  upvotes?: number;
  downvotes?: number;
}

export interface LessonStep {
  id: string;
  title: string;
  instruction: string;
  fen: string;
  targetSquares: string[]; // Squares to reach or capture
  solutionUci: string[];
  hint: string;
}

export interface LessonModule {
  id: string;
  category: 'Fundamentals' | 'Checkmates' | 'Tactics' | 'Special Rules';
  title: string;
  summary: string;
  steps: LessonStep[];
}

export interface TournamentPlayer {
  id: string;
  name: string;
  rating: number;
  score: number;
  streak: number;
  gamesPlayed: number;
  buchholz?: number;
  buchholzCut1?: number;
  sonnebornBerger?: number;
  team?: string;
  title?: ChessTitleBadge | string;
  isBot?: boolean;
  isUser?: boolean;
  hadBye?: boolean;
  opponents?: string[];
  results?: { oppId: string; oppRating: number; score: 0 | 0.5 | 1; berserk?: boolean }[];
}

export type PlanTier = 'free' | 'pro' | 'max';

export type PaymentMethod = 'upi' | 'netbanking' | 'card' | 'razorpay';

export interface DailyQuotaUsage {
  date: string;
  analysisUsed: number;
  puzzlesUsed: number;
}

export interface PaymentOrderInfo {
  orderId: string;
  orderToken: string;
  plan: Exclude<PlanTier, 'free'>;
  amountInr: number;
  currency: 'INR';
  provider: 'stripe' | 'razorpay' | 'sandbox';
  razorpayOrderId?: string;
  razorpayKeyId?: string;
  razorpayMode?: 'live' | 'test';
  checkoutUrl?: string;
}

export interface PaymentReceipt {
  receiptId: string;
  orderId: string;
  plan: Exclude<PlanTier, 'free'>;
  amountInr: number;
  currency: 'INR';
  method: PaymentMethod;
  methodLabel: string;
  status: 'paid';
  paidAt: string;
  razorpayPaymentId?: string;
}

export type ChessTitleBadge =
  | 'GM'
  | 'IM'
  | 'FM'
  | 'CM'
  | 'NM'
  | 'WGM'
  | 'WIM'
  | 'WFM'
  | 'LM';

export type SupporterFlairId =
  | 'none'
  | 'wings-emerald'
  | 'wings-gold'
  | 'patron-crown'
  | 'caissa-flame';

export interface AuthUser {
  id: string;
  username: string;
  rating: number;
  createdAt: string;
  plan?: PlanTier;
  quota?: DailyQuotaUsage;
  isBot?: boolean;
  title?: ChessTitleBadge;
  flair?: SupporterFlairId;
  fairPlayFlag?: boolean;
  fairPlayReason?: string;
  vacationUntil?: string | null;
}

export interface TournamentEntryConditions {
  minRating?: number;
  maxRating?: number;
  minGames?: number;
  requiredTeam?: string;
  minAccountAgeDays?: number;
}

export interface Tournament {
  id: string;
  name: string;
  format: 'arena' | 'swiss';
  isTeamBattle?: boolean;
  teamLeaderCountCap?: number; // Top 3 / 5 / 10 / 20 per team
  isMarathon?: boolean;
  isPrivate?: boolean;
  hasPassword?: boolean;
  chatLocked?: boolean;
  conditions?: TournamentEntryConditions;
  scheduleTag?: 'Titled' | 'Shield' | 'Marathon' | 'Daily' | 'Custom';
  variant: ChessVariant;
  timeControl: string;
  durationMinutes?: number; // Arena
  totalRounds?: number; // Swiss
  currentRound: number;
  status: 'upcoming' | 'active' | 'finished';
  players: TournamentPlayer[];
  joined: boolean;
  isOwner?: boolean;
  ownerId?: string;
  createdBy?: string;
}

export interface Team {
  id: string;
  name: string;
  members: number;
  location: string;
  description: string;
  joined: boolean;
  leader: string;
}

export interface ForumPost {
  id: string;
  category: 'General' | 'Game Analysis' | 'Variants' | 'Feedback' | 'Blog' | 'Off-Topic';
  title: string;
  author: string;
  createdAt: string;
  body: string;
  upvotes?: number;
  replies: { id: string; author: string; text: string; createdAt: string }[];
  isBlog?: boolean;
}

export interface Friend {
  id: string;
  name: string;
  rating: number;
  title?: string;
  online: boolean;
  status?: 'online' | 'playing' | 'study' | 'offline';
  bio: string;
}

export interface DirectMessage {
  id: string;
  friendId: string;
  sender: 'me' | 'them';
  text: string;
  timestamp: string;
}

export interface ServerDmMessage {
  id: string;
  fromUser: string;
  toUser: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
}

export interface NotificationItem {
  id: string;
  username: string;
  kind: 'dm' | 'challenge' | 'correspondence' | 'study' | 'tournament' | 'homework' | 'system';
  title: string;
  body: string;
  linkTab?: 'play' | 'analysis' | 'puzzles' | 'tournaments' | 'community';
  read: boolean;
  createdAt: string;
}

export type ThemeMode = 'light' | 'dark';
export type BoardThemeId =
  | 'green'
  | 'wood'
  | 'blue'
  | 'icy-sea'
  | 'walnut'
  | 'dark-wood'
  | 'burled-wood'
  | 'sky'
  | 'stone'
  | 'bases'
  | 'tournament'
  | 'eight-bit'
  | 'emerald'
  | 'marble'
  | 'glass'
  | 'graffiti'
  | 'light'
  | 'lolz'
  | 'metal'
  | 'neon'
  | 'midnight'
  | 'monochrome'
  | 'orange'
  | 'parchment'
  | 'purple'
  | 'red'
  | 'coral'
  | 'rosewood'
  | 'sand'
  | 'tan'
  | 'bubblegum'
  | 'checkers'
  | 'dash'
  | 'gold'
  | 'saddle';
export type PieceSetId =
  | 'imperial'
  | 'nature'
  | 'classic'
  | 'neo'
  | 'alpha'
  | 'minimal'
  | 'neon'
  | 'pixel'
  | 'marble'
  | 'obsidian';
export type BoardBorderId = 'classic' | 'gold-trim' | 'neon-glow';
export type AvatarFrameId = 'none' | 'emerald-crown' | 'amber-flame' | 'royal-gold' | 'cyber-pulse';
export type BgThemeId = 'chesscom' | 'clean' | 'warm-linen' | 'obsidian-grid' | 'forest-slate';
export type SoundThemeId = 'standard' | 'wood' | 'futuristic' | 'retro' | 'shogi';
export type MoveMethodId = 'both' | 'click' | 'drag';

export type RatingCategory =
  | 'ultrabullet'
  | 'bullet'
  | 'blitz'
  | 'rapid'
  | 'classical'
  | 'chess960'
  | 'crazyhouse'
  | 'atomic'
  | 'antichess'
  | 'horde'
  | 'kingOfTheHill'
  | 'threeCheck'
  | 'racingKings';

export interface Glicko2RatingEntry {
  r: number;
  rd: number;
  vol: number;
  games?: number;
  peak?: number;
  peakDate?: string;
}

export interface UserRatings {
  ultrabullet?: number;
  bullet: number;
  blitz: number;
  rapid: number;
  classical: number;
  chess960: number;
  crazyhouse?: number;
  atomic?: number;
  antichess?: number;
  horde?: number;
  kingOfTheHill?: number;
  threeCheck?: number;
  racingKings?: number;
  glicko?: Partial<Record<RatingCategory, Glicko2RatingEntry>>;
  history: { date: string; category: RatingCategory; rating: number }[];
}

export interface LiveGameSummary {
  roomId: string;
  variant: ChessVariant;
  timeControl: string;
  whiteName: string;
  whiteIsGuest: boolean;
  blackName: string;
  blackIsGuest: boolean;
  fen: string;
  moveCount: number;
  spectatorCount: number;
  status: 'waiting' | 'active' | 'finished';
}

export interface ClubInfo {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  memberCount: number;
  members: string[];
  totalScore: number;
}

export interface HallOfFameEntry {
  id: string;
  tournamentId: string;
  tournamentName: string;
  format: 'arena' | 'swiss' | 'knockout';
  completedAt: string;
  podium: { rank: 1 | 2 | 3; name: string; isGuest?: boolean; score: number }[];
}

export type LanguageCode =
  | 'en' | 'es' | 'fr' | 'de' | 'pt' | 'it' | 'ru' | 'ja' | 'zh' | 'hi'
  | 'ar' | 'pl' | 'nl' | 'tr' | 'ko' | 'sv' | 'no' | 'cs' | 'uk' | 'el';

export type BlindfoldMode = 'none' | 'w' | 'b' | 'all' | 'progressive';
export type CastlingStyle = 'king2' | 'rook' | 'both';
export type AutoDrawClaimPolicy = 'always' | 'under30' | 'manual';
export type TenthsDisplayPolicy = 'always' | 'under10' | 'never';
export type TakebackPolicy = 'never' | 'casual' | 'always';
export type AutoRematchPolicy = 'manual' | 'casual' | 'always';
export type InsightsPrivacy = 'public' | 'friends' | 'private';
export type EngineBackendId = 'built-in' | 'stockfish-wasm' | 'fairy-variant';

export interface VariationNode {
  id: string;
  ply: number;
  san: string;
  uci: string;
  fen: string;
  comment?: string;
  nag?: string;
  clk?: string;
  evalCp?: number;
  children: VariationNode[];
}

export interface EngineLinePv {
  multipv: number;
  scoreCp: number;
  mate?: number;
  pvSan: string[];
  pvUci: string[];
  depth: number;
  nodes: number;
}

export interface BroadcastBoard {
  id: string;
  round: number;
  white: string;
  whiteTitle?: string;
  whiteFed?: string;
  whiteElo?: number;
  black: string;
  blackTitle?: string;
  blackFed?: string;
  blackElo?: number;
  result: string;
  evalCp: number;
  fen: string;
  pgn: string;
  lastMoveSan?: string;
}

export interface BroadcastEvent {
  id: string;
  title: string;
  slug?: string;
  pgnUrl?: string;
  status: 'live' | 'upcoming' | 'finished';
  lastSyncedAt?: string;
  rounds: BroadcastBoard[];
}

export interface HomeworkAssignment {
  id: string;
  coach: string;
  student: string;
  title: string;
  themeOrStudyId: string;
  targetCount: number;
  completedCount: number;
  completedIds: string[];
  createdAt: string;
}

export interface ApiTokenRecord {
  id: string;
  label: string;
  prefix: string;
  scopes: string[];
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface CustomBoardColors {
  light: string;
  dark: string;
}

export interface UserPreferences {
  theme: ThemeMode;
  boardTheme: BoardThemeId;
  customBoardColors?: CustomBoardColors | null;
  pieceSet: PieceSetId;
  bgTheme: BgThemeId;
  language: LanguageCode;
  soundEnabled: boolean;
  soundTheme?: SoundThemeId;
  voiceEnabled?: boolean;
  showCoordinates: boolean;
  highlightLegalMoves: boolean;
  showLastMove?: boolean;
  blindfoldPieces?: boolean;
  blindfoldMode?: BlindfoldMode;
  pieceScale?: 'normal' | 'large';
  boardPxSize?: number;
  board3d?: boolean;
  castlingStyle?: CastlingStyle;
  autoDrawClaim?: AutoDrawClaimPolicy;
  lowTimeAlertSec?: 10 | 15 | 20 | 30;
  tenthsDisplay?: TenthsDisplayPolicy;
  takebackPolicy?: TakebackPolicy;
  autoRematch?: AutoRematchPolicy;
  autoQueen?: boolean;
  confirmMove?: boolean;
  premoveEnabled?: boolean;
  boardFx?: boolean;
  focusMusic?: boolean;
  keyboardCursor?: boolean;
  voiceControl?: boolean;
  progressiveBlindfold?: boolean;
  screenReaderMode?: boolean;
  kidMode?: boolean;
  insightsPrivacy?: InsightsPrivacy;
  titleBadge?: ChessTitleBadge | '';
  supporterFlair?: SupporterFlairId;
  vacationUntil?: string | null;
  engineMultiPv?: number;
  engineThreads?: number;
  engineHashMb?: number;
  engineBackend?: EngineBackendId;
  sanKeyboardInput?: boolean;
  boardBorder?: BoardBorderId;
  equippedFrame?: AvatarFrameId;
  moveMethod?: MoveMethodId;
  showRatings?: boolean;
  hapticsEnabled?: boolean;
  isBot?: boolean;
  username: string;
}


