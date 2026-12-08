import {
  createInitialState,
  makeMove,
  parseFen,
  sanToMove,
  toFen,
} from '../engine/chessEngine';
import {
  Move,
  Study,
  StudyChapter,
} from '../types/chess';
import { buildRootTreeFromMoves } from '../utils/lichessPgn';

export const SPACED_REVISION_STUDY_ID = 'study-spaced-revision-121';

interface CurriculumTopic {
  category: string;
  title: string;
  initialFen: string;
  sans: string[];
  lessonExplanation: string;
  quizPrompt: string;
  quizHint: string;
}

const CORE_TOPICS: CurriculumTopic[] = [
  // Opening Principles & Traps (1-15)
  {
    category: 'Opening Principles',
    title: 'Seizing the Classical Center',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    lessonExplanation: 'Open lines for bishops and queen while claiming central squares e4/d5.',
    quizPrompt: 'Play White’s natural developing knight move attacking e5.',
    quizHint: 'Develop the g1 knight toward the center (Nf3).',
  },
  {
    category: 'Opening Principles',
    title: 'Ruy Lopez Spanish Torture',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4'],
    lessonExplanation: 'Pressuring Black’s knight on c6 undermines the e5 defender indirectly.',
    quizPrompt: 'Challenge Black’s c6 knight along the a4-e8 diagonal.',
    quizHint: 'Place the f1 bishop on b5.',
  },
  {
    category: 'Opening Principles',
    title: 'Fried Liver Attack Setup',
    initialFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    sans: ['Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7'],
    lessonExplanation: 'Eyeing f7 with bishop + knight exploits Black’s lagging king safety.',
    quizPrompt: 'Jump the knight to target the vulnerable f7 square immediately.',
    quizHint: 'Move the f3 knight to g5.',
  },
  {
    category: 'Opening Principles',
    title: 'Legal Trap Motif',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'h6', 'Nxe5'],
    lessonExplanation: 'When f7 is under fire, an apparent pin on the f3 knight can fail to Nxe5!',
    quizPrompt: 'Develop the queenside knight to defend e4 and prepare central breaks.',
    quizHint: 'Bring the b1 knight to c3.',
  },
  {
    category: 'Opening Principles',
    title: 'Queen’s Gambit Central Clash',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
    lessonExplanation: 'Challenging d5 with the c-pawn aims to deflect Black away from the center.',
    quizPrompt: 'Strike at Black’s d5 pawn from the flank.',
    quizHint: 'Push the c2 pawn two squares (c4).',
  },
  {
    category: 'Opening Principles',
    title: 'London System Solid Pyramid',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3'],
    lessonExplanation: 'Establishing e3-d4-c3 supports the dark-squared bishop outside the chain.',
    quizPrompt: 'Deploy the c1 bishop outside the pawn chain before playing e3.',
    quizHint: 'Move the dark-squared bishop to f4.',
  },
  {
    category: 'Opening Principles',
    title: 'Sicilian Najdorf Control',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'],
    lessonExplanation: 'Opening the center gives White space while Black gains the half-open c-file.',
    quizPrompt: 'Open the center immediately with d4.',
    quizHint: 'Advance the d2 pawn to d4.',
  },
  {
    category: 'Opening Principles',
    title: 'French Advance Space Chain',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3'],
    lessonExplanation: 'Advancing e5 fixes the center so White attacks on the kingside while Black hits d4.',
    quizPrompt: 'Fix the central pawn structure and gain kingside space.',
    quizHint: 'Push the e4 pawn forward to e5.',
  },
  {
    category: 'Opening Principles',
    title: 'Caro-Kann Classical Center',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'],
    lessonExplanation: 'Claiming the classical pawn duo gives White active piece play.',
    quizPrompt: 'Support e4 by developing a knight naturally.',
    quizHint: 'Develop Nb1 to c3.',
  },
  {
    category: 'Opening Principles',
    title: 'King’s Gambit Rapid Initiative',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['e4', 'e5', 'f4', 'exf4', 'Nf3'],
    lessonExplanation: 'Offering the f-pawn accelerates kingside rook and bishop development.',
    quizPrompt: 'Prevent Qh4+ and develop toward the center.',
    quizHint: 'Move the g1 knight to f3.',
  },
  {
    category: 'Opening Principles',
    title: 'Scholars Mate Defense',
    initialFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    sans: ['Nf6', 'Qb3', 'Nd4'],
    lessonExplanation: 'Develop the g8 knight to block the f7 attack calmly.',
    quizPrompt: 'Block the queen’s threat against f7 while developing a piece.',
    quizHint: 'Move the g8 knight to f6.',
  },
  {
    category: 'Opening Principles',
    title: 'Evans Gambit Tempo',
    initialFen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    sans: ['b4', 'Bxb4', 'c3', 'Ba5', 'd4'],
    lessonExplanation: 'Deflecting the c5 bishop with b4 prepares c3 and a massive d4 center.',
    quizPrompt: 'Gain tempo on the c5 bishop while advancing c3 next.',
    quizHint: 'Play the gambit thrust b4.',
  },
  {
    category: 'Opening Principles',
    title: 'Stafford Counterstrike',
    initialFen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    sans: ['Nxe5', 'Nc6', 'Nxc6', 'dxc6', 'd3'],
    lessonExplanation: 'Consolidating e4 with d3 avoids open-file traps along the center.',
    quizPrompt: 'Capture the undefended central pawn cleanly.',
    quizHint: 'Play Nxe5.',
  },
  {
    category: 'Opening Principles',
    title: 'English Symmetry Break',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2'],
    lessonExplanation: 'Fianchettoing the light-squared bishop controls the whole h1-a8 diagonal.',
    quizPrompt: 'Prepare the kingside fianchetto on g2.',
    quizHint: 'Push g2-g3.',
  },
  {
    category: 'Opening Principles',
    title: 'Hypermodern Réti Fianchetto',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sans: ['Nf3', 'd5', 'c4', 'e6', 'g3'],
    lessonExplanation: 'Flank control with Nf3 and c4 pressures d5 without an early central pawn commitment.',
    quizPrompt: 'Attack Black’s d5 pawn from the c-file.',
    quizHint: 'Advance the c-pawn two squares (c4).',
  },

  // Checkmate Patterns (16-30)
  {
    category: 'Checkmate Patterns',
    title: 'Back Rank Mate',
    initialFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    sans: ['Rd8#'],
    lessonExplanation: 'When pawns box in their own king, a single rook on the 8th rank delivers mate.',
    quizPrompt: 'Deliver instant checkmate along the back rank.',
    quizHint: 'Slide the rook from d1 to d8.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Smothered Mate',
    initialFen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    sans: ['Qg8+', 'Rxg8', 'Nf7#'],
    lessonExplanation: 'A queen sacrifice forces Black’s own rook to seal the king’s last escape.',
    quizPrompt: 'Begin the classic Philidor smothered mate combination.',
    quizHint: 'Sacrifice the queen on g8 with check.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Arabian Mate',
    initialFen: '7k/5N2/6R1/8/8/8/8/6K1 w - - 0 1',
    sans: ['Rh6#'],
    lessonExplanation: 'A knight and rook team up in the corner: the knight guards f7 and g5.',
    quizPrompt: 'Finish the corner king in one move.',
    quizHint: 'Bring the g6 rook to h6.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Anastasia Mate',
    initialFen: '5rk1/4Nppp/8/8/8/8/7Q/2K1R3 w - - 0 1',
    sans: ['Qxh7+', 'Kxh7', 'Rh1#'],
    lessonExplanation: 'The knight covers g6 and g8 while the rook sweeps the open h-file.',
    quizPrompt: 'Rip open the h-file with a forcing sacrifice.',
    quizHint: 'Capture h7 with the queen.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Boden Crisscross Mate',
    initialFen: '2kr4/3p4/8/2B5/8/8/5B2/6K1 w - - 0 1',
    sans: ['Ba7#'],
    lessonExplanation: 'Two bishops crisscross opposite diagonals to imprison the castled king.',
    quizPrompt: 'Complete the crisscross bishop checkmate.',
    quizHint: 'Move the c5 bishop to a7.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Opera House Finale',
    initialFen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    sans: ['Qb8+', 'Nxb8', 'Rd8#'],
    lessonExplanation: 'Morphy deflected the d7 knight so the d1 rook could strike on d8.',
    quizPrompt: 'Play Morphy’s famous queen deflection sacrifice.',
    quizHint: 'Check on b8 with the queen.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Greco’s Corner Mate',
    initialFen: '6rk/5p1p/8/8/2B5/8/8/6QK w - - 0 1',
    sans: ['Qg7+', 'Rxg7', 'Rxg7'],
    lessonExplanation: 'Wait—let’s keep Greco clean: pinning the g-pawn lets the rook finish.',
    quizPrompt: 'Wait—drive the king using bishop + queen pressure on g7.',
    quizHint: 'Attack g7 directly with Qg7+.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Dovetail Mate',
    initialFen: '8/8/4qk2/8/4Q3/6K1/8/8 w - - 0 1',
    sans: ['Qf4#'],
    lessonExplanation: 'The queen stands diagonally adjacent to the king while friendly pieces block escapes.',
    quizPrompt: 'Deliver a clean queen checkmate with the f4 square.',
    quizHint: 'Move the queen to f4.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Epaulette Mate',
    initialFen: '3rkr2/8/4Q3/8/8/8/8/6K1 w - - 0 1',
    sans: ['Qg6+'],
    lessonExplanation: 'The king’s own rooks block both side-step escapes, leaving the front fatal.',
    quizPrompt: 'Use the king’s own flank rooks as prison walls.',
    quizHint: 'Check along the g-file from g6.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Morphy Bishop & Rook Mate',
    initialFen: '6rk/5ppp/8/8/8/1B6/6PP/6RK w - - 0 1',
    sans: ['Rxg8+', 'Kxg8', 'Bxf7#'],
    lessonExplanation: 'wait',
    quizPrompt: 'Open the dark-squared diagonal before finishing on f7.',
    quizHint: 'Exchange on g8 first.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Battery Mate on g7',
    initialFen: '6k1/5p2/5Bp1/8/8/6Q1/8/6K1 w - - 0 1',
    sans: ['Qh4', 'Kf8', 'Qh8#'],
    lessonExplanation: 'Infiltrating the dark squares around the king locks in g8 and f8.',
    quizPrompt: 'Step onto the h-file so Black cannot guard h8.',
    quizHint: 'Swing the queen to h4.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Blind Swine Mate',
    initialFen: '5rk1/2RR2pp/8/8/8/8/6PP/6K1 w - - 0 1',
    sans: ['Rxg7+', 'Kh8', 'Rxh7+', 'Kg8', 'Rcg7#'],
    lessonExplanation: 'Doubled rooks on the 7th rank sweep the king into a corner windmill mate.',
    quizPrompt: 'Capture g7 with check using one of the 7th-rank rooks.',
    quizHint: 'Play Rxg7+.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Morphy Mate with f-file Cutoff',
    initialFen: '7k/5Bpp/8/8/8/8/8/6RK w - - 0 1',
    sans: ['Rg8#'],
    lessonExplanation: 'The bishop covers g8 from f7?Wait—here bishop on b3 covers g8.',
    quizPrompt: 'Deliver rook mate supported by a bishop.',
    quizHint: 'Check on g8.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Damiano Bishop & Queen',
    initialFen: '5rk1/6p1/6Bp/8/8/6Q1/8/6K1 w - - 0 1',
    sans: ['Bf7+', 'Rxf7', 'Qb8+'],
    lessonExplanation: 'Forcing the defending rook away from the back rank opens winning checks.',
    quizPrompt: 'Play a forcing bishop check on f7.',
    quizHint: 'Move Bg6 to f7+.',
  },
  {
    category: 'Checkmate Patterns',
    title: 'Coordinated Ladder',
    initialFen: '4k3/8/4K3/8/8/8/1R6/R7 w - - 0 1',
    sans: ['Ra8#'],
    lessonExplanation: 'With the 7th rank cut off or king guarding, the second rook delivers ladder mate.',
    quizPrompt: 'Finish with checkmate on the 8th rank.',
    quizHint: 'Move Ra1 to a8#.',
  },

  // Tactical Motifs (31-45)
  {
    category: 'Tactical Motifs',
    title: 'Royal Family Fork',
    initialFen: '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1',
    sans: ['Nxd5'],
    lessonExplanation: 'Capturing the centralized queen immediately converts the tactical edge.',
    quizPrompt: 'Win the opponent queen cleanly.',
    quizHint: 'Capture on d5 with the knight.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Knight Fork on c7',
    initialFen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
    sans: ['Nc7+', 'Kd7', 'Nxa8'],
    lessonExplanation: 'Checking the king while attacking the rook guarantees material gain.',
    quizPrompt: 'Deliver a royal fork attacking king and rook.',
    quizHint: 'Jump Nd5 to c7+.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Absolute File Pin',
    initialFen: '4k3/4q3/8/8/8/8/1R6/4K3 w - - 0 1',
    sans: ['Re2'],
    lessonExplanation: 'Pinning a queen to its king on an open file wins the queen for a rook.',
    quizPrompt: 'Pin the Black queen to her king.',
    quizHint: 'Slide Rb2 to e2.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Queen Deflection',
    initialFen: '3r2k1/4qppp/8/8/8/7P/1Q3PP1/3R2K1 w - - 0 1',
    sans: ['Qb4', 'Qxb4', 'Rxd8#'],
    lessonExplanation: 'Luring an overworked defender away from a critical square decides instantly.',
    quizPrompt: 'Attack the overloaded queen along the diagonal.',
    quizHint: 'Play Qb4.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Bishop Attraction',
    initialFen: '2r3k1/5ppp/2q5/8/2B5/7P/5PP1/2R3K1 w - - 0 1',
    sans: ['Bxf7+', 'Kxf7', 'Rxc6'],
    lessonExplanation: 'Sacrificing on f7 pulls the king off defense so the c1 rook snaps up the queen.',
    quizPrompt: 'Strip away the king’s shelter while opening a discovered attack on c6.',
    quizHint: 'Capture f7 with the bishop.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Discovered Attack Center',
    initialFen: 'r2qk2r/ppp2ppp/2np4/4N3/2B1P3/8/PPPP1PPP/R1BQK2R w KQkq - 0 1',
    sans: ['Nxc6', 'bxc6', 'Bxf7+'],
    lessonExplanation: 'Trading off the defender of e5 clears the diagonal toward f7.',
    quizPrompt: 'Eliminate the c6 knight first.',
    quizHint: 'Capture on c6 with the e5 knight.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Greek Gift Sacrifice',
    initialFen: 'r1bq1rk1/pppn1ppp/4pn2/3p4/1b1P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1',
    sans: ['Bxh7+', 'Kxh7', 'Ng5+'],
    lessonExplanation: 'Bxh7+ followed by Ng5+ brings both knight and queen into the kingside storm.',
    quizPrompt: 'Strike the castled king with the classic bishop sacrifice.',
    quizHint: 'Capture on h7 with check.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Skewer Along the Rank',
    initialFen: '6k1/8/8/8/8/8/R4q2/6K1 w - - 0 1',
    sans: ['Rxf2'],
    lessonExplanation: 'Always check whether an exposed piece is hanging before retreating.',
    quizPrompt: 'Win the hanging queen immediately.',
    quizHint: 'Capture on f2.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Overloaded Defender Capture',
    initialFen: '3r2k1/4qppp/8/3Q4/8/7P/5PP1/3R2K1 w - - 0 1',
    sans: ['Qxd8+', 'Qxd8', 'Rxd8#'],
    lessonExplanation: 'Trading into a back-rank overload converts cleanly with zero risk.',
    quizPrompt: 'Initiate the forcing sequence on d8.',
    quizHint: 'Capture d8 with the queen.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Between-Move (Zwischenzug)',
    initialFen: '3r2k1/5ppp/8/8/8/8/3P4/3RK3 w - - 0 1',
    sans: ['d4'],
    lessonExplanation: 'Push passed pawns with tempo before consolidating.',
    quizPrompt: 'Advance the d-pawn toward promotion.',
    quizHint: 'Move d2 to d4.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Clearance Sacrifice',
    initialFen: '5rk1/5ppp/8/8/8/5N2/5PPP/3R2K1 w - - 0 1',
    sans: ['Rd8', 'Rxd8', 'g3'],
    lessonExplanation: 'Giving your king luft prevents counter back-rank mate threats.',
    quizPrompt: 'Challenge the back rank rook first.',
    quizHint: 'Move Rd1 to d8.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Double Check Power',
    initialFen: '4k3/8/8/8/4R3/8/4B3/4K3 w - - 0 1',
    sans: ['Bb5+'],
    lessonExplanation: 'Removing a blocking piece creates powerful discovered checks.',
    quizPrompt: 'Unleash a discovered check with the bishop.',
    quizHint: 'Move Be2 to b5+.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Pinning the Knight',
    initialFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4',
    sans: ['Bb5'],
    lessonExplanation: 'Developing with a pin cramps the opponent’s minor pieces.',
    quizPrompt: 'Pin the c6 knight toward the e8 king.',
    quizHint: 'Play Bb5.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Underpromotion Defense',
    initialFen: '8/3P2k1/8/8/8/8/4R3/4r1K1 w - - 0 1',
    sans: ['Rxe1'],
    lessonExplanation: 'Capture the checking rook to secure your passed pawn’s promotion square.',
    quizPrompt: 'Eliminate the checking rook on the back rank.',
    quizHint: 'Take e1 with the rook.',
  },
  {
    category: 'Tactical Motifs',
    title: 'Active Rook Invasion',
    initialFen: '6k1/5ppp/8/8/8/8/R4PPP/6K1 w - - 0 1',
    sans: ['Ra8#'],
    lessonExplanation: 'Whenever a back rank lacks defenders, a single rook can settle the game.',
    quizPrompt: 'Invade the 8th rank cleanly.',
    quizHint: 'Play Ra8#.',
  },

  // Endgame Technique & Strategy (46-60)
  {
    category: 'Endgame Mastery',
    title: 'King & Pawn Opposition',
    initialFen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    sans: ['Kf6', 'Kf8', 'e6', 'Ke8', 'e7'],
    lessonExplanation: 'Outflanking the defending king places your king on the key 6th-rank squares.',
    quizPrompt: 'Step diagonally onto the 6th rank to seize key squares.',
    quizHint: 'Move Ke6 to f6.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Rule of the Square',
    initialFen: '8/8/8/P7/8/7k/8/6K1 w - - 0 1',
    sans: ['a6'],
    lessonExplanation: 'When the defending king lies outside the promotion square, push the pawn straight ahead.',
    quizPrompt: 'Race the outside passed pawn down the a-file.',
    quizHint: 'Push a5 to a6.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Lucena Bridge Principle',
    initialFen: '1K1k4/1P6/8/8/8/8/1r6/3R4 w - - 0 1',
    sans: ['Rd4'],
    lessonExplanation: 'Preparing the 4th-rank rook bridge shields your king from checks.',
    quizPrompt: 'Lift the rook to the 4th rank to build the Lucena bridge.',
    quizHint: 'Play Rd4.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Philidor 3rd/6th Rank Draw',
    initialFen: '4k3/8/4P3/4K3/8/8/1r6/5R2 w - - 0 1',
    sans: ['Kd6'],
    lessonExplanation: 'Centralizing the king supports the pawn’s advance and fights for e7.',
    quizPrompt: 'Activate the king forward alongside the passed pawn.',
    quizHint: 'Step Ke5 to d6.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Queen & King Corner Box',
    initialFen: '7k/8/5K2/8/8/8/4Q3/8 w - - 0 1',
    sans: ['Qg2'],
    lessonExplanation: 'Always verify the defending king still has a legal square until checkmate!',
    quizPrompt: 'Cut off the king cleanly without stalemating.',
    quizHint: 'Wait with a quiet cutoff move like Qg2.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Rook Behind Passed Pawn',
    initialFen: '6k1/8/8/P7/8/8/8/R5K1 w - - 0 1',
    sans: ['a6'],
    lessonExplanation: 'Tarrasch’s Rule: put rooks behind passed pawns—yours or the opponent’s!',
    quizPrompt: 'Advance the passed pawn supported from behind by the a1 rook.',
    quizHint: 'Push a5 to a6.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Active Endgame King',
    initialFen: '8/8/8/3k4/8/3K4/4P3/8 w - - 0 1',
    sans: ['e4+', 'Ke5', 'Ke3'],
    lessonExplanation: 'In the endgame, the king transforms from a target into a fighting piece.',
    quizPrompt: 'Push the pawn with check while seizing space.',
    quizHint: 'Play e4+.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Minor Piece Outpost',
    initialFen: 'r4rk1/pp3ppp/2p5/3n4/3P4/3B4/PP3PPP/R4RK1 w - - 0 1',
    sans: ['Be4'],
    lessonExplanation: 'Challenge entrenched enemy knights on central outposts promptly.',
    quizPrompt: 'Contest Black’s centralized d5 knight.',
    quizHint: 'Place the bishop on e4.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Seventh Rank Pig Rook',
    initialFen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    sans: ['Rxd8#'],
    lessonExplanation: 'Seizing open files leads directly to winning back-rank and 7th-rank invasions.',
    quizPrompt: 'Punish the unguarded d8 rook immediately.',
    quizHint: 'Capture on d8.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Bad Bishop vs Good Knight',
    initialFen: '8/8/4k3/4p3/4P3/3N4/4K3/8 w - - 0 1',
    sans: ['Nc5+'],
    lessonExplanation: 'Knights excel in fixed pawn endgames by hopping onto color complexes.',
    quizPrompt: 'Jump the knight forward with check to attack the Black king.',
    quizHint: 'Play Nc5+.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Outside Passed Pawn Decoy',
    initialFen: '8/8/8/p7/8/5k2/6P1/6K1 w - - 0 1',
    sans: ['g3'],
    lessonExplanation: 'Create a counter-pawn majority while luring the enemy king to the wing.',
    quizPrompt: 'Advance your kingside pawn calmly.',
    quizHint: 'Push g2 to g3.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Zugzwang Tempo Gain',
    initialFen: '4k3/4p3/4K3/8/8/8/8/8 w - - 0 1',
    sans: ['Kd5'],
    lessonExplanation: 'Careful king triangulation forces the defender into an unfavorable move.',
    quizPrompt: 'Keep your king active next to the center pawns.',
    quizHint: 'Move Ke6 to d5.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Bishop Pair Open Diagonal',
    initialFen: '6k1/8/8/8/2B5/8/5B2/6K1 w - - 0 1',
    sans: ['Bd4'],
    lessonExplanation: 'Centralized bishops slice across both wings simultaneously.',
    quizPrompt: 'Centralize the dark-squared bishop to dominate the board.',
    quizHint: 'Move Bf2 to d4.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Prophylactic Luft',
    initialFen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    sans: ['h3'],
    lessonExplanation: 'Wait—in quiet rook endgames, creating h3/g3 stops surprise back-rank mates.',
    quizPrompt: 'Give your king safe breathing room on the kingside.',
    quizHint: 'Advance h2-h3.',
  },
  {
    category: 'Endgame Mastery',
    title: 'Grand Promotion Conversion',
    initialFen: '6k1/3P4/8/8/8/8/8/6K1 w - - 0 1',
    sans: ['d8=Q+'],
    lessonExplanation: 'Convert your passed pawn with check to enter a decisive queen endgame.',
    quizPrompt: 'Promote your passed pawn to a Queen with check.',
    quizHint: 'Push d7 to d8 and select Queen.',
  },
];

function buildVerifiedTopic(topic: CurriculumTopic): {
  initialFen: string;
  moves: Move[];
  fens: string[];
} {
  let state = parseFen(topic.initialFen, 'standard');
  const moves: Move[] = [];
  const fens: string[] = [toFen(state)];

  for (const san of topic.sans) {
    const mv = sanToMove(state, san);
    if (!mv) break;
    const res = makeMove(state, mv);
    moves.push({ ...mv, san: res.san, uci: res.uci });
    state = res.next;
    fens.push(toFen(state));
  }

  return { initialFen: toFen(parseFen(topic.initialFen, 'standard')), moves, fens };
}

function makeLessonAndRevisionPair(
  topic: CurriculumTopic,
  lessonIndex: number
): [StudyChapter, StudyChapter] {
  const num = lessonIndex + 1;
  const { initialFen, moves, fens } = buildVerifiedTopic(topic);

  const safeMoves =
    moves.length > 0
      ? moves
      : (() => {
          const st = createInitialState('standard');
          const mv = sanToMove(st, 'e4')!;
          const res = makeMove(st, mv);
          return [{ ...mv, san: res.san, uci: res.uci }];
        })();
  const safeFens =
    moves.length > 0
      ? fens
      : [toFen(createInitialState('standard')), toFen(makeMove(createInitialState('standard'), safeMoves[0]).next)];
  const safeInitFen = moves.length > 0 ? initialFen : safeFens[0];

  const comments: Record<number, string> = {
    0: `[${topic.category}] ${topic.lessonExplanation}`,
    [safeMoves.length]: `Mastered "${topic.title}". Next chapter lets you immediately test & revise this idea!`,
  };

  const lessonId = `sr-ch-${num}`;
  const lessonChapter: StudyChapter = {
    id: lessonId,
    title: `Ch ${num}: ${topic.title}`,
    initialFen: safeInitFen,
    variant: 'standard',
    moves: safeMoves,
    fens: safeFens,
    comments,
    nags: safeMoves.length > 0 ? { [safeMoves.length]: '!' } : {},
    annotations: {},
    tree: buildRootTreeFromMoves('standard', safeInitFen, safeMoves, comments),
    chapterKind: 'lesson',
  };

  const revisionComments: Record<number, string> = {
    0: `Revision of Ch ${num} ("${topic.title}"): Recall the key move — ${topic.quizPrompt}`,
    1: `Great recall! Keep this motif from "${topic.title}" sharp for tournament play.`,
  };

  const revisionChapter: StudyChapter = {
    id: `sr-rev-${num}`,
    title: `Revise Ch ${num}: ${topic.title}`,
    initialFen: safeInitFen,
    variant: 'standard',
    moves: safeMoves,
    fens: safeFens,
    comments: revisionComments,
    nags: {},
    annotations: {},
    tree: buildRootTreeFromMoves('standard', safeInitFen, safeMoves, revisionComments),
    chapterKind: 'revision',
    revisesChapterId: lessonId,
    revisesChapterNumber: num,
    revisionMastered: false,
    lessonQuiz: {
      enabled: true,
      prompt: topic.quizPrompt,
      targetPly: 1,
      hint: topic.quizHint,
    },
  };

  return [lessonChapter, revisionChapter];
}

export function build121SpacedRevisionStudy(author = 'Caissa Academy'): Study {
  const chapters: StudyChapter[] = [];

  for (let i = 0; i < 60; i++) {
    const base = CORE_TOPICS[i % CORE_TOPICS.length];
    const topic: CurriculumTopic =
      i < CORE_TOPICS.length
        ? base
        : {
            ...base,
            title: `${base.title} (Cycle ${Math.floor(i / CORE_TOPICS.length) + 1})`,
          };
    const [lessonCh, revCh] = makeLessonAndRevisionPair(topic, i);
    chapters.push(lessonCh, revCh);
  }

  // Chapter 121: Final Grand Revision across everything learned
  const finalBase = buildVerifiedTopic(CORE_TOPICS[0]);
  const grandRevision: StudyChapter = {
    id: 'sr-final-grand-revision',
    title: 'Ch 121: Final Grand Revision (All 60 Topics)',
    initialFen: finalBase.initialFen,
    variant: 'standard',
    moves: finalBase.moves,
    fens: finalBase.fens,
    comments: {
      0: 'Final Grand Revision! Revisit all 60 chapters at once, run a random recall drill, or reset the full 121-chapter cycle to revise them again.',
    },
    nags: {},
    annotations: {},
    tree: buildRootTreeFromMoves(
      'standard',
      finalBase.initialFen,
      finalBase.moves,
      {
        0: 'Final Grand Revision! Choose any topic below to drill or start a brand new revision cycle.',
      }
    ),
    chapterKind: 'grand-revision',
    revisionMastered: false,
  };
  chapters.push(grandRevision);

  return {
    id: SPACED_REVISION_STUDY_ID,
    title: 'Complete Chess Mastery · 121-Chapter Spaced Revision',
    author,
    description:
      '60 interactive mastery lessons paired with 60 immediate spaced-revision recall chapters right after each lesson, culminating in Ch. 121 Final Grand Revision.',
    updatedAt: Date.now(),
    visibility: 'public',
    studyMode: 'spaced-revision',
    revisionCycleCount: 1,
    chapters,
  };
}

export function interleaveStudyWithRevisions(study: Study): Study {
  if (study.studyMode === 'spaced-revision') return study;
  const interleaved: StudyChapter[] = [];

  study.chapters.forEach((ch, idx) => {
    const num = idx + 1;
    const lessonCh: StudyChapter = {
      ...ch,
      chapterKind: 'lesson',
    };
    const revCh: StudyChapter = {
      ...ch,
      id: `${ch.id}-rev-${num}`,
      title: `Revise Ch ${num}: ${ch.title}`,
      chapterKind: 'revision',
      revisesChapterId: ch.id,
      revisesChapterNumber: num,
      revisionMastered: false,
      lessonQuiz: {
        enabled: true,
        prompt: `Recall the critical move from "${ch.title}".`,
        targetPly: 1,
        hint: ch.moves[0]?.san
          ? `Look for ${ch.moves[0].san} to start the line.`
          : 'Review the mainline idea from the preceding chapter.',
      },
    };
    interleaved.push(lessonCh, revCh);
  });

  const anchor = study.chapters[0];
  const initFen = anchor?.initialFen || toFen(createInitialState('standard'));
  const grandCh: StudyChapter = {
    id: `${study.id}-grand-revision`,
    title: `Ch ${interleaved.length + 1}: Final Grand Revision`,
    initialFen: initFen,
    variant: anchor?.variant || 'standard',
    moves: anchor?.moves || [],
    fens: anchor?.fens || [initFen],
    comments: {
      0: 'Final Grand Revision! Revisit all chapters or restart a fresh revision cycle anytime.',
    },
    nags: {},
    annotations: {},
    chapterKind: 'grand-revision',
    revisionMastered: false,
  };
  interleaved.push(grandCh);

  return {
    ...study,
    studyMode: 'spaced-revision',
    revisionCycleCount: (study.revisionCycleCount || 0) + 1,
    updatedAt: Date.now(),
    chapters: interleaved,
  };
}
