import type { DailyQuotaUsage, PlanTier } from '../types/chess.ts';

export type { DailyQuotaUsage, PlanTier };

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  priceInr: number;
  priceLabel: string;
  billingNote: string;
  tagline: string;
  analysisPerDay: number | null;
  puzzlesPerDay: number | null;
  features: string[];
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: 'free',
    name: 'Free',
    priceInr: 0,
    priceLabel: '₹0',
    billingNote: 'Free forever · Zero ads',
    tagline: 'Play unlimited rated games, tournaments, and daily training.',
    analysisPerDay: 5,
    puzzlesPerDay: 25,
    features: [
      'Unlimited online & bot games across 9 variants',
      '5 full-game engine reviews per day',
      '25 tactical puzzles per day',
      'Opening Explorer & 7-piece Tablebase',
      'Arena & Swiss tournaments + Clubs',
    ],
  },
  pro: {
    tier: 'pro',
    name: 'Pro',
    priceInr: 100,
    priceLabel: '₹100',
    billingNote: 'per month · cancel anytime',
    tagline: 'Built for daily club improvers seeking deep review and tactics.',
    analysisPerDay: 50,
    puzzlesPerDay: 200,
    features: [
      '50 full-game engine reviews per day',
      '200 tactical puzzles per day',
      'Full Opening Leak Detector & Repertoire Drills',
      'Priority Multi-PV Cloud Engine Lines',
      'All Cosmetic Themes & Pro Profile Badge',
    ],
  },
  max: {
    tier: 'max',
    name: 'Max',
    priceInr: 1000,
    priceLabel: '₹1,000',
    billingNote: 'per month · unlimited mastery',
    tagline: 'Unrestricted engine analysis, infinite tactics, and full academy tools.',
    analysisPerDay: null,
    puzzlesPerDay: null,
    features: [
      'Unlimited full-game engine reviews',
      'Unlimited tactical puzzles & Woodpecker cycles',
      'Deep Multi-PV Threat & Preparation Suite',
      'Custom Study Export & PGN Cloud Vault',
      'Max Patron Crown & All Seasonal Perks',
    ],
  },
};

export function getTodayQuotaDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function normalizeQuotaUsage(usage?: Partial<DailyQuotaUsage> | null): DailyQuotaUsage {
  const today = getTodayQuotaDate();
  if (!usage || usage.date !== today) {
    return { date: today, analysisUsed: 0, puzzlesUsed: 0 };
  }
  return {
    date: today,
    analysisUsed: Math.max(0, Number(usage.analysisUsed) || 0),
    puzzlesUsed: Math.max(0, Number(usage.puzzlesUsed) || 0),
  };
}

export function getPlanLimits(tier: PlanTier): {
  analysisPerDay: number | null;
  puzzlesPerDay: number | null;
} {
  const def = PLAN_CATALOG[tier] || PLAN_CATALOG.free;
  return {
    analysisPerDay: def.analysisPerDay,
    puzzlesPerDay: def.puzzlesPerDay,
  };
}

export function canConsumeQuota(
  tier: PlanTier,
  usage: DailyQuotaUsage | undefined,
  kind: 'analysis' | 'puzzle'
): boolean {
  const norm = normalizeQuotaUsage(usage);
  const limits = getPlanLimits(tier);
  if (kind === 'analysis') {
    return limits.analysisPerDay === null || norm.analysisUsed < limits.analysisPerDay;
  }
  return limits.puzzlesPerDay === null || norm.puzzlesUsed < limits.puzzlesPerDay;
}
