import React, { useMemo, useState } from 'react';
import type { AnalyzedMove, ChessVariant, Move } from '../types/chess';
import { parseFen } from '../engine/chessEngine';
import { Check, Copy, Download, Share2, Sparkles, Trophy, X } from 'lucide-react';

interface MatchHighlightModalProps {
  open: boolean;
  onClose: () => void;
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: string;
  reason?: string;
  variant: ChessVariant;
  timeControl?: string;
  openingName?: string;
  moves: Move[];
  fens: string[];
  accuracy?: { w: number; b: number } | null;
  analyzed?: AnalyzedMove[] | null;
}

const UNICODE_PIECES: Record<string, string> = {
  wp: '♙',
  wn: '♘',
  wb: '♗',
  wr: '♖',
  wq: '♕',
  wk: '♔',
  bp: '♟',
  bn: '♞',
  bb: '♝',
  br: '♜',
  bq: '♛',
  bk: '♚',
};

export const MatchHighlightModal: React.FC<MatchHighlightModalProps> = ({
  open,
  onClose,
  white,
  black,
  whiteElo,
  blackElo,
  result,
  reason,
  variant,
  timeControl = 'Rapid',
  openingName = 'Custom Position',
  moves,
  fens,
  accuracy,
  analyzed,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const summary = useMemo(() => {
    const finalFen = fens[fens.length - 1] || fens[0] || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const finalBoard = parseFen(finalFen, variant);
    const totalMoves = Math.ceil(moves.length / 2);

    let bestMoveText = moves.length ? moves[Math.max(0, moves.length - 1)].san || '' : 'Opening';
    if (analyzed && analyzed.length > 0) {
      const standout =
        analyzed.find((m) => m.classification === 'Brilliant' || m.classification === 'Great') ||
        analyzed.reduce((best, cur) => (cur.cpLoss < best.cpLoss ? cur : best), analyzed[0]);
      bestMoveText = `${Math.ceil(standout.ply / 2)}${standout.ply % 2 === 1 ? '.' : '...'} ${standout.san} (${standout.classification})`;
    }

    const socialText = [
      `♔ Caissa Chess Match Highlight`,
      `${white}${whiteElo ? ` (${whiteElo})` : ''} vs ${black}${blackElo ? ` (${blackElo})` : ''} · ${result}`,
      reason ? `${reason} in ${totalMoves} moves` : `${totalMoves} moves played`,
      `Opening: ${openingName}`,
      accuracy ? `Accuracy: White ${accuracy.w}% · Black ${accuracy.b}%` : null,
      bestMoveText ? `Key Move: ${bestMoveText}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    return { finalBoard, totalMoves, bestMoveText, socialText };
  }, [white, black, whiteElo, blackElo, result, reason, variant, openingName, moves, fens, accuracy, analyzed]);

  if (!open) return null;

  const handleCopySocial = async () => {
    try {
      await navigator.clipboard.writeText(summary.socialText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, '#18181b');
    bg.addColorStop(1, '#064e3b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle border frame
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 1152, 582);

    // Left Mini Board
    const bx = 64;
    const by = 84;
    const sq = 56;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#eeeed2' : '#769656';
        ctx.fillRect(bx + c * sq, by + r * sq, sq, sq);
        const piece = summary.finalBoard.board[r]?.[c];
        if (piece) {
          const sym = UNICODE_PIECES[`${piece.color}${piece.type}`];
          ctx.font = '38px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = piece.color === 'w' ? '#ffffff' : '#18181b';
          ctx.strokeStyle = piece.color === 'w' ? '#18181b' : '#ffffff';
          ctx.lineWidth = 1.5;
          if (piece.color === 'w') ctx.strokeText(sym, bx + c * sq + sq / 2, by + r * sq + sq / 2 + 2);
          ctx.fillText(sym, bx + c * sq + sq / 2, by + r * sq + sq / 2 + 2);
        }
      }
    }

    // Right Editorial Text Column
    const tx = 568;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CAISSA CHESS · MATCH HIGHLIGHT', tx, 112);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(`${white} vs ${black}`, tx, 174);

    ctx.fillStyle = '#d4d4d8';
    ctx.font = '24px monospace';
    ctx.fillText(
      `Result: ${result}${reason ? ` · ${reason}` : ''} · ${summary.totalMoves} Moves`,
      tx,
      224
    );

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Opening: ${openingName.slice(0, 44)}`, tx, 274);
    ctx.fillText(`Format: ${variant.toUpperCase()} · ${timeControl}`, tx, 312);

    if (accuracy) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(tx, 348, 560, 92);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(`White ${accuracy.w}%   |   Black ${accuracy.b}%`, tx + 24, 404);
    }

    if (summary.bestMoveText) {
      ctx.fillStyle = '#fcd34d';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`Standout Moment: ${summary.bestMoveText}`, tx, 492);
    }

    ctx.fillStyle = '#71717a';
    ctx.font = '18px monospace';
    ctx.fillText('Generated offline in Caissa Chess Studio', tx, 562);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `caissa-highlight-${Date.now()}.png`;
    a.click();
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-zinc-100">
            <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Match Replay Story &amp; Highlight Card
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Editorial Story Card */}
        <div className="rounded-xl bg-gradient-to-br from-zinc-900 via-emerald-950 to-zinc-950 text-white p-5 border border-emerald-700/50 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 aspect-square rounded-lg overflow-hidden border border-white/15 grid grid-cols-8 grid-rows-8 shadow-lg max-w-[220px] mx-auto w-full">
            {summary.finalBoard.board.map((row, r) =>
              row.map((sq, c) => (
                <div
                  key={`${r}-${c}`}
                  className="flex items-center justify-center text-base leading-none select-none"
                  style={{ backgroundColor: (r + c) % 2 === 0 ? '#eeeed2' : '#769656' }}
                >
                  {sq ? (
                    <span
                      className={
                        sq.color === 'w'
                          ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]'
                          : 'text-zinc-900'
                      }
                    >
                      {UNICODE_PIECES[`${sq.color}${sq.type}`]}
                    </span>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              <span>{variant} · {timeControl}</span>
              <span>{summary.totalMoves} Moves</span>
            </div>

            <div>
              <h3 className="text-lg font-bold leading-tight">
                {white} vs {black}
              </h3>
              <p className="text-xs text-zinc-300 mt-1">
                {openingName}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase">Result</div>
                <div className="font-mono font-bold text-amber-300 mt-0.5 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  {result}
                </div>
                {reason && <div className="text-[11px] text-zinc-400 truncate">{reason}</div>}
              </div>

              <div className="p-2.5 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase">
                  {accuracy ? 'Accuracy' : 'Key Move'}
                </div>
                <div className="font-mono font-bold text-emerald-300 mt-0.5 tabular-nums">
                  {accuracy ? `${accuracy.w}% / ${accuracy.b}%` : summary.bestMoveText || '—'}
                </div>
                {accuracy && summary.bestMoveText && (
                  <div className="text-[11px] text-zinc-400 truncate">{summary.bestMoveText}</div>
                )}
              </div>
            </div>

            {summary.bestMoveText && (
              <div className="text-xs text-amber-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Standout: {summary.bestMoveText}</span>
              </div>
            )}
          </div>
        </div>

        {/* Share & Download Controls */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopySocial}
            className="px-3.5 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-800 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Summary' : 'Copy Social Summary'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {downloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {downloaded ? 'Saved PNG Card' : 'Download 1200×630 PNG'}
          </button>
        </div>
      </div>
    </div>
  );
};
