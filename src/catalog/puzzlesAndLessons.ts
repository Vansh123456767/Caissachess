import type { ForumPost, Friend, LessonModule, Team } from '../types/chess';
export {
  CURATED_PUZZLES,
  getPuzzleDifficulty,
  type PuzzleDifficulty,
  type PuzzleSortOrder,
} from './puzzleCatalog';

export const CHESS_LESSONS: LessonModule[] = [
  {
    id: 'lesson-fundamentals',
    category: 'Fundamentals',
    title: 'Piece Activity & Center Control',
    summary: 'Claim the center and coordinate your pieces efficiently in the opening.',
    steps: [
      {
        id: 'step-center-1',
        title: 'Occupy the Center',
        instruction:
          'Push your king pawn two squares to seize e4 and open lines for your queen and bishop.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        targetSquares: ['e4'],
        solutionUci: ['e2e4'],
        hint: 'Move the e2 pawn to e4.',
      },
      {
        id: 'step-dev-1',
        title: 'Develop Knights Before Bishops',
        instruction: 'Develop your kingside knight toward the center and prepare castling.',
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
        targetSquares: ['f3'],
        solutionUci: ['g1f3'],
        hint: 'Develop the g1 knight to f3, attacking e5.',
      },
    ],
  },
  {
    id: 'lesson-checkmates',
    category: 'Checkmates',
    title: 'Essential Checkmate Patterns',
    summary: 'Master back-rank, ladder, and battery mates.',
    steps: [
      {
        id: 'step-mate-backrank',
        title: 'Back Rank Mate',
        instruction:
          'Deliver checkmate along the 8th rank while Black’s pawns trap their own king.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        targetSquares: ['d8'],
        solutionUci: ['d1d8'],
        hint: 'Bring the rook to d8.',
      },
      {
        id: 'step-mate-queen',
        title: 'Queen & King Helper Mate',
        instruction: 'With your king guarding g7, finish the game with a single queen move.',
        fen: '7k/8/5K2/8/8/8/6Q1/8 w - - 0 1',
        targetSquares: ['g7'],
        solutionUci: ['g2g7'],
        hint: 'Place the queen directly in front of the Black king on g7.',
      },
    ],
  },
  {
    id: 'lesson-tactics',
    category: 'Tactics',
    title: 'Forks, Pins & Deflections',
    summary: 'Spot double attacks and overloaded defenders in tactical positions.',
    steps: [
      {
        id: 'step-tactic-fork',
        title: 'Knight Royal Fork',
        instruction: 'Give check on c7 while simultaneously attacking Black’s corner rook.',
        fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
        targetSquares: ['c7'],
        solutionUci: ['d5c7'],
        hint: 'Jump the knight from d5 to c7.',
      },
      {
        id: 'step-tactic-pin',
        title: 'Pinning the Queen',
        instruction: 'Use your rook to pin the Black queen to her king along the e-file.',
        fen: '4k3/4q3/8/8/8/8/1R6/4K3 w - - 0 1',
        targetSquares: ['e2'],
        solutionUci: ['b2e2'],
        hint: 'Slide the rook from b2 to e2.',
      },
    ],
  },
  {
    id: 'lesson-special',
    category: 'Special Rules',
    title: 'Castling, En Passant & Promotion',
    summary: 'Execute special chess rules accurately at the right moment.',
    steps: [
      {
        id: 'step-castle',
        title: 'Kingside Castling',
        instruction: 'Tuck your king to safety on g1 and activate the h1 rook in a single move.',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        targetSquares: ['g1'],
        solutionUci: ['e1g1'],
        hint: 'Move the king two squares toward the kingside rook (e1 to g1).',
      },
      {
        id: 'step-promo',
        title: 'Pawn Promotion',
        instruction: 'Push your passed pawn to the 8th rank and promote to a Queen.',
        fen: '6k1/3P4/8/8/8/8/8/6K1 w - - 0 1',
        targetSquares: ['d8'],
        solutionUci: ['d7d8q'],
        hint: 'Advance d7 to d8 and promote to a Queen.',
      },
    ],
  },
];

export const TABLEBASE_PRESETS = [
  {
    name: 'Lucena Bridge (Winning Rook Endgame)',
    fen: '1K1k4/1P6/8/8/8/8/1r6/3R4 w - - 0 1',
    note: 'White’s king is in front of a 7th-rank pawn. Build a rook bridge on the 4th rank.',
  },
  {
    name: 'Philidor Defense (Theoretical Draw)',
    fen: '4k3/8/4P3/4K3/8/8/1r6/5R2 b - - 0 1',
    note: 'Hold the 6th rank with the rook until the pawn advances, then check from behind.',
  },
  {
    name: 'King & Pawn vs King (Opposition)',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    note: 'White has the opposition with the king in front of the pawn — clean win.',
  },
  {
    name: 'Queen vs Rook Endgame',
    fen: '6k1/8/5K2/8/8/8/4Q3/3r4 w - - 0 1',
    note: 'Use Philidor’s checking triangle to separate the defending rook from its king.',
  },
];

export const INITIAL_TEAMS: Team[] = [
  {
    id: 'team-vanguard',
    name: 'Caissa Vanguard',
    members: 142,
    location: 'Global',
    description: 'Daily arena grinders, open tactical study, and team battles.',
    joined: true,
    leader: 'GM_Aarav',
  },
  {
    id: 'team-gambit',
    name: 'Gambit Syndicate',
    members: 96,
    location: 'Europe & India',
    description: 'Romantic sharp openings, King’s Gambit, and Crazyhouse brawls.',
    joined: false,
    leader: 'IM_Elena',
  },
  {
    id: 'team-endgame',
    name: 'Endgame Architects',
    members: 78,
    location: 'Worldwide',
    description: 'Classical endgame precision, rook endings, and tournament prep.',
    joined: false,
    leader: 'FM_Kenji',
  },
];

export const INITIAL_FORUM_POSTS: ForumPost[] = [
  {
    id: 'post-blog-1',
    category: 'Blog',
    title: 'Welcome to Caissa: Pure Chess Without Clutter',
    author: 'Caissa Editorial',
    createdAt: '2 hours ago',
    isBlog: true,
    body: 'Caissa brings crisp local & live multiplayer chess, 9 full variants, curated daily puzzles, and a fast Web Worker Multi-PV analyzer together with zero ads.',
    replies: [
      {
        id: 'rep-1',
        author: 'Rohan_V',
        text: 'Loving the clean board themes and the 7-piece tablebase presets!',
        createdAt: '1 hour ago',
      },
    ],
  },
  {
    id: 'post-analysis-1',
    category: 'Game Analysis',
    title: 'Practical Lucena vs Philidor Checklist in Time Trouble',
    author: 'EndgameArchitect',
    createdAt: 'Yesterday',
    body: 'When defending R+P vs R with under 30 seconds on the clock, keep your rook active on the 3rd/6th rank until the pawn steps forward, then immediately drop to the back rank.',
    replies: [],
  },
  {
    id: 'post-variants-1',
    category: 'Variants',
    title: 'Atomic & Crazyhouse Opening Traps to Watch Out For',
    author: 'TalFan99',
    createdAt: '3 days ago',
    body: 'In Atomic chess, 1.Nf3 f6 2.Ne5 threatening Nxf7 or Nxd7 explosions forces immediate accuracy from Black.',
    replies: [],
  },
];

export const INITIAL_FRIENDS: Friend[] = [
  {
    id: 'friend-1',
    name: 'Aarav_GM',
    rating: 2340,
    title: 'GM',
    online: true,
    bio: 'Endgame technician & 3+0 blitz regular.',
  },
  {
    id: 'friend-2',
    name: 'Elena_Tactics',
    rating: 2085,
    title: 'IM',
    online: true,
    bio: 'Sicilian Najdorf & Crazyhouse specialist.',
  },
  {
    id: 'friend-3',
    name: 'Kenji_Studio',
    rating: 1890,
    title: 'FM',
    online: false,
    bio: 'Classical studies and PGN annotations.',
  },
];
