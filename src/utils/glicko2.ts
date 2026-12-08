import type { Glicko2RatingEntry, RatingCategory, ChessVariant } from '../types/chess';

// Mark Glickman's Glicko-2 specification constants (scale 173.7178)
const GLICKO2_SCALE = 173.7178;
const TAU = 0.5;
const EPSILON = 0.000001;

export const DEFAULT_GLICKO2_ENTRY: Glicko2RatingEntry = {
  r: 1500,
  rd: 350,
  vol: 0.06,
  games: 0,
  peak: 1500,
};

export function isProvisionalRating(entry?: Partial<Glicko2RatingEntry> | null): boolean {
  if (!entry || typeof entry.rd !== 'number') return true;
  return entry.rd >= 110;
}

export function formatRatingWithProvisional(
  rating: number,
  entry?: Partial<Glicko2RatingEntry> | null
): string {
  const rounded = Math.round(rating);
  return isProvisionalRating(entry) ? `${rounded}?` : `${rounded}`;
}

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
}

function E(mu: number, muJ: number, phiJ: number): number {
  return 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));
}

export interface Glicko2OpponentResult {
  opponentR: number;
  opponentRd?: number;
  score: 0 | 0.5 | 1;
}

export function updateGlicko2Rating(
  current: Glicko2RatingEntry,
  matches: Glicko2OpponentResult[]
): Glicko2RatingEntry {
  const mu = (current.r - 1500) / GLICKO2_SCALE;
  const phi = current.rd / GLICKO2_SCALE;
  const sigma = current.vol || 0.06;

  if (matches.length === 0) {
    // RD increases slightly on inactive rating periods, capped at 350
    const phiStar = Math.min(350 / GLICKO2_SCALE, Math.sqrt(phi * phi + sigma * sigma));
    return {
      ...current,
      rd: Math.round(phiStar * GLICKO2_SCALE * 10) / 10,
    };
  }

  let vInv = 0;
  let deltaSum = 0;

  for (const m of matches) {
    const muJ = (m.opponentR - 1500) / GLICKO2_SCALE;
    const phiJ = (m.opponentRd ?? 100) / GLICKO2_SCALE;
    const gPhiJ = g(phiJ);
    const eVal = E(mu, muJ, phiJ);
    vInv += gPhiJ * gPhiJ * eVal * (1 - eVal);
    deltaSum += gPhiJ * (m.score - eVal);
  }

  const v = 1 / Math.max(vInv, 1e-6);
  const delta = v * deltaSum;
  const a = Math.log(sigma * sigma);

  const f = (x: number): number => {
    const expX = Math.exp(x);
    const num1 = expX * (delta * delta - phi * phi - v - expX);
    const den1 = 2 * Math.pow(phi * phi + v + expX, 2);
    return num1 / den1 - (x - a) / (TAU * TAU);
  };

  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0 && k < 50) {
      k++;
    }
    B = a - k * TAU;
  }

  let fA = f(A);
  let fB = f(B);
  let iter = 0;
  while (Math.abs(B - A) > EPSILON && iter < 60) {
    iter++;
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }

  const nextSigma = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + nextSigma * nextSigma);
  const nextPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const nextMu = mu + nextPhi * nextPhi * deltaSum;

  const nextR = Math.max(400, Math.min(3500, Math.round(nextMu * GLICKO2_SCALE + 1500)));
  const nextRd = Math.max(45, Math.min(350, Math.round(nextPhi * GLICKO2_SCALE * 10) / 10));
  const nextGames = (current.games ?? 0) + matches.length;
  const prevPeak = current.peak ?? current.r;
  const isNewPeak = nextR > prevPeak;

  return {
    r: nextR,
    rd: nextRd,
    vol: Math.round(nextSigma * 100000) / 100000,
    games: nextGames,
    peak: isNewPeak ? nextR : prevPeak,
    peakDate: isNewPeak ? new Date().toISOString().slice(0, 10) : current.peakDate,
  };
}

export function classifyRatingCategory(
  variant: ChessVariant,
  timeControl: string
): RatingCategory {
  if (variant !== 'standard') {
    if (variant === 'chess960') return 'chess960';
    if (variant === 'crazyhouse') return 'crazyhouse';
    if (variant === 'atomic') return 'atomic';
    if (variant === 'antichess') return 'antichess';
    if (variant === 'horde') return 'horde';
    if (variant === 'kingOfTheHill') return 'kingOfTheHill';
    if (variant === 'threeCheck') return 'threeCheck';
    if (variant === 'racingKings') return 'racingKings';
  }
  const parts = timeControl.split('+');
  const minsStr = parts[0] || '5';
  const baseSeconds =
    minsStr === '0.25' || minsStr === '1/4'
      ? 15
      : minsStr === '0.5' || minsStr === '1/2'
      ? 30
      : (parseFloat(minsStr) || 5) * 60;
  const inc = parseInt(parts[1] || '0', 10) || 0;
  const estimatedSec = baseSeconds + 40 * inc;
  if (estimatedSec < 45) return 'ultrabullet';
  if (estimatedSec < 180) return 'bullet';
  if (estimatedSec < 480) return 'blitz';
  if (estimatedSec < 1500) return 'rapid';
  return 'classical';
}

export function computeTournamentPerformanceRating(
  results: { opponentRating: number; score: 0 | 0.5 | 1 }[]
): number {
  if (results.length === 0) return 1500;
  const avgOpp =
    results.reduce((sum, r) => sum + r.opponentRating, 0) / results.length;
  const totalScore = results.reduce((sum, r) => sum + r.score, 0);
  const p = totalScore / results.length;
  if (p >= 1) return Math.round(avgOpp + 400);
  if (p <= 0) return Math.round(avgOpp - 400);
  const dp = -400 * Math.log10(1 / p - 1);
  return Math.round(avgOpp + dp);
}
