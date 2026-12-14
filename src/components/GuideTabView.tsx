import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
} from 'lucide-react';

const GUIDE_CHAPTERS = [
  {
    title: '01. Getting Started & Accounts',
    summary:
      'Guest play, creating an account, claiming guest Blitz ratings, and automatic browser-local fallback on static hosting.',
  },
  {
    title: '02. Play Modes & All 9 Variants',
    summary:
      'Full rules for Standard, Chess960, Crazyhouse, King of the Hill, Three-Check, Atomic, Antichess, Horde, Racing Kings, Wild Modifiers, Boss Rush, and 4-Player Arcade.',
  },
  {
    title: '03. Board Colors, Pieces & Settings',
    summary:
      'How to use the HSV Board Color Changer and 35 presets, Nature Woodland pieces, move confirmation, sound themes, and 20 languages.',
  },
  {
    title: '04. Analysis, Explorer & 7-Piece Tablebase',
    summary:
      'Running local Multi-PV engine analysis, editing FEN positions, detecting opening repertoire leaks, and consulting endgame tablebases.',
  },
  {
    title: '05. Puzzles & Training Drills',
    summary:
      'Curated tactical motifs, Daily Puzzle, Puzzle Rush, Puzzle Duel, endgame drills, and algebraic coordinate training.',
  },
  {
    title: '06. Tournaments, Tasks & Shortcuts',
    summary:
      'Arena & Swiss tournaments, Live TV, Daily Tasks, Career Trophies, Season Pass tiers, Caissa Coins, keyboard shortcuts, and offline app install.',
  },
];

export const GuideTabView: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const basePath = import.meta.env.BASE_URL || './';
  const relativeHref = useMemo(() => {
    const cleanBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
    return `${cleanBase}guide.html`;
  }, [basePath]);

  const fullUrl = useMemo(() => {
    if (typeof window === 'undefined') return relativeHref;
    try {
      return new URL(relativeHref, window.location.href).toString();
    } catch {
      return relativeHref;
    }
  }, [relativeHref]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 space-y-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <BookOpen className="w-4 h-4" />
            <span>Complete Documentation Website</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-zinc-100">
            Caissa Chess Complete Guide Website
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">
            Open our dedicated guide website to read every detail about Caissa Chess—including all 9 chess variants,
            board customization, analysis &amp; tablebase tools, tasks, streaks, keyboard shortcuts, and account setup.
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-600/25 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
                Complete Details Website Link
              </div>
              <a
                href={relativeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-mono font-semibold text-emerald-700 dark:text-emerald-400 hover:underline truncate block"
              >
                {fullUrl}
              </a>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <a
              href={relativeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open Full Guide Website</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
            What Is Explained on the Guide Website
          </h2>
          <a
            href={relativeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <span>Read all chapters</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {GUIDE_CHAPTERS.map((ch) => (
            <a
              key={ch.title}
              href={relativeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 hover:border-emerald-500/60 p-4 space-y-1.5 transition-colors block"
            >
              <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                {ch.title}
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                {ch.summary}
              </p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
