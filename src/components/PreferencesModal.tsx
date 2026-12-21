import React, { useState } from 'react';
import {
  BgThemeId,
  BoardBorderId,
  BoardThemeId,
  LanguageCode,
  MoveMethodId,
  PieceSetId,
  SoundThemeId,
  UserPreferences,
} from '../types/chess';
import { LANGUAGES } from '../catalog/i18n';
import { BOARD_THEMES, useResolvedBoardPalette } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { HsvColorPicker } from './HsvColorPicker';
import { soundFX, stopSpeech } from '../utils/sound';
import { AudioVisualizer } from './AudioVisualizer';
import {
  ArrowLeftRight,
  Lock,
  Mic,
  MicOff,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface PreferencesModalProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  onChange: (next: UserPreferences) => void;
  unlockedCosmetics?: string[];
  onOpenEcosystem?: () => void;
}

const PIECE_SETS: { id: PieceSetId; label: string; shopId?: string }[] = [
  { id: 'imperial', label: '3D Chess Game (Brass & Crimson)' },
  { id: 'nature', label: 'Nature Woodland' },
  { id: 'classic', label: '2D Classic (Original)' },
  { id: 'neo', label: 'Neo Slate' },
  { id: 'alpha', label: 'Warm Alpha' },
  { id: 'minimal', label: 'Minimalist' },
  { id: 'neon', label: 'Neon Cyber', shopId: 'piece-neon' },
  { id: 'pixel', label: 'Pixel 8-Bit', shopId: 'piece-pixel' },
  { id: 'marble', label: 'Marble Stone', shopId: 'piece-marble' },
  { id: 'obsidian', label: 'Obsidian Gold', shopId: 'piece-obsidian' },
];

const BG_THEMES: { id: BgThemeId; label: string }[] = [
  { id: 'chesscom', label: 'Chess.com Charcoal' },
  { id: 'clean', label: 'Clean Studio' },
  { id: 'warm-linen', label: 'Warm Linen' },
  { id: 'obsidian-grid', label: 'Subtle Grid' },
  { id: 'forest-slate', label: 'Forest Slate' },
];

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  open,
  onClose,
  prefs,
  onChange,
  unlockedCosmetics = [],
  onOpenEcosystem,
}) => {
  const [boardColorQuery, setBoardColorQuery] = useState('');
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [customTargetSq, setCustomTargetSq] = useState<'light' | 'dark'>('dark');
  const resolvedBoardPalette = useResolvedBoardPalette(prefs.boardTheme, prefs.customBoardColors);

  if (!open) return null;

  const update = (patch: Partial<UserPreferences>) => {
    onChange({ ...prefs, ...patch });
  };

  const allBoardThemeIds = Object.keys(BOARD_THEMES) as BoardThemeId[];
  const filteredBoardThemeIds = boardColorQuery.trim()
    ? allBoardThemeIds.filter((id) =>
        BOARD_THEMES[id].name.toLowerCase().includes(boardColorQuery.trim().toLowerCase())
      )
    : allBoardThemeIds;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto thin-scroll bg-white dark:bg-[#262421] border border-stone-200 dark:border-[#3d3a36] rounded-xl p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-[#3d3a36] pb-3">
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-zinc-100">
              Settings — Appearance, Board Color &amp; Language
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              All preferences are stored locally in your browser. Zero tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player Name & Theme Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Player Name
            </label>
            <input
              type="text"
              value={prefs.username}
              onChange={(e) => update({ username: e.target.value || 'Player' })}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Color Theme
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => update({ theme: 'light' })}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  prefs.theme === 'light'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-stone-200 dark:border-zinc-700'
                }`}
              >
                <Sun className="w-4 h-4" />
                Light
              </button>
              <button
                type="button"
                onClick={() => update({ theme: 'dark' })}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  prefs.theme === 'dark'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-stone-200 dark:border-zinc-700'
                }`}
              >
                <Moon className="w-4 h-4" />
                Dark
              </button>
            </div>
          </div>
        </div>

        {/* Board Color (Custom Color Picker + All Chess.com Board Colors) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-200">
                Board Color ({allBoardThemeIds.length} Chess.com Themes &amp; Custom)
              </label>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                Active: {resolvedBoardPalette.isCustom ? `Custom (${resolvedBoardPalette.light} / ${resolvedBoardPalette.dark})` : resolvedBoardPalette.name}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCustomPickerOpen((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  customPickerOpen || resolvedBoardPalette.isCustom
                    ? 'border-[#81b64c] bg-[#81b64c]/15 text-emerald-700 dark:text-[#a6d672]'
                    : 'border-stone-200 dark:border-[#3d3a36] bg-stone-50 dark:bg-[#1e1c1a] text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-[#34312d]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Custom Picker
              </button>
              <input
                type="search"
                value={boardColorQuery}
                onChange={(e) => setBoardColorQuery(e.target.value)}
                placeholder="Search board colors..."
                aria-label="Search board colors"
                className="w-40 sm:w-48 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-stone-50 dark:bg-[#1e1c1a] text-xs text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {(customPickerOpen || resolvedBoardPalette.isCustom) && (
            <div className="p-3.5 rounded-xl border border-stone-200 dark:border-[#3d3a36] bg-stone-50/70 dark:bg-[#1e1c1a]/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomTargetSq('light')}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                      customTargetSq === 'light'
                        ? 'border-[#81b64c] bg-[#81b64c]/15 text-stone-900 dark:text-zinc-100'
                        : 'border-stone-200 dark:border-[#3d3a36] bg-white dark:bg-[#262421] text-stone-600 dark:text-zinc-300'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-xs border border-stone-300 dark:border-zinc-600"
                      style={{ backgroundColor: resolvedBoardPalette.light }}
                    />
                    Light ({resolvedBoardPalette.light})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomTargetSq('dark')}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                      customTargetSq === 'dark'
                        ? 'border-[#81b64c] bg-[#81b64c]/15 text-stone-900 dark:text-zinc-100'
                        : 'border-stone-200 dark:border-[#3d3a36] bg-white dark:bg-[#262421] text-stone-600 dark:text-zinc-300'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-xs border border-stone-300 dark:border-zinc-600"
                      style={{ backgroundColor: resolvedBoardPalette.dark }}
                    />
                    Dark ({resolvedBoardPalette.dark})
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        customBoardColors: {
                          light: resolvedBoardPalette.dark,
                          dark: resolvedBoardPalette.light,
                        },
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-white dark:bg-[#262421] text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-[#34312d] flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Swap
                  </button>
                  {resolvedBoardPalette.isCustom && (
                    <button
                      type="button"
                      onClick={() => update({ customBoardColors: null })}
                      className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-[#3d3a36] bg-white dark:bg-[#262421] text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-[#34312d] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <HsvColorPicker
                value={
                  customTargetSq === 'light'
                    ? resolvedBoardPalette.light
                    : resolvedBoardPalette.dark
                }
                onChange={(nextHex) =>
                  update({
                    customBoardColors: {
                      light: customTargetSq === 'light' ? nextHex : resolvedBoardPalette.light,
                      dark: customTargetSq === 'dark' ? nextHex : resolvedBoardPalette.dark,
                    },
                  })
                }
                ariaLabelPrefix={customTargetSq === 'light' ? 'Light square' : 'Dark square'}
              />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto thin-scroll pr-1">
            {filteredBoardThemeIds.map((id) => {
              const bt = BOARD_THEMES[id];
              const isSelected = !resolvedBoardPalette.isCustom && prefs.boardTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ boardTheme: id, customBoardColors: null })}
                  className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#81b64c] bg-[#81b64c]/15 dark:bg-[#81b64c]/20'
                      : 'border-stone-200 dark:border-[#3d3a36] hover:bg-stone-50 dark:hover:bg-[#34312d]'
                  }`}
                >
                  <div className="w-7 h-7 rounded overflow-hidden grid grid-cols-2 grid-rows-2 border border-stone-300 dark:border-zinc-600 shrink-0">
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
            {filteredBoardThemeIds.length === 0 && (
              <div className="col-span-full py-4 text-center text-xs text-stone-500 dark:text-zinc-400">
                No board colors match &ldquo;{boardColorQuery}&rdquo;.
              </div>
            )}
          </div>
        </div>

        {/* Custom Piece Sets */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-2">
            Piece Set (Unlock extra sets in the Trophy &amp; Coin Shop)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {PIECE_SETS.map((ps) => {
              const locked = !!ps.shopId && !unlockedCosmetics.includes(ps.shopId);
              return (
                <button
                  key={ps.id}
                  type="button"
                  disabled={locked}
                  onClick={() => update({ pieceSet: ps.id })}
                  className={`p-3 rounded-lg border flex flex-col items-center gap-1.5 transition-colors relative ${
                    locked
                      ? 'opacity-55 cursor-not-allowed border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950'
                      : prefs.pieceSet === ps.id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  {locked && (
                    <span className="absolute top-1.5 right-1.5 text-stone-400" title="Unlock in Trophy Shop">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <ChessPiece color="w" type="n" pieceSet={ps.id} className="w-7 h-7" />
                    <ChessPiece color="b" type="q" pieceSet={ps.id} className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-medium text-stone-800 dark:text-zinc-200">
                    {ps.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Board Border Frame */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
            Board Border Frame
          </label>
          <div className="flex gap-2">
            {([
              { id: 'classic', label: 'Classic Border' },
              { id: 'gold-trim', label: 'Championship Gold', shopId: 'border-gold-trim' },
              { id: 'neon-glow', label: 'Cyber Neon Glow', shopId: 'border-neon-glow' },
            ] as { id: BoardBorderId; label: string; shopId?: string }[]).map((b) => {
              const locked = !!b.shopId && !unlockedCosmetics.includes(b.shopId);
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={locked}
                  onClick={() => update({ boardBorder: b.id })}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 ${
                    locked
                      ? 'opacity-50 cursor-not-allowed border-stone-200 dark:border-zinc-800'
                      : (prefs.boardBorder || 'classic') === b.id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3" />}
                  {b.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Background & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Workspace Background
            </label>
            <div className="grid grid-cols-2 gap-2">
              {BG_THEMES.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => update({ bgTheme: bg.id })}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    prefs.bgTheme === bg.id
                      ? 'border-[#81b64c] bg-[#81b64c]/15 dark:bg-[#81b64c]/20 text-emerald-700 dark:text-[#a6d672]'
                      : 'border-stone-200 dark:border-[#3d3a36] hover:bg-stone-50 dark:hover:bg-[#34312d]'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Interface Language (20 Languages)
            </label>
            <select
              value={prefs.language}
              onChange={(e) => update({ language: e.target.value as LanguageCode })}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-sm"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Audio & Gameplay Input Behavior */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100 dark:border-zinc-800">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                Sound Theme
              </label>
              <button
                type="button"
                onClick={() => soundFX.capture()}
                className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Test Capture
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {([
                ['standard', 'Standard'],
                ['wood', 'Wood'],
                ['futuristic', 'Synth'],
                ['retro', 'Retro'],
                ['shogi', 'Shogi'],
              ] as [SoundThemeId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    update({ soundTheme: id });
                    soundFX.theme = id;
                    soundFX.move();
                  }}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-medium ${
                    (prefs.soundTheme || 'standard') === id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Piece Movement
            </label>
            <div className="flex gap-1.5">
              {([
                ['both', 'Click & Drag'],
                ['click', 'Click Only'],
                ['drag', 'Drag Only'],
              ] as [MoveMethodId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ moveMethod: id })}
                  className={`flex-1 py-1.5 px-2 rounded-lg border text-xs font-medium ${
                    (prefs.moveMethod || 'both') === id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Piece Size
            </label>
            <div className="flex gap-1.5">
              {([
                ['normal', 'Standard'],
                ['large', 'Large'],
              ] as ['normal' | 'large', string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ pieceScale: id })}
                  className={`flex-1 py-1.5 px-2 rounded-lg border text-xs font-medium ${
                    (prefs.pieceScale || 'normal') === id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Audio & Voice Feedback Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => update({ soundEnabled: !prefs.soundEnabled })}
            aria-pressed={prefs.soundEnabled}
            className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors ${
              prefs.soundEnabled
                ? 'border-emerald-600/45 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/40'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {prefs.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-stone-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-stone-800 dark:text-zinc-200 flex items-center gap-2">
                  <span>Sound Effects</span>
                  <AudioVisualizer active={prefs.soundEnabled} size="xs" />
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Hotkey <kbd className="px-1 py-0.2 rounded bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 font-mono text-[10px]">M</kbd>
                </div>
              </div>
            </div>
            <span
              className={`text-[11px] font-mono font-semibold shrink-0 ${
                prefs.soundEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 dark:text-zinc-500'
              }`}
            >
              {prefs.soundEnabled ? 'On' : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextVoice = !prefs.voiceEnabled;
              update({ voiceEnabled: nextVoice });
              if (!nextVoice) stopSpeech();
            }}
            aria-pressed={!!prefs.voiceEnabled}
            className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors ${
              prefs.voiceEnabled
                ? 'border-emerald-600/45 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/40'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {prefs.voiceEnabled ? (
                <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <MicOff className="w-4 h-4 text-stone-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-stone-800 dark:text-zinc-200 flex items-center gap-2">
                  <span>Voice Analysis Reading</span>
                  <AudioVisualizer active={!!prefs.voiceEnabled} variant="ring" size="xs" />
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Hotkey <kbd className="px-1 py-0.2 rounded bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 font-mono text-[10px]">V</kbd>
                </div>
              </div>
            </div>
            <span
              className={`text-[11px] font-mono font-semibold shrink-0 ${
                prefs.voiceEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 dark:text-zinc-500'
              }`}
            >
              {prefs.voiceEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </button>
        </div>

        {/* Lichess Clock, Castling, Blindfold, Takeback & Accessibility Settings */}
        <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-4">
          <div className="text-xs font-bold text-stone-800 dark:text-zinc-200">
            Clock, Rules, 3D &amp; Accessibility
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Castling Input
              </label>
              <select
                value={prefs.castlingStyle || 'both'}
                onChange={(e) => update({ castlingStyle: e.target.value as 'king2' | 'rook' | 'both' })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option value="both">Both (King 2 sq &amp; Onto Rook)</option>
                <option value="king2">Move King Two Squares</option>
                <option value="rook">Move King Onto Rook</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Blindfold Filter
              </label>
              <select
                value={prefs.blindfoldMode || (prefs.blindfoldPieces ? 'all' : 'none')}
                onChange={(e) => {
                  const val = e.target.value as 'none' | 'w' | 'b' | 'all' | 'progressive';
                  update({
                    blindfoldMode: val,
                    blindfoldPieces: val === 'all',
                    progressiveBlindfold: val === 'progressive',
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option value="none">Off (Show all pieces)</option>
                <option value="w">Hide White pieces only</option>
                <option value="b">Hide Black pieces only</option>
                <option value="all">Blindfold All</option>
                <option value="progressive">Progressive (After Move 1)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Auto-Claim 3-Fold / 50-Move
              </label>
              <select
                value={prefs.autoDrawClaim || 'under30'}
                onChange={(e) => update({ autoDrawClaim: e.target.value as 'always' | 'under30' | 'manual' })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option value="always">Always</option>
                <option value="under30">When under 30s left</option>
                <option value="manual">Manual Claim</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Low-Time Audio Alert
              </label>
              <select
                value={prefs.lowTimeAlertSec || 10}
                onChange={(e) => update({ lowTimeAlertSec: Number(e.target.value) as 10 | 15 | 20 | 30 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option value={10}>Under 10s</option>
                <option value={15}>Under 15s</option>
                <option value={20}>Under 20s</option>
                <option value={30}>Under 30s</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Clock Tenths Precision
              </label>
              <select
                value={prefs.tenthsDisplay || 'under10'}
                onChange={(e) => update({ tenthsDisplay: e.target.value as 'always' | 'under10' | 'never' })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option value="under10">Only under 10s</option>
                <option value="always">Always show tenths</option>
                <option value="never">Never</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Takebacks &amp; Auto-Rematch
              </label>
              <div className="flex gap-1.5">
                <select
                  value={prefs.takebackPolicy || 'casual'}
                  onChange={(e) => update({ takebackPolicy: e.target.value as 'never' | 'casual' | 'always' })}
                  className="flex-1 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  title="Takeback Policy"
                >
                  <option value="always">Takeback: Yes</option>
                  <option value="casual">Takeback: Casual</option>
                  <option value="never">Takeback: Never</option>
                </select>
                <select
                  value={prefs.autoRematch || 'manual'}
                  onChange={(e) => update({ autoRematch: e.target.value as 'manual' | 'casual' | 'always' })}
                  className="flex-1 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  title="Auto-Rematch Policy"
                >
                  <option value="manual">Rematch: Manual</option>
                  <option value="casual">Rematch: Auto Casual</option>
                  <option value="always">Rematch: Auto All</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!prefs.board3d}
                onChange={(e) => update({ board3d: e.target.checked })}
                className="accent-emerald-600"
              />
              3D Perspective Board
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!prefs.sanKeyboardInput}
                onChange={(e) => update({ sanKeyboardInput: e.target.checked })}
                className="accent-emerald-600"
              />
              Enter-to-Type SAN Input
            </label>

            <label
              className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer"
              title="Enables ARIA live board readouts and o/p/l hotkeys"
            >
              <input
                type="checkbox"
                checked={!!prefs.screenReaderMode}
                onChange={(e) => update({ screenReaderMode: e.target.checked })}
                className="accent-emerald-600"
              />
              Screen-Reader Blind Mode (o/p/l)
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!prefs.kidMode}
                onChange={(e) => update({ kidMode: e.target.checked })}
                className="accent-emerald-600"
              />
              Kid Mode (Hide Chats &amp; Social)
            </label>
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2 border-t border-stone-100 dark:border-zinc-800">

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showCoordinates}
              onChange={(e) => update({ showCoordinates: e.target.checked })}
              className="accent-emerald-600"
            />
            Board Coordinates
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.highlightLegalMoves}
              onChange={(e) => update({ highlightLegalMoves: e.target.checked })}
              className="accent-emerald-600"
            />
            Show Legal Moves
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showLastMove !== false}
              onChange={(e) => update({ showLastMove: e.target.checked })}
              className="accent-emerald-600"
            />
            Highlight Last Move
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.blindfoldPieces}
              onChange={(e) => update({ blindfoldPieces: e.target.checked })}
              className="accent-emerald-600"
            />
            Blindfold Pieces
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.autoQueen}
              onChange={(e) => update({ autoQueen: e.target.checked })}
              className="accent-emerald-600"
            />
            Always Promote to Queen
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.confirmMove}
              onChange={(e) => update({ confirmMove: e.target.checked })}
              className="accent-emerald-600"
            />
            Move Confirmation
          </label>

          <label
            className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer"
            title="Queue moves while your opponent thinks (Chess.com style). Right-click board to cancel."
          >
            <input
              type="checkbox"
              checked={prefs.premoveEnabled !== false}
              onChange={(e) => update({ premoveEnabled: e.target.checked })}
              className="accent-emerald-600"
            />
            Enable Premoves (Chess.com Style)
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showRatings !== false}
              onChange={(e) => update({ showRatings: e.target.checked })}
              className="accent-emerald-600"
            />
            Show Player Ratings
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.boardFx !== false}
              onChange={(e) => update({ boardFx: e.target.checked })}
              className="accent-emerald-600"
            />
            Capture &amp; Checkmate FX
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.focusMusic}
              onChange={(e) => update({ focusMusic: e.target.checked })}
              className="accent-emerald-600"
            />
            Adaptive Focus Music
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.keyboardCursor}
              onChange={(e) => update({ keyboardCursor: e.target.checked })}
              className="accent-emerald-600"
            />
            Keyboard Cursor (WASD / Space)
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.voiceControl}
              onChange={(e) => update({ voiceControl: e.target.checked })}
              className="accent-emerald-600"
            />
            Voice Move Commands
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={!!prefs.progressiveBlindfold}
              onChange={(e) => update({ progressiveBlindfold: e.target.checked })}
              className="accent-emerald-600"
            />
            Progressive Blindfold (Move 10+)
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.hapticsEnabled !== false}
              onChange={(e) => {
                update({ hapticsEnabled: e.target.checked });
                soundFX.hapticsEnabled = e.target.checked;
                if (e.target.checked) soundFX.vibrate([14]);
              }}
              className="accent-emerald-600"
            />
            Mobile Haptic Vibration
          </label>

          <label
            className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300 cursor-pointer"
            title="BOT accounts are excluded from all leaderboards"
          >
            <input
              type="checkbox"
              checked={!!prefs.isBot}
              onChange={(e) => update({ isBot: e.target.checked })}
              className="accent-emerald-600"
            />
            BOT Account (No Leaderboards)
          </label>
        </div>

        {onOpenEcosystem && (
          <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-3">
            <span className="text-xs text-stone-600 dark:text-zinc-400">
              Manage titles, supporter flair, DGT USB board, API tokens &amp; GDPR data.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEcosystem();
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Account Profile, Titles, DGT Board, API Tokens &amp; GDPR
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 text-[11px] text-stone-500 dark:text-zinc-400">
          Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-mono">?</kbd> anytime for keyboard shortcuts, drag the bottom-right corner of any board to resize it continuously, or hold <kbd className="px-1 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-mono">Shift</kbd> / <kbd className="px-1 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-mono">Alt</kbd> + Right-Click to draw arrows.
        </div>
      </div>
    </div>
  );
};
