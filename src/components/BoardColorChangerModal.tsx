import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, RotateCcw, X } from 'lucide-react';
import { BoardThemeId, PieceColor, PieceType, UserPreferences } from '../types/chess';
import { BOARD_THEMES, useResolvedBoardPalette } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { HsvColorPicker } from './HsvColorPicker';

interface BoardColorChangerModalProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  onChange: (next: UserPreferences) => void;
}

const PREVIEW_PIECES: Record<string, { color: PieceColor; type: PieceType }> = {
  '0,0': { color: 'b', type: 'r' },
  '0,1': { color: 'b', type: 'n' },
  '0,3': { color: 'b', type: 'k' },
  '1,0': { color: 'b', type: 'p' },
  '1,2': { color: 'b', type: 'b' },
  '2,1': { color: 'w', type: 'n' },
  '2,2': { color: 'w', type: 'p' },
  '3,0': { color: 'w', type: 'r' },
  '3,2': { color: 'w', type: 'q' },
  '3,3': { color: 'w', type: 'k' },
};

export const BoardColorChangerModal: React.FC<BoardColorChangerModalProps> = ({
  open,
  onClose,
  prefs,
  onChange,
}) => {
  const [targetSquare, setTargetSquare] = useState<'light' | 'dark'>('dark');
  const [presetQuery, setPresetQuery] = useState('');
  const resolvedPalette = useResolvedBoardPalette(prefs.boardTheme, prefs.customBoardColors);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeHex = targetSquare === 'light' ? resolvedPalette.light : resolvedPalette.dark;

  const handlePickColor = (nextHex: string) => {
    const nextCustom = {
      light: targetSquare === 'light' ? nextHex : resolvedPalette.light,
      dark: targetSquare === 'dark' ? nextHex : resolvedPalette.dark,
    };
    onChange({
      ...prefs,
      customBoardColors: nextCustom,
    });
  };

  const handleSwapColors = () => {
    onChange({
      ...prefs,
      customBoardColors: {
        light: resolvedPalette.dark,
        dark: resolvedPalette.light,
      },
    });
  };

  const handleResetPreset = () => {
    onChange({
      ...prefs,
      customBoardColors: null,
    });
  };

  const allBoardThemeIds = Object.keys(BOARD_THEMES) as BoardThemeId[];
  const filteredPresetIds = presetQuery.trim()
    ? allBoardThemeIds.filter((id) =>
        BOARD_THEMES[id].name.toLowerCase().includes(presetQuery.trim().toLowerCase())
      )
    : allBoardThemeIds;

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto thin-scroll bg-white dark:bg-[#262421] border border-stone-200 dark:border-[#3d3a36] rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Board Color Changer"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-[#3d3a36] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 border border-stone-300 dark:border-zinc-600 shrink-0 shadow-xs">
              <div style={{ backgroundColor: resolvedPalette.light }} />
              <div style={{ backgroundColor: resolvedPalette.dark }} />
              <div style={{ backgroundColor: resolvedPalette.dark }} />
              <div style={{ backgroundColor: resolvedPalette.light }} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-zinc-100 leading-tight">
                Board Color Changer
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Active: {resolvedPalette.isCustom ? 'Custom Colors' : resolvedPalette.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close board color changer"
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#34312d] text-stone-500 dark:text-zinc-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Spectrum Picker + Live 4x4 Preview */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Left: Light/Dark Square Selector + Live 4x4 Preview */}
          <div className="md:col-span-5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTargetSquare('light')}
                className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                  targetSquare === 'light'
                    ? 'border-[#81b64c] bg-[#81b64c]/12 dark:bg-[#81b64c]/18'
                    : 'border-stone-200 dark:border-[#3d3a36] hover:bg-stone-50 dark:hover:bg-[#302e2b]'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-md border border-stone-300 dark:border-zinc-600 shrink-0 shadow-xs"
                  style={{ backgroundColor: resolvedPalette.light }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                    Light
                  </div>
                  <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 uppercase truncate">
                    {resolvedPalette.light}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTargetSquare('dark')}
                className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                  targetSquare === 'dark'
                    ? 'border-[#81b64c] bg-[#81b64c]/12 dark:bg-[#81b64c]/18'
                    : 'border-stone-200 dark:border-[#3d3a36] hover:bg-stone-50 dark:hover:bg-[#302e2b]'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-md border border-stone-300 dark:border-zinc-600 shrink-0 shadow-xs"
                  style={{ backgroundColor: resolvedPalette.dark }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                    Dark
                  </div>
                  <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 uppercase truncate">
                    {resolvedPalette.dark}
                  </div>
                </div>
              </button>
            </div>

            {/* Live 4x4 Preview */}
            <div className="aspect-square w-full max-w-[230px] mx-auto rounded-xl overflow-hidden grid grid-cols-4 grid-rows-4 border border-stone-300 dark:border-[#3d3a36] shadow-md">
              {[0, 1, 2, 3].map((r) =>
                [0, 1, 2, 3].map((c) => {
                  const isLight = (r + c) % 2 === 0;
                  const piece = PREVIEW_PIECES[`${r},${c}`];
                  return (
                    <div
                      key={`${r}-${c}`}
                      onClick={() => setTargetSquare(isLight ? 'light' : 'dark')}
                      title={
                        isLight
                          ? 'Click to edit Light Square color'
                          : 'Click to edit Dark Square color'
                      }
                      style={{
                        backgroundColor: isLight
                          ? resolvedPalette.light
                          : resolvedPalette.dark,
                      }}
                      className="relative flex items-center justify-center cursor-pointer"
                    >
                      {c === 0 && (
                        <span
                          className="absolute top-0.5 left-1 text-[9px] font-mono font-semibold leading-none pointer-events-none"
                          style={{
                            color: isLight
                              ? resolvedPalette.coordLight
                              : resolvedPalette.coordDark,
                          }}
                        >
                          {4 - r}
                        </span>
                      )}
                      {r === 3 && (
                        <span
                          className="absolute bottom-0.5 right-1 text-[9px] font-mono font-semibold leading-none pointer-events-none"
                          style={{
                            color: isLight
                              ? resolvedPalette.coordLight
                              : resolvedPalette.coordDark,
                          }}
                        >
                          {['a', 'b', 'c', 'd'][c]}
                        </span>
                      )}
                      {piece && (
                        <ChessPiece
                          color={piece.color}
                          type={piece.type}
                          pieceSet={prefs.pieceSet}
                          className="w-[82%] h-[82%] pointer-events-none"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Swap & Reset actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwapColors}
                className="flex-1 py-1.5 px-2.5 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-stone-50 dark:bg-[#1e1c1a] hover:bg-stone-100 dark:hover:bg-[#302e2b] text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Swap
              </button>
              {resolvedPalette.isCustom && (
                <button
                  type="button"
                  onClick={handleResetPreset}
                  className="flex-1 py-1.5 px-2.5 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-stone-50 dark:bg-[#1e1c1a] hover:bg-stone-100 dark:hover:bg-[#302e2b] text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Right: HSV Spectrum Color Picker */}
          <div className="md:col-span-7">
            <HsvColorPicker
              value={activeHex}
              onChange={handlePickColor}
              ariaLabelPrefix={targetSquare === 'light' ? 'Light square' : 'Dark square'}
            />
          </div>
        </div>

        {/* Chess.com Preset Swatches */}
        <div className="pt-3 border-t border-stone-200 dark:border-[#3d3a36] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-700 dark:text-zinc-200">
              Chess.com Presets ({allBoardThemeIds.length})
            </span>
            <input
              type="search"
              value={presetQuery}
              onChange={(e) => setPresetQuery(e.target.value)}
              placeholder="Search presets..."
              aria-label="Search board presets"
              className="w-44 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-stone-50 dark:bg-[#1e1c1a] text-xs text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#81b64c]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto thin-scroll pr-1">
            {filteredPresetIds.map((id) => {
              const bt = BOARD_THEMES[id];
              const isSelected = !resolvedPalette.isCustom && prefs.boardTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...prefs,
                      boardTheme: id,
                      customBoardColors: null,
                    })
                  }
                  className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#81b64c] bg-[#81b64c]/15 dark:bg-[#81b64c]/20'
                      : 'border-stone-200 dark:border-[#3d3a36] hover:bg-stone-50 dark:hover:bg-[#34312d]'
                  }`}
                >
                  <div className="w-6 h-6 rounded overflow-hidden grid grid-cols-2 grid-rows-2 border border-stone-300 dark:border-zinc-600 shrink-0">
                    <div style={{ backgroundColor: bt.light }} />
                    <div style={{ backgroundColor: bt.dark }} />
                    <div style={{ backgroundColor: bt.dark }} />
                    <div style={{ backgroundColor: bt.light }} />
                  </div>
                  <span className="text-xs font-medium text-stone-800 dark:text-zinc-200 truncate">
                    {bt.name}
                  </span>
                </button>
              );
            })}
            {filteredPresetIds.length === 0 && (
              <div className="col-span-full py-3 text-center text-xs text-stone-500 dark:text-zinc-400">
                No presets match &ldquo;{presetQuery}&rdquo;.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
