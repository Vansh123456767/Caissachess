export type PracticeCategory =
  | 'Checkmate Patterns'
  | 'Piece Checkmates'
  | 'Tactics & Sacrifices'
  | 'Endgame Technique';

export interface PracticeDrill {
  id: string;
  title: string;
  category: PracticeCategory;
  fen: string;
  description: string;
  hint: string;
  skillLevel: number;
  goal: 'checkmate' | 'win_material' | 'promote';
}

export const PRACTICE_DRILLS: PracticeDrill[] = [
  {
    id: 'drill-queen-mate',
    title: 'Queen & King Box Mate',
    category: 'Piece Checkmates',
    fen: '7k/8/5K2/8/8/8/4Q3/8 w - - 0 1',
    description:
      'Coordinate your King and Queen to drive the lone Black King to the corner and deliver checkmate.',
    hint: 'Avoid stalemate on g6/h7—keep at least one escape square until the final blow.',
    skillLevel: 6,
    goal: 'checkmate',
  },
  {
    id: 'drill-rook-mate',
    title: 'Rook & King Ladder',
    category: 'Piece Checkmates',
    fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
    description:
      'Shrink the box with your Rook and use King opposition to force back-rank mate.',
    hint: 'Wait with a tempo move if needed, or cut off the 7th rank with Ra7 when safe.',
    skillLevel: 6,
    goal: 'checkmate',
  },
  {
    id: 'drill-two-bishops',
    title: 'Two Bishops Corner Mate',
    category: 'Piece Checkmates',
    fen: '4k3/8/4K3/8/8/2BB4/8/8 w - - 0 1',
    description:
      'Use both bishops on adjacent diagonals with your King to herd Black into a corner.',
    hint: 'Advance your King centrally while sweeping adjacent diagonals.',
    skillLevel: 6,
    goal: 'checkmate',
  },
  {
    id: 'drill-back-rank',
    title: 'Back Rank Tactical Mate',
    category: 'Checkmate Patterns',
    fen: '4r1k1/1p3ppp/p2q4/8/1Q6/7P/P4PP1/4R1K1 w - - 0 1',
    description:
      'Deflect the overloaded defender guarding the back rank to force checkmate on f8.',
    hint: 'Sacrifice the exchange with Rxe8+ so Black’s queen must step away from the back rank.',
    skillLevel: 6,
    goal: 'checkmate',
  },
  {
    id: 'drill-greek-gift',
    title: 'Greek Gift Sacrifice',
    category: 'Tactics & Sacrifices',
    fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPPB1PPP/R2Q1RK1 w - - 0 9',
    description:
      'Launch the classic Bxh7+ sacrifice to rip open Black’s kingside shelter.',
    hint: 'With e5 blocking f6, play Bxh7+ followed by Ng5+ and Qh5.',
    skillLevel: 6,
    goal: 'win_material',
  },
  {
    id: 'drill-kp-opposition',
    title: 'King & Pawn Opposition',
    category: 'Endgame Technique',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    description:
      'Outflank the defending king, secure promotion on e8, and convert the endgame.',
    hint: 'Step forward diagonally with Kd6 or Kf6 to seize the key squares in front of the pawn.',
    skillLevel: 6,
    goal: 'promote',
  },
  {
    id: 'drill-lucena',
    title: 'Lucena Bridge Conversion',
    category: 'Endgame Technique',
    fen: '1K1k4/1P6/8/8/8/8/1r6/3R4 w - - 0 1',
    description:
      'Free your King from the front of the passed pawn and build a rook shield against checks.',
    hint: 'Cut off the Black king with Rd4/Rc1 or prepare the 4th-rank bridge.',
    skillLevel: 6,
    goal: 'promote',
  },
];
