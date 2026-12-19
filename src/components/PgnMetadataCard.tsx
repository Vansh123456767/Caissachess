import React, { useMemo, useState } from 'react';
import type { Move } from '../types/chess';
import { Check, ClipboardCopy, Download, FileSpreadsheet } from 'lucide-react';

interface PgnMetadataCardProps {
  moves: Move[];
  defaultWhite?: string;
  defaultBlack?: string;
  initialResult?: '1-0' | '0-1' | '1/2-1/2' | '*';
}

export const PgnMetadataCard: React.FC<PgnMetadataCardProps> = ({
  moves,
  defaultWhite = 'White',
  defaultBlack = 'Black',
  initialResult = '*',
}) => {
  const [eventName, setEventName] = useState('Caissa Casual Game');
  const [site, setSite] = useState('Caissa Chess Studio');
  const [white, setWhite] = useState(defaultWhite);
  const [black, setBlack] = useState(defaultBlack);
  const [round, setRound] = useState('1');
  const [result, setResult] = useState<'1-0' | '0-1' | '1/2-1/2' | '*'>(initialResult);
  const [copied, setCopied] = useState(false);

  const formattedPgn = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const headers = [
      `[Event "${eventName.trim() || '?'}"]`,
      `[Site "${site.trim() || '?'}"]`,
      `[Date "${today}"]`,
      `[Round "${round.trim() || '?'}"]`,
      `[White "${white.trim() || 'White'}"]`,
      `[Black "${black.trim() || 'Black'}"]`,
      `[Result "${result}"]`,
    ].join('\n');

    const movetext = moves
      .map((m, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${m.san || m.uci || ''}`)
      .join(' ')
      .trim();

    return `${headers}\n\n${movetext ? `${movetext} ${result}` : result}\n`;
  }, [eventName, site, round, white, black, result, moves]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(formattedPgn).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([formattedPgn], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(white || 'white').replace(/\s+/g, '-')}-vs-${(black || 'black').replace(/\s+/g, '-')}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            PGN Header &amp; Tournament Exporter
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        <input
          type="text"
          value={eventName}
          onChange={(e) => setEventName(e.target.value)}
          placeholder="Event"
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        />
        <input
          type="text"
          value={site}
          onChange={(e) => setSite(e.target.value)}
          placeholder="Site"
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        />
        <input
          type="text"
          value={white}
          onChange={(e) => setWhite(e.target.value)}
          placeholder="White player"
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        />
        <input
          type="text"
          value={black}
          onChange={(e) => setBlack(e.target.value)}
          placeholder="Black player"
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        />
        <input
          type="text"
          value={round}
          onChange={(e) => setRound(e.target.value)}
          placeholder="Round"
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        />
        <select
          value={result}
          onChange={(e) => setResult(e.target.value as '1-0' | '0-1' | '1/2-1/2' | '*')}
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
        >
          <option value="*">* Ongoing</option>
          <option value="1-0">1-0 White</option>
          <option value="0-1">0-1 Black</option>
          <option value="1/2-1/2">½-½ Draw</option>
        </select>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          className="flex-1 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold flex items-center justify-center gap-1"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
          {copied ? 'Copied PGN' : 'Copy Full PGN'}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
        >
          <Download className="w-3.5 h-3.5" />
          Download .pgn
        </button>
      </div>
    </div>
  );
};
