import React, { useMemo, useState } from 'react';
import type { BoardState, Move } from '../types/chess';
import {
  analyzePositionStructure,
  boardToAsciiDiagram,
  boardToMarkdownDiagram,
  buildPrintableStudySheetHtml,
} from '../utils/positionalAnalysis';
import { Check, ClipboardCopy, Download, FileText, Shield } from 'lucide-react';

interface PositionalInsightsCardProps {
  state: BoardState;
  fen: string;
  openingName: string;
  moves: Move[];
  flipped?: boolean;
}

export const PositionalInsightsCard: React.FC<PositionalInsightsCardProps> = ({
  state,
  fen,
  openingName,
  moves,
  flipped = false,
}) => {
  const [copiedMode, setCopiedMode] = useState<'ascii' | 'md' | null>(null);
  const [showAsciiPreview, setShowAsciiPreview] = useState(false);

  const report = useMemo(() => analyzePositionStructure(state), [state]);
  const ascii = useMemo(() => boardToAsciiDiagram(state, flipped), [state, flipped]);

  const handleCopy = (mode: 'ascii' | 'md') => {
    const text =
      mode === 'ascii'
        ? ascii
        : boardToMarkdownDiagram(state, openingName, fen, moves, flipped);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode((m) => (m === mode ? null : m)), 2000);
  };

  const handleDownloadStudySheet = () => {
    const html = buildPrintableStudySheetHtml(state, openingName, fen, moves, report);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caissa-study-sheet-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Pawn Structure &amp; Positional Scan
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          Space: {report.controlBalance > 0 ? `White +${report.controlBalance}` : report.controlBalance < 0 ? `Black +${Math.abs(report.controlBalance)}` : 'Equal'}
        </span>
      </div>

      {/* Deterministic Structural Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-stone-200 dark:border-zinc-800 text-stone-500 dark:text-zinc-400">
              <th className="py-1.5 text-left font-medium">Structure</th>
              <th className="py-1.5 text-left font-medium">White</th>
              <th className="py-1.5 text-left font-medium">Black</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 font-mono tabular-nums">
            <tr>
              <td className="py-1.5 font-sans text-stone-600 dark:text-zinc-400">Pawns / Islands</td>
              <td className="py-1.5 text-stone-900 dark:text-zinc-100">
                {report.white.total} / {report.white.islands}
              </td>
              <td className="py-1.5 text-stone-900 dark:text-zinc-100">
                {report.black.total} / {report.black.islands}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-600 dark:text-zinc-400">Passed</td>
              <td className="py-1.5 text-emerald-700 dark:text-emerald-400">
                {report.white.passed.length ? report.white.passed.join(', ') : '—'}
              </td>
              <td className="py-1.5 text-emerald-700 dark:text-emerald-400">
                {report.black.passed.length ? report.black.passed.join(', ') : '—'}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-600 dark:text-zinc-400">Isolated / Doubled</td>
              <td className="py-1.5 text-amber-700 dark:text-amber-300">
                {report.white.isolated.length} iso · {report.white.doubled.length} dbl
              </td>
              <td className="py-1.5 text-amber-700 dark:text-amber-300">
                {report.black.isolated.length} iso · {report.black.doubled.length} dbl
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-600 dark:text-zinc-400">Backward / Outposts</td>
              <td className="py-1.5 text-stone-800 dark:text-zinc-200">
                {report.white.backward.length} bw · {report.white.outposts.length ? report.white.outposts.join(',') : '0'}
              </td>
              <td className="py-1.5 text-stone-800 dark:text-zinc-200">
                {report.black.backward.length} bw · {report.black.outposts.length ? report.black.outposts.join(',') : '0'}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-600 dark:text-zinc-400">King Shelter / B-Pair</td>
              <td className="py-1.5 text-stone-900 dark:text-zinc-100">
                {report.white.kingShelter}% · {report.white.bishopPair ? 'Yes' : 'No'}
              </td>
              <td className="py-1.5 text-stone-900 dark:text-zinc-100">
                {report.black.kingShelter}% · {report.black.bishopPair ? 'Yes' : 'No'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Summary Notes */}
      <ul className="space-y-1 text-xs text-stone-600 dark:text-zinc-400 pt-1">
        {report.summaryNotes.map((note, idx) => (
          <li key={idx} className="leading-snug">
            · {note}
          </li>
        ))}
      </ul>

      {/* Diagram Export Controls */}
      <div className="pt-2 border-t border-stone-200/80 dark:border-zinc-800/80 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleCopy('ascii')}
          className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {copiedMode === 'ascii' ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <ClipboardCopy className="w-3.5 h-3.5" />
          )}
          {copiedMode === 'ascii' ? 'ASCII Copied' : 'Copy ASCII'}
        </button>
        <button
          type="button"
          onClick={() => handleCopy('md')}
          className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {copiedMode === 'md' ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <FileText className="w-3.5 h-3.5" />
          )}
          {copiedMode === 'md' ? 'Markdown Copied' : 'Copy Markdown'}
        </button>
        <button
          type="button"
          onClick={handleDownloadStudySheet}
          className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Study Sheet (.html)
        </button>
        <button
          type="button"
          onClick={() => setShowAsciiPreview((v) => !v)}
          className="ml-auto text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
        >
          {showAsciiPreview ? 'Hide Diagram' : 'Preview ASCII'}
        </button>
      </div>

      {showAsciiPreview && (
        <pre className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono text-[11px] leading-tight overflow-x-auto text-stone-800 dark:text-zinc-200">
          {ascii}
        </pre>
      )}
    </div>
  );
};
