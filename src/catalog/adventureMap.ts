import { CURATED_PUZZLES } from './puzzleCatalog';
import type { Puzzle } from '../types/chess';

export interface AdventureNode {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  themeFocus: string;
  rewardXp: number;
  rewardCoins: number;
  unlockTitle: string;
  puzzleIds: string[];
}

export const ADVENTURE_MAP_NODES: AdventureNode[] = [
  {
    id: 'adv-1-outpost',
    order: 1,
    title: 'Pawn & Fork Outpost',
    subtitle: 'Master knight double-attacks and clean back-rank finishers.',
    themeFocus: 'Forks & Back Rank',
    rewardXp: 60,
    rewardCoins: 50,
    unlockTitle: 'Tactical Scout',
    puzzleIds: ['puz-backrank-1', 'puz-knight-fork-1', 'puz-royal-fork-2'],
  },
  {
    id: 'adv-2-canyon',
    order: 2,
    title: 'Pin & Skewer Canyon',
    subtitle: 'Exploit aligned heavy pieces and force material capture.',
    themeFocus: 'Skewers & Pins',
    rewardXp: 80,
    rewardCoins: 65,
    unlockTitle: 'Canyon Tactician',
    puzzleIds: ['puz-skewer-rook', 'puz-black-fork-1', 'puz-medium-pin-capture'],
  },
  {
    id: 'adv-3-bastion',
    order: 3,
    title: 'Back-Rank Bastion',
    subtitle: 'Deflect overloaded defenders and dismantle weak king shelters.',
    themeFocus: 'Deflection & Overload',
    rewardXp: 95,
    rewardCoins: 80,
    unlockTitle: 'Bastion Breaker',
    puzzleIds: ['puz-deflection-1', 'puz-backrank-decoy', 'puz-smothered-setup'],
  },
  {
    id: 'adv-4-spire',
    order: 4,
    title: 'Crisscross & Opera Spire',
    subtitle: 'Coordinate bishop pairs and classical queen sacrifices.',
    themeFocus: 'Checkmate Patterns',
    rewardXp: 110,
    rewardCoins: 95,
    unlockTitle: 'Opera Strategist',
    puzzleIds: ['puz-bodens-mate', 'puz-opera-mate', 'puz-discovered-queen'],
  },
  {
    id: 'adv-5-citadel',
    order: 5,
    title: 'Sacrificial Citadel',
    subtitle: 'Break fortified kingside castles with Greek Gift and smothered mates.',
    themeFocus: 'Kingside Sacrifice',
    rewardXp: 130,
    rewardCoins: 115,
    unlockTitle: 'Citadel Striker',
    puzzleIds: ['puz-greek-gift', 'puz-smothered-classic', 'puz-anastasia-mate'],
  },
  {
    id: 'adv-6-summit',
    order: 6,
    title: 'Grandmaster Summit',
    subtitle: 'Prove calculation depth with underpromotions and killer combinations.',
    themeFocus: 'Master Calculation',
    rewardXp: 160,
    rewardCoins: 150,
    unlockTitle: 'Caissa Summit Master',
    puzzleIds: ['puz-promotion-tactic', 'puz-anastasia-mate', 'puz-smothered-classic'],
  },
];

export function resolveAdventureNodePuzzles(node: AdventureNode): Puzzle[] {
  const byId = new Map(CURATED_PUZZLES.map((p) => [p.id, p]));
  return node.puzzleIds.map((id) => byId.get(id)).filter((p): p is Puzzle => Boolean(p));
}
