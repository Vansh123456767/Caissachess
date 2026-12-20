import React, { useEffect, useState } from 'react';
import { Check, Copy, NotebookPen, Trash2 } from 'lucide-react';

const STORAGE_KEY = 'caissa_game_scratchpad_v1';

const TEMPLATES = [
  { label: 'Opening plan', text: 'Opening plan: castle early, fight for d4/e4/d5/e5, develop knights before bishops.' },
  { label: 'Blunder check', text: 'Before moving: check forcing checks, captures, hanging pieces, and opponent replies.' },
  { label: 'Time rule', text: 'Time rule: spend under 15s on routine moves; pause on big structural changes.' },
];

export const GameScratchpadCard: React.FC = () => {
  const [note, setNote] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, note);
    } catch {
      // ignore storage errors
    }
  }, [note]);

  const handleCopy = () => {
    if (!note.trim()) return;
    navigator.clipboard.writeText(note).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NotebookPen className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Session Scratchpad
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {note.length} chars
        </span>
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        placeholder="Jot down your opening plan, blunder reminders, or post-game thoughts..."
        className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100 resize-y leading-relaxed"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => setNote((prev) => (prev.trim() ? `${prev.trim()}\n${tpl.text}` : tpl.text))}
              className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 text-[11px] text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!note.trim()}
            className="p-1.5 rounded-md border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40"
            aria-label="Copy scratchpad"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setNote('')}
            disabled={!note}
            className="p-1.5 rounded-md border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40"
            aria-label="Clear scratchpad"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
