import React, { useMemo, useState } from 'react';
import { Crown } from 'lucide-react';

type Era = 'All' | 'Classical' | 'Soviet Era' | 'Modern';

interface Champion {
  num: number;
  name: string;
  reign: string;
  country: string;
  era: Exclude<Era, 'All'>;
  hallmark: string;
}

const CHAMPIONS: Champion[] = [
  { num: 1, name: 'Wilhelm Steinitz', reign: '1886–1894', country: 'Austria / USA', era: 'Classical', hallmark: 'Founder of positional principles and accumulation of advantages.' },
  { num: 2, name: 'Emanuel Lasker', reign: '1894–1921', country: 'Germany', era: 'Classical', hallmark: 'Longest reign (27 years); pragmatic psychology and defense.' },
  { num: 3, name: 'José Raúl Capablanca', reign: '1921–1927', country: 'Cuba', era: 'Classical', hallmark: 'Effortless endgame clarity and rapid positional simplification.' },
  { num: 4, name: 'Alexander Alekhine', reign: '1927–1935, 1937–1946', country: 'Russia / France', era: 'Classical', hallmark: 'Dynamic tactical complexity and deep sacrificial combinations.' },
  { num: 5, name: 'Max Euwe', reign: '1935–1937', country: 'Netherlands', era: 'Classical', hallmark: 'Mathematician known for disciplined preparation and endgame skill.' },
  { num: 6, name: 'Mikhail Botvinnik', reign: '1948–1957, 1958–1960, 1961–1963', country: 'Soviet Union', era: 'Soviet Era', hallmark: 'Scientific training methods and strategic opening innovation.' },
  { num: 7, name: 'Vasily Smyslov', reign: '1957–1958', country: 'Soviet Union', era: 'Soviet Era', hallmark: 'Harmonious piece placement and razor-sharp endgame technique.' },
  { num: 8, name: 'Mikhail Tal', reign: '1960–1961', country: 'Soviet Union (Latvia)', era: 'Soviet Era', hallmark: 'Intuitive sacrifices, chaos, and relentless attacking initiative.' },
  { num: 9, name: 'Tigran Petrosian', reign: '1963–1969', country: 'Soviet Union (Armenia)', era: 'Soviet Era', hallmark: 'Iron prophylaxis and exchange sacrifices for dark-square control.' },
  { num: 10, name: 'Boris Spassky', reign: '1969–1972', country: 'Soviet Union', era: 'Soviet Era', hallmark: 'Universal chameleon comfortable in both attacks and quiet positions.' },
  { num: 11, name: 'Bobby Fischer', reign: '1972–1975', country: 'United States', era: 'Modern', hallmark: 'Uncompromising precision, fighting spirit, and opening mastery.' },
  { num: 12, name: 'Anatoly Karpov', reign: '1975–1985', country: 'Soviet Union', era: 'Soviet Era', hallmark: 'Python-like positional squeezing and prophylactic restriction.' },
  { num: 13, name: 'Garry Kasparov', reign: '1985–2000', country: 'Soviet Union / Russia', era: 'Modern', hallmark: 'Explosive dynamic energy, deep opening preparation, and initiative.' },
  { num: 14, name: 'Vladimir Kramnik', reign: '2000–2007', country: 'Russia', era: 'Modern', hallmark: 'Berlin Defense solidity and classical positional depth.' },
  { num: 15, name: 'Viswanathan Anand', reign: '2007–2013', country: 'India', era: 'Modern', hallmark: 'Lightning calculation, universality, and deep concrete prep.' },
  { num: 16, name: 'Magnus Carlsen', reign: '2013–2023', country: 'Norway', era: 'Modern', hallmark: 'Relentless endgame conversion and practical pressure from any equality.' },
  { num: 17, name: 'Ding Liren', reign: '2023–2024', country: 'China', era: 'Modern', hallmark: 'Resilient defense, calm calculation, and flexible strategic play.' },
  { num: 18, name: 'Gukesh D', reign: '2024–present', country: 'India', era: 'Modern', hallmark: 'Youngest undisputed World Champion (age 18); concrete calculation.' },
];

export const ChampionsTimelineCard: React.FC = () => {
  const [era, setEra] = useState<Era>('All');

  const visible = useMemo(
    () => (era === 'All' ? CHAMPIONS : CHAMPIONS.filter((c) => c.era === era)),
    [era]
  );

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            World Chess Champions (1886–Present)
          </h3>
        </div>
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg overflow-x-auto">
          {(['All', 'Classical', 'Soviet Era', 'Modern'] as Era[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setEra(item)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                era === item
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-zinc-800/70 max-h-80 overflow-y-auto thin-scroll pr-1">
        {visible.map((c) => (
          <div
            key={c.num}
            className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                <span className="font-mono tabular-nums text-stone-400 dark:text-zinc-500 mr-2">
                  {String(c.num).padStart(2, '0')}.
                </span>
                {c.name}
                <span className="font-normal text-stone-500 dark:text-zinc-400 ml-2">
                  · {c.country}
                </span>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-snug">
                {c.hallmark}
              </p>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
              {c.reign}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
