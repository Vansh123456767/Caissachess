export type GameTagId = 'brilliant' | 'blunder' | 'opening' | 'endgame' | 'review';

export interface GameNoteRecord {
  bookmarked: boolean;
  tags: GameTagId[];
  note: string;
  updatedAt: string;
}

export const GAME_TAG_META: { id: GameTagId; label: string; colorClass: string }[] = [
  {
    id: 'brilliant',
    label: 'Brilliant',
    colorClass: 'text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40',
  },
  {
    id: 'blunder',
    label: 'Blunder Check',
    colorClass: 'text-red-700 dark:text-red-300 border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/40',
  },
  {
    id: 'opening',
    label: 'Opening Idea',
    colorClass: 'text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40',
  },
  {
    id: 'endgame',
    label: 'Endgame Study',
    colorClass: 'text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40',
  },
  {
    id: 'review',
    label: 'Review Later',
    colorClass: 'text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/40',
  },
];

const STORAGE_KEY = 'caissa_game_notes_v1';

export function loadGameNotesMap(): Record<string, GameNoteRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, GameNoteRecord>) : {};
  } catch {
    return {};
  }
}

export function saveGameNotesMap(map: Record<string, GameNoteRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertGameNote(
  current: Record<string, GameNoteRecord>,
  gameId: string,
  patch: Partial<GameNoteRecord>
): Record<string, GameNoteRecord> {
  const prev = current[gameId] || {
    bookmarked: false,
    tags: [],
    note: '',
    updatedAt: new Date().toISOString(),
  };
  const nextRecord: GameNoteRecord = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  const nextMap = { ...current, [gameId]: nextRecord };
  if (!nextRecord.bookmarked && nextRecord.tags.length === 0 && !nextRecord.note.trim()) {
    delete nextMap[gameId];
  }
  saveGameNotesMap(nextMap);
  return nextMap;
}
