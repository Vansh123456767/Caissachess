import type { PieceColor } from '../types/chess';

export interface OpeningTrapEntry {
  id: string;
  eco: string;
  name: string;
  side: PieceColor;
  difficulty: 'Beginner' | 'Club' | 'Master';
  tagline: string;
  explanation: string;
  /** Setup moves leading right up to the opponent's greedy trap blunder */
  setupSans: string[];
  /** The greedy blunder the opponent plays falling into your trap */
  trapTriggerSan: string;
  /** Winning punishing sequence when playing the trap */
  trapPunishSans: string[];
  /** Clean safe continuation avoiding the trap ("Refute the Trap" mode) */
  refuteReplySans: string[];
  refuteTip: string;
}

export const OPENING_TRAPS: OpeningTrapEntry[] = [
  {
    id: 'trap-legal-mate',
    eco: 'C41',
    name: "Légal's Mate",
    side: 'w',
    difficulty: 'Beginner',
    tagline: 'Sacrifice the pinned queen to deliver a classic bishop-and-knight checkmate.',
    explanation:
      'After 5. Nxe5?! Black greedily captures the pinned Queen on d1 with Bxd1?? — walking into 6. Bxf7+ Ke7 7. Nd5#!',
    setupSans: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'Nc6', 'Nxe5'],
    trapTriggerSan: 'Bxd1',
    trapPunishSans: ['Bxf7+', 'Ke7', 'Nd5#'],
    refuteReplySans: ['Nxe5', 'Qxg4', 'Nxc4'],
    refuteTip: 'Instead of taking the queen on d1, capture the knight on e5 cleanly (5...Nxe5!).',
  },
  {
    id: 'trap-fried-liver',
    eco: 'C57',
    name: 'Fried Liver Attack',
    side: 'w',
    difficulty: 'Club',
    tagline: 'Knight sacrifice on f7 lures the Black king into a brutal center crossfire.',
    explanation:
      'When Black recaptures Nxd5?! in the Two Knights Defense, White unleashes 6. Nxf7 Kxf7 7. Qf3+ forcing the king forward under relentless pressure.',
    setupSans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5'],
    trapTriggerSan: 'Nxd5',
    trapPunishSans: ['Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3'],
    refuteReplySans: ['Na5', 'Bb5+', 'c6'],
    refuteTip: 'Avoid 5...Nxd5?! — counterattack immediately with 5...Na5! to chase the c4-bishop.',
  },
  {
    id: 'trap-stafford-gambit',
    eco: 'C42',
    name: 'Stafford Gambit Queen Trap',
    side: 'b',
    difficulty: 'Club',
    tagline: 'Sacrifice the Queen on d1 after Bg5? to force checkmate on f2 and g4.',
    explanation:
      'In the Stafford Gambit, if White plays natural-looking 5. d3 Bc5 6. Bg5? then 6...Nxe4! ignores the queen, forcing 7. Bxd8 Bxf2+ 8. Ke2 Bg4#.',
    setupSans: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nc6', 'Nxc6', 'dxc6', 'd3', 'Bc5'],
    trapTriggerSan: 'Bg5',
    trapPunishSans: ['Nxe4', 'Bxd8', 'Bxf2+', 'Ke2', 'Bg4#'],
    refuteReplySans: ['Be2', 'h5', 'O-O'],
    refuteTip: 'Do not play 6. Bg5? — develop quietly with Be2 and O-O to keep your extra pawn safely.',
  },
  {
    id: 'trap-englund-queen',
    eco: 'A40',
    name: 'Englund Gambit Back-Rank Trap',
    side: 'b',
    difficulty: 'Beginner',
    tagline: 'Double attack on b2 and e1 catches greedy White players by surprise.',
    explanation:
      'After 1. d4 e5 2. dxe5 Nc6 3. Nf3 Qe7 4. Bf4 Qb4+ 5. Bd2 Qxb2 6. Bc3??, Black pins the bishop with 6...Bb4! and wins White’s rook or forces mate.',
    setupSans: ['d4', 'e5', 'dxe5', 'Nc6', 'Nf3', 'Qe7', 'Bf4', 'Qb4+', 'Bd2', 'Qxb2'],
    trapTriggerSan: 'Bc3',
    trapPunishSans: ['Bb4', 'Qd2', 'Bxc3', 'Qxc3', 'Qc1#'],
    refuteReplySans: ['Nc3', 'Bb4', 'Rb1'],
    refuteTip: 'After 5...Qxb2, develop with 6. Nc3! (not Bc3??) threatening Nd5/Rb1 and seizing a huge lead.',
  },
  {
    id: 'trap-fishing-pole',
    eco: 'C65',
    name: 'Fishing Pole Trap',
    side: 'b',
    difficulty: 'Club',
    tagline: 'Bait White into capturing the pinned knight on g4 to open the h-file for the queen.',
    explanation:
      'In the Berlin Ruy Lopez, Black plants Ng4 and h5. If White snaps with hxg4??, hxg4 opens the h-file straight toward White’s castled king.',
    setupSans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Ng4', 'h3', 'h5'],
    trapTriggerSan: 'hxg4',
    trapPunishSans: ['hxg4', 'Ne1', 'Qh4'],
    refuteReplySans: ['d4', 'exd4', 'Nxd4'],
    refuteTip: 'Never take the poisoned knight on g4! Strike in the center with 6. d4! instead.',
  },
  {
    id: 'trap-noahs-ark',
    eco: 'C71',
    name: "Noah's Ark Trap",
    side: 'b',
    difficulty: 'Beginner',
    tagline: 'Trap the Ruy Lopez bishop cleanly inside a collapsing pawn chain.',
    explanation:
      'When White recaptures Qxd4?! instead of retreating in the Modern Steinitz, Black strikes with b5, c5 and c4 — sealing the b3-bishop inside Noah’s Ark.',
    setupSans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'd6', 'd4', 'b5', 'Bb3', 'Nxd4', 'Nxd4', 'exd4'],
    trapTriggerSan: 'Qxd4',
    trapPunishSans: ['c5', 'Qd5', 'Be6', 'Qc6+', 'Bd7', 'Qd5', 'c4'],
    refuteReplySans: ['Bd5', 'Rb8', 'Qxd4'],
    refuteTip: 'Play 8. Bd5! first before grabbing d4 so the c7-c5-c4 trap never traps your bishop.',
  },
  {
    id: 'trap-blackburne-shilling',
    eco: 'C50',
    name: 'Blackburne Shilling Smothered Mate',
    side: 'b',
    difficulty: 'Beginner',
    tagline: 'Offer the e5 pawn to set up a stunning Qg5 and Nf3# smothered finish.',
    explanation:
      'Black plays the cheeky 3...Nd4?!; if White takes 4. Nxe5? Qg5! 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2, Black delivers 7...Nf3#!',
    setupSans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4'],
    trapTriggerSan: 'Nxe5',
    trapPunishSans: ['Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'],
    refuteReplySans: ['Nxd4', 'exd4', 'O-O'],
    refuteTip: 'Skip 4. Nxe5? — trade knights cleanly with 4. Nxd4! exd4 and develop comfortably.',
  },
  {
    id: 'trap-elephant-qgd',
    eco: 'D52',
    name: 'QGD Elephant Trap',
    side: 'b',
    difficulty: 'Master',
    tagline: 'A classic Queen’s Gambit trap: Black sacrifices the d5-pawn to win White’s Queen on d8-b4.',
    explanation:
      'When White sees two defenders and grabs 6. cxd5 exd5 7. Nxd5?? ignoring the d4-g5 pin, Black replies 7...Nxd5! 8. Bxd8 Bb4+ winning the Queen back with a whole piece up.',
    setupSans: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Nbd7', 'cxd5', 'exd5'],
    trapTriggerSan: 'Nxd5',
    trapPunishSans: ['Nxd5', 'Bxd8', 'Bb4+', 'Qd2', 'Bxd2+', 'Kxd2', 'Kxd8'],
    refuteReplySans: ['e3', 'c6', 'Bd3'],
    refuteTip: 'Do not capture on d5! Consolidate your center normally with 6. e3 instead.',
  },
];
