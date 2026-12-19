import type { ProgressionState } from '../catalog/progression';
import type { UserPreferences, UserRatings } from '../types/chess';

export interface CloudSyncSnapshot {
  version: 1;
  updatedAt: string;
  prefs?: Partial<UserPreferences>;
  userRatings?: UserRatings;
  progression?: ProgressionState;
  repertoireCards?: unknown[];
  solvedPuzzleIds?: string[];
  solvedPuzzleHistory?: Record<string, string>;
  adventureProgress?: string[];
  trapsMastered?: string[];
  gmScenariosCleared?: string[];
}

function readJsonLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function buildLocalCloudSnapshot(overrides?: {
  prefs?: UserPreferences;
  userRatings?: UserRatings;
  progression?: ProgressionState;
}): CloudSyncSnapshot {
  const prefs = overrides?.prefs ?? readJsonLocal<Partial<UserPreferences>>('caissa_prefs_v1', {});
  const userRatings = overrides?.userRatings ?? readJsonLocal<UserRatings | undefined>('caissa_ratings_v1', undefined);
  const progression = overrides?.progression ?? readJsonLocal<ProgressionState | undefined>('caissa_progression_v1', undefined);
  const repertoireCards = readJsonLocal<unknown[]>('caissa_opening_srs_v1', []);
  const solvedPuzzleIds = readJsonLocal<string[]>('caissa_solved_puzzles_v1', []);
  const solvedPuzzleHistory = readJsonLocal<Record<string, string>>('caissa_solved_puzzle_history_v1', {});
  const adventureProgress = readJsonLocal<string[]>('caissa_adventure_progress_v1', []);
  const trapsMastered = readJsonLocal<string[]>('caissa_traps_mastered_v1', []);
  const gmScenariosCleared = readJsonLocal<string[]>('caissa_gm_scenarios_v1', []);

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    prefs,
    userRatings,
    progression,
    repertoireCards: Array.isArray(repertoireCards) ? repertoireCards : [],
    solvedPuzzleIds: Array.isArray(solvedPuzzleIds) ? solvedPuzzleIds : [],
    solvedPuzzleHistory: solvedPuzzleHistory && typeof solvedPuzzleHistory === 'object' ? solvedPuzzleHistory : {},
    adventureProgress: Array.isArray(adventureProgress) ? adventureProgress : [],
    trapsMastered: Array.isArray(trapsMastered) ? trapsMastered : [],
    gmScenariosCleared: Array.isArray(gmScenariosCleared) ? gmScenariosCleared : [],
  };
}

export function mergeCloudSnapshotIntoLocal(remote: CloudSyncSnapshot): CloudSyncSnapshot {
  const local = buildLocalCloudSnapshot();

  const mergedSolvedIds = Array.from(
    new Set([...(local.solvedPuzzleIds || []), ...(remote.solvedPuzzleIds || [])])
  );
  const mergedHistory: Record<string, string> = {
    ...(local.solvedPuzzleHistory || {}),
    ...(remote.solvedPuzzleHistory || {}),
  };
  const mergedAdventure = Array.from(
    new Set([...(local.adventureProgress || []), ...(remote.adventureProgress || [])])
  );
  const mergedTraps = Array.from(
    new Set([...(local.trapsMastered || []), ...(remote.trapsMastered || [])])
  );
  const mergedGm = Array.from(
    new Set([...(local.gmScenariosCleared || []), ...(remote.gmScenariosCleared || [])])
  );

  // Merge SRS cards by id, keeping most recent nextDueAt/reps
  const cardMap = new Map<string, Record<string, unknown>>();
  for (const item of [...(local.repertoireCards || []), ...(remote.repertoireCards || [])]) {
    if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
      const rec = item as Record<string, unknown>;
      const id = rec.id as string;
      const existing = cardMap.get(id);
      if (
        !existing ||
        Number(rec.repetitions ?? rec.reps ?? 0) >= Number(existing.repetitions ?? existing.reps ?? 0)
      ) {
        cardMap.set(id, rec);
      }
    }
  }
  const mergedCards = Array.from(cardMap.values());

  const mergedProgression: ProgressionState | undefined = remote.progression && local.progression
    ? {
        ...local.progression,
        ...remote.progression,
        xp: Math.max(local.progression.xp || 0, remote.progression.xp || 0),
        coins: Math.max(local.progression.coins || 0, remote.progression.coins || 0),
        puzzlesSolved: Math.max(local.progression.puzzlesSolved || 0, remote.progression.puzzlesSolved || 0),
        gamesPlayed: Math.max(local.progression.gamesPlayed || 0, remote.progression.gamesPlayed || 0),
        gamesWon: Math.max(local.progression.gamesWon || 0, remote.progression.gamesWon || 0),
        unlockedCosmetics: Array.from(
          new Set([...(local.progression.unlockedCosmetics || []), ...(remote.progression.unlockedCosmetics || [])])
        ),
        unlockedTrophies: Array.from(
          new Set([...(local.progression.unlockedTrophies || []), ...(remote.progression.unlockedTrophies || [])])
        ),
        defeatedBossIds: Array.from(
          new Set([...(local.progression.defeatedBossIds || []), ...(remote.progression.defeatedBossIds || [])])
        ),
      }
    : remote.progression || local.progression;

  const mergedPrefs = remote.prefs ? { ...(local.prefs || {}), ...remote.prefs } : local.prefs;
  const mergedRatings = remote.userRatings || local.userRatings;

  try {
    if (mergedPrefs) localStorage.setItem('caissa_prefs_v1', JSON.stringify(mergedPrefs));
    if (mergedRatings) localStorage.setItem('caissa_ratings_v1', JSON.stringify(mergedRatings));
    if (mergedProgression) localStorage.setItem('caissa_progression_v1', JSON.stringify(mergedProgression));
    localStorage.setItem('caissa_opening_srs_v1', JSON.stringify(mergedCards));
    localStorage.setItem('caissa_solved_puzzles_v1', JSON.stringify(mergedSolvedIds));
    localStorage.setItem('caissa_solved_puzzle_history_v1', JSON.stringify(mergedHistory));
    localStorage.setItem('caissa_adventure_progress_v1', JSON.stringify(mergedAdventure));
    localStorage.setItem('caissa_traps_mastered_v1', JSON.stringify(mergedTraps));
    localStorage.setItem('caissa_gm_scenarios_v1', JSON.stringify(mergedGm));
  } catch {
    // ignore storage quota errors
  }

  const mergedSnapshot: CloudSyncSnapshot = {
    version: 1,
    updatedAt: remote.updatedAt || new Date().toISOString(),
    prefs: mergedPrefs,
    userRatings: mergedRatings,
    progression: mergedProgression,
    repertoireCards: mergedCards,
    solvedPuzzleIds: mergedSolvedIds,
    solvedPuzzleHistory: mergedHistory,
    adventureProgress: mergedAdventure,
    trapsMastered: mergedTraps,
    gmScenariosCleared: mergedGm,
  };

  window.dispatchEvent(new CustomEvent('caissa:cloud-restored', { detail: mergedSnapshot }));
  return mergedSnapshot;
}

export async function pushCloudSyncSnapshot(
  authToken: string,
  snapshot: CloudSyncSnapshot
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  try {
    const resp = await fetch('/api/account/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ snapshot }),
    });
    const data = (await resp.json().catch(() => ({}))) as { updatedAt?: string; error?: string };
    if (!resp.ok) return { ok: false, error: data.error || `Sync failed (${resp.status})` };
    return { ok: true, updatedAt: data.updatedAt };
  } catch {
    return { ok: false, error: 'Offline or server unreachable.' };
  }
}

export async function pullCloudSyncSnapshot(
  authToken: string
): Promise<{ ok: boolean; snapshot?: CloudSyncSnapshot | null; updatedAt?: string | null; error?: string }> {
  try {
    const resp = await fetch('/api/account/sync', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = (await resp.json().catch(() => ({}))) as {
      snapshot?: CloudSyncSnapshot | null;
      updatedAt?: string | null;
      error?: string;
    };
    if (!resp.ok) return { ok: false, error: data.error || `Fetch failed (${resp.status})` };
    return { ok: true, snapshot: data.snapshot ?? null, updatedAt: data.updatedAt ?? null };
  } catch {
    return { ok: false, error: 'Offline or server unreachable.' };
  }
}
