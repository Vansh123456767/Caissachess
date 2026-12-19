import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Check, RotateCcw } from 'lucide-react';

interface DayPlanItem {
  day: string;
  focus: string;
  minutes: number;
  done: boolean;
}

const DEFAULT_WEEK_PLAN: DayPlanItem[] = [
  { day: 'Mon', focus: 'Tactics & Motif Quiz', minutes: 15, done: false },
  { day: 'Tue', focus: 'Opening Quiz & Repertoire', minutes: 15, done: false },
  { day: 'Wed', focus: 'Play 2 Rapid Games + Notes', minutes: 30, done: false },
  { day: 'Thu', focus: 'Pawn Race & Endgames', minutes: 15, done: false },
  { day: 'Fri', focus: 'Blindfold Trail & Square Vision', minutes: 10, done: false },
  { day: 'Sat', focus: 'Deep Game Review & Mistakes', minutes: 20, done: false },
  { day: 'Sun', focus: 'Checkmate Sprint / Casual Play', minutes: 15, done: false },
];

const SCHEDULE_KEY = 'caissa_weekly_plan_v1';

function loadSchedule(): DayPlanItem[] {
  if (typeof window === 'undefined') return DEFAULT_WEEK_PLAN;
  try {
    const raw = window.localStorage.getItem(SCHEDULE_KEY);
    if (!raw) return DEFAULT_WEEK_PLAN;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length === 7 ? parsed : DEFAULT_WEEK_PLAN;
  } catch {
    return DEFAULT_WEEK_PLAN;
  }
}

export const TrainingScheduleCard: React.FC = () => {
  const [plan, setPlan] = useState<DayPlanItem[]>(() => loadSchedule());

  useEffect(() => {
    try {
      window.localStorage.setItem(SCHEDULE_KEY, JSON.stringify(plan));
    } catch {
      // ignore storage errors
    }
  }, [plan]);

  const completed = plan.filter((d) => d.done).length;
  const completedMin = plan.filter((d) => d.done).reduce((sum, d) => sum + d.minutes, 0);
  const totalMin = plan.reduce((sum, d) => sum + d.minutes, 0);
  const pct = Math.round((completed / plan.length) * 100);

  const toggleDay = (idx: number) => {
    setPlan((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, done: !item.done } : item))
    );
  };

  const resetWeek = () => {
    setPlan(DEFAULT_WEEK_PLAN.map((d) => ({ ...d, done: false })));
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Weekly Training Schedule
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          <span>
            {completed}/7 days · {completedMin}/{totalMin} min
          </span>
          <button
            type="button"
            onClick={resetWeek}
            title="Reset week"
            className="p-1 rounded border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="h-2 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-600 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
        {plan.map((item, idx) => (
          <button
            key={item.day}
            type="button"
            onClick={() => toggleDay(idx)}
            className={`text-left p-2.5 rounded-lg border transition-colors space-y-1 ${
              item.done
                ? 'border-emerald-500/70 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 hover:border-emerald-400'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold font-mono text-stone-900 dark:text-zinc-100">
                {item.day}
              </span>
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  item.done
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-stone-300 dark:border-zinc-600'
                }`}
              >
                {item.done && <Check className="w-3 h-3" />}
              </span>
            </div>
            <div
              className={`text-[11px] leading-snug ${
                item.done
                  ? 'line-through text-stone-500 dark:text-zinc-400'
                  : 'text-stone-700 dark:text-zinc-300'
              }`}
            >
              {item.focus}
            </div>
            <div className="text-[10px] font-mono text-stone-500 dark:text-zinc-400">
              {item.minutes} min
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
