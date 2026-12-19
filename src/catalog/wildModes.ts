export interface BossStage {
  id: string;
  title: string;
  name: string;
  elo: number;
  skillLevel: number;
  personality: string;
  rewardBadge: string;
  startFen?: string;
}

export interface OpeningRoulettePreset {
  id: string;
  eco: string;
  name: string;
  fen: string;
  tagline: string;
}

export interface VisualizationDrill {
  id: string;
  title: string;
  fen: string;
  moveSequenceSan: string[];
  question: string;
  options: string[];
  correctOption: string;
  explanation: string;
}

export const BOSS_RUSH_STAGES: BossStage[] = [
  {
    id: 'boss-1',
    title: 'Stage I · Gatekeeper',
    name: 'Squire Gareth',
    elo: 1150,
    skillLevel: 2,
    personality: 'Aggressive pawn stormer who leaves tactical back-rank holes when pushed.',
    rewardBadge: 'Iron Gauntlet (+60 XP)',
  },
  {
    id: 'boss-2',
    title: 'Stage II · Tactician',
    name: 'Lady Isolde',
    elo: 1550,
    skillLevel: 4,
    personality: 'Sharp Sicilian & knight-fork specialist who punishes loose central pieces.',
    rewardBadge: 'Silver Knight (+60 XP)',
    startFen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2',
  },
  {
    id: 'boss-3',
    title: 'Stage III · Endgame Master',
    name: 'Archon Severus',
    elo: 1950,
    skillLevel: 6,
    personality: 'Patient positional grinder who converts small pawn edges into clinical endgames.',
    rewardBadge: 'Obsidian Rook (+60 XP)',
  },
  {
    id: 'boss-4',
    title: 'Final Boss · Sovereign',
    name: 'Caissa Prime',
    elo: 2350,
    skillLevel: 8,
    personality: 'Unflinching tactical calculator wielding full-strength positional precision.',
    rewardBadge: 'Boss Slayer Trophy & Title',
  },
];

export const OPENING_ROULETTE_PRESETS: OpeningRoulettePreset[] = [
  {
    id: 'roulette-kings-gambit',
    eco: 'C33',
    name: "King's Gambit",
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2',
    tagline: 'Romantic f4 sacrifice for rapid f-file pressure.',
  },
  {
    id: 'roulette-evans',
    eco: 'C51',
    name: 'Evans Gambit',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/1PB1P3/5N2/P1PP1PPP/RNBQK2R b KQkq - 0 4',
    tagline: 'Sacrifice the b-pawn to seize huge central tempi.',
  },
  {
    id: 'roulette-halloween',
    eco: 'C47',
    name: 'Halloween Gambit',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4N3/4P3/2N5/PPPP1PPP/R1BQKB1R b KQkq - 0 4',
    tagline: 'Bold Nxe5 knight sacrifice to steamroll the center.',
  },
  {
    id: 'roulette-benko',
    eco: 'A57',
    name: 'Benko Gambit',
    fen: 'rnbqkb1r/p2ppppp/5n2/1ppP4/2P5/8/PP2PPPP/RNBQKBNR w KQkq - 0 4',
    tagline: 'Long-term queenside pressure along the a- and b-files.',
  },
  {
    id: 'roulette-smith-morra',
    eco: 'B21',
    name: 'Smith-Morra Gambit',
    fen: 'rnbqkbnr/pp1ppppp/8/8/3pP3/2P5/PP3PPP/RNBQKBNR b KQkq - 0 3',
    tagline: 'Open c-file initiative against the Sicilian.',
  },
];

export const VISUALIZATION_DRILLS: VisualizationDrill[] = [
  {
    id: 'vis-1',
    title: 'Italian Center Strike',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    moveSequenceSan: ['4. c3', 'Nf6', '5. d4', 'exd4', '6. cxd4'],
    question: 'After 6.cxd4, which square is White attacking on Black’s dark-squared bishop?',
    options: ['c5', 'b4', 'd6', 'e7'],
    correctOption: 'c5',
    explanation: 'The d4 pawn attacks Black’s bishop standing on c5, forcing 6...Bb4+ or a retreat.',
  },
  {
    id: 'vis-2',
    title: 'Knight Fork Geometry',
    fen: '4k3/8/8/8/8/4N3/6q1/4K3 w - - 0 1',
    moveSequenceSan: ['1. Nf5', 'Qe4+', '2. Ne3'],
    question: 'Is the Black queen still giving check after 2.Ne3?',
    options: [
      'No, the e-file is blocked',
      'Yes, still in check',
      'Only if White moves king',
      'Queen was captured',
    ],
    correctOption: 'No, the e-file is blocked',
    explanation:
      'Returning the knight to e3 interposes along the e-file between e4 and White’s king on e1.',
  },
  {
    id: 'vis-3',
    title: 'Back Rank Exchange',
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    moveSequenceSan: ['1. Rxd8#'],
    question: 'What is the final status of the game after 1.Rxd8?',
    options: [
      'Checkmate for White',
      'Stalemate',
      'Black escapes to f8',
      'Draw by repetition',
    ],
    correctOption: 'Checkmate for White',
    explanation: 'Black’s pawns on f7, g7, h7 seal the king in on g8 with no defender left for d8.',
  },
  {
    id: 'vis-4',
    title: 'Pawn Promotion Race',
    fen: '8/3P4/8/8/8/8/4p3/2K4k w - - 0 1',
    moveSequenceSan: ['1. d8=Q', 'e1=Q+'],
    question: 'After 1...e1=Q+, which side has the newly promoted queen on d8?',
    options: ['White', 'Black', 'Captured on e1', 'Stalemate'],
    correctOption: 'White',
    explanation:
      'White promoted first on d8, and Black immediately answered by promoting on e1 with check.',
  },
];
