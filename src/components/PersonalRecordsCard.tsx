import React, { useMemo } from 'react';
import type { GameRecord } from '../types/chess';
import { Award, Download, Flame, Swords, Trophy, Zap } from 'lucide-react';

interface PersonalRecordsCardProps {
  games: GameRecord[];
}

export const PersonalRecordsCard: React.FC<PersonalRecordsCardProps> = ({ games }) => {
  const records = useMemo(() => {
    let bestWinStreak = 0;
    let curStreak = 0;
    let quickestMateMoves: number | null = null;
    let longestGameMoves = 0;
    let totalMoves = 0;
    let highestEloBeaten = 0;
    const tcCounts = new Map<string, number>();

    // Chronological order for streaks (games array is usually newest-first)
    const chrono = [...games].reverse();
    for (const g of chrono) {
      const plyCount = g.moves?.length || 0;
      const fullMoves = Math.ceil(plyCount / 2);
      totalMoves += fullMoves;
      if (fullMoves > longestGameMoves) longestGameMoves = fullMoves;
      if (g.timeControl) {
        const cleanTc = g.timeControl.split(' · ')[0];
        tcCounts.set(cleanTc, (tcCounts.get(cleanTc) || 0) + 1);
      }

      if (g.userColor) {
        const won =
          (g.userColor === 'w' && g.result === '1-0') ||
          (g.userColor === 'b' && g.result === '0-1');
        if (won) {
          curStreak += 1;
          if (curStreak > bestWinStreak) bestWinStreak = curStreak;
          const oppElo = g.userColor === 'w' ? g.blackElo : g.whiteElo;
          if (oppElo > highestEloBeaten) highestEloBeaten = oppElo;
          if (
            g.reason?.toLowerCase().includes('checkmate') &&
            fullMoves > 0 &&
            (quickestMateMoves === null || fullMoves < quickestMateMoves)
          ) {
            quickestMateMoves = fullMoves;
          }
        } else {
          curStreak = 0;
        }
      }
    }

    let favTc = '—';
    let favTcCount = 0;
    tcCounts.forEach((cnt, tc) => {
      if (cnt > favTcCount) {
        favTc = tc;
        favTcCount = cnt;
      }
    });

    return {
      bestWinStreak,
      quickestMateMoves,
      longestGameMoves,
      totalMoves,
      highestEloBeaten,
      favTc,
    };
  }, [games]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(games, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caissa-games-backup-${games.length}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tiles = [
    {
      label: 'Best Win Streak',
      value: `${records.bestWinStreak}`,
      icon: Flame,
      color: 'text-amber-500',
    },
    {
      label: 'Quickest Checkmate',
      value: records.quickestMateMoves ? `${records.quickestMateMoves} moves` : '—',
      icon: Zap,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Highest Elo Beaten',
      value: records.highestEloBeaten ? `${records.highestEloBeaten}` : '—',
      icon: Trophy,
      color: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Longest Game',
      value: records.longestGameMoves ? `${records.longestGameMoves} moves` : '—',
      icon: Swords,
      color: 'text-stone-600 dark:text-zinc-300',
    },
    {
      label: 'Total Moves Played',
      value: records.totalMoves.toLocaleString(),
      icon: Award,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Favorite Clock',
      value: records.favTc,
      icon: Trophy,
      color: 'text-amber-500',
    },
  ];

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Personal Records &amp; Trophy Cabinet
          </h3>
        </div>
        {games.length > 0 && (
          <button
            type="button"
            onClick={handleExportJson}
            className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 text-[11px] font-semibold text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON Backup
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <div
              key={t.label}
              className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-400">
                <Icon className={`w-3.5 h-3.5 shrink-0 ${t.color}`} />
                <span className="truncate">{t.label}</span>
              </div>
              <div className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-zinc-100 truncate">
                {t.value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
