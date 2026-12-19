import React, { useEffect, useState } from 'react';
import type {
  ApiTokenRecord,
  AuthUser,
  ChessTitleBadge,
  GameRecord,
  InsightsPrivacy,
  RatingCategory,
  SupporterFlairId,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import { formatRatingWithProvisional } from '../utils/glicko2';
import {
  connectDgtBoard,
  isWebSerialSupported,
  isWebUsbSupported,
  type DgtConnectionStatus,
} from '../utils/dgtBoard';
import {
  buildLocalCloudSnapshot,
  mergeCloudSnapshotIntoLocal,
  pullCloudSyncSnapshot,
  pushCloudSyncSnapshot,
} from '../utils/cloudSync';
import {
  Award,
  Ban,
  Check,
  Cloud,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Umbrella,
  Upload,
  Usb,
  X,
} from 'lucide-react';

interface AccountEcosystemModalProps {
  open: boolean;
  onClose: () => void;
  authUser: AuthUser | null;
  authToken: string | null;
  prefs: UserPreferences;
  onChangePrefs: (next: UserPreferences) => void;
  userRatings: UserRatings;
  games: GameRecord[];
  onAccountClosed?: () => void;
}

const TITLES: { id: ChessTitleBadge | ''; label: string }[] = [
  { id: '', label: 'Untitled' },
  { id: 'GM', label: 'GM — Grandmaster' },
  { id: 'IM', label: 'IM — International Master' },
  { id: 'FM', label: 'FM — FIDE Master' },
  { id: 'CM', label: 'CM — Candidate Master' },
  { id: 'NM', label: 'NM — National Master' },
  { id: 'WGM', label: 'WGM — Woman GM' },
  { id: 'WIM', label: 'WIM — Woman IM' },
  { id: 'LM', label: 'LM — Caissa Life Master' },
];

const FLAIRS: { id: SupporterFlairId; label: string; glyph: string }[] = [
  { id: 'none', label: 'No Flair', glyph: '—' },
  { id: 'wings-emerald', label: 'Emerald Wings', glyph: '🕊' },
  { id: 'wings-gold', label: 'Golden Wings', glyph: '✦' },
  { id: 'patron-crown', label: 'Patron Crown', glyph: '♔' },
  { id: 'caissa-flame', label: 'Caissa Flame', glyph: '🔥' },
];

const VARIANT_KEYS: { key: RatingCategory; label: string }[] = [
  { key: 'ultrabullet', label: 'UltraBullet' },
  { key: 'bullet', label: 'Bullet' },
  { key: 'blitz', label: 'Blitz' },
  { key: 'rapid', label: 'Rapid' },
  { key: 'classical', label: 'Classical' },
  { key: 'chess960', label: 'Chess960' },
  { key: 'crazyhouse', label: 'Crazyhouse' },
  { key: 'atomic', label: 'Atomic' },
  { key: 'antichess', label: 'Antichess' },
  { key: 'horde', label: 'Horde' },
  { key: 'kingOfTheHill', label: 'KOTH' },
  { key: 'threeCheck', label: 'Three-check' },
  { key: 'racingKings', label: 'Racing Kings' },
];

export const AccountEcosystemModal: React.FC<AccountEcosystemModalProps> = ({
  open,
  onClose,
  authUser,
  authToken,
  prefs,
  onChangePrefs,
  userRatings,
  games,
  onAccountClosed,
}) => {
  const [section, setSection] = useState<'profile' | 'hardware' | 'tokens' | 'privacy'>('profile');
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [blockInput, setBlockInput] = useState('');
  const [tokens, setTokens] = useState<ApiTokenRecord[]>([]);
  const [tokenLabel, setTokenLabel] = useState('Personal Bot / NDJSON');
  const [newTokenSecret, setNewTokenSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [fairPlayFlag, setFairPlayFlag] = useState<{ flagged: boolean; reason?: string }>({ flagged: false });
  const [dgtStatus, setDgtStatus] = useState<DgtConnectionStatus>({
    connected: false,
    transport: 'none',
    deviceLabel: 'Disconnected',
  });
  const [dgtDisconnect, setDgtDisconnect] = useState<(() => Promise<void>) | null>(null);
  const [dgtBoardFen, setDgtBoardFen] = useState<string | null>(null);
  const [closeConfirmInput, setCloseConfirmInput] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [cloudUpdatedAt, setCloudUpdatedAt] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : { 'x-caissa-username': prefs.username }),
  };

  useEffect(() => {
    if (!open) return;
    fetch('/api/blocks', { headers: authHeaders })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.blocked)) setBlockedUsers(d.blocked);
      })
      .catch(() => {});

    fetch('/api/account/profile-meta', { headers: authHeaders })
      .then((r) => r.json())
      .then((d) => {
        if (d?.profile) {
          setFairPlayFlag({
            flagged: Boolean(d.profile.fairPlayFlag),
            reason: d.profile.fairPlayReason,
          });
        }
      })
      .catch(() => {});

    if (authToken) {
      fetch('/api/tokens', { headers: authHeaders })
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.tokens)) setTokens(d.tokens);
        })
        .catch(() => {});

      pullCloudSyncSnapshot(authToken).then((res) => {
        if (res.ok && res.updatedAt) setCloudUpdatedAt(res.updatedAt);
      });
    }
  }, [open, authToken, prefs.username]);

  if (!open) return null;

  const saveMeta = async (patch: Partial<UserPreferences>) => {
    const next = { ...prefs, ...patch };
    onChangePrefs(next);
    try {
      await fetch('/api/account/profile-meta', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          title: next.titleBadge || null,
          flair: next.supporterFlair || 'none',
          kidMode: Boolean(next.kidMode),
          insightsPrivacy: next.insightsPrivacy || 'public',
          vacationUntil: next.vacationUntil || null,
        }),
      });
      setStatusNote('Saved account settings.');
    } catch {
      // ignore offline save error
    }
  };

  const handleToggleBlock = async (username: string, action: 'block' | 'unblock') => {
    const clean = username.trim();
    if (!clean) return;
    try {
      const resp = await fetch('/api/blocks', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ username: clean, action }),
      });
      const data = await resp.json();
      if (Array.isArray(data?.blocked)) {
        setBlockedUsers(data.blocked);
        setBlockInput('');
      }
    } catch {
      // ignore
    }
  };

  const handleCreateToken = async () => {
    if (!authToken) {
      setStatusNote('Sign in to generate personal API / Bot tokens.');
      return;
    }
    const resp = await fetch('/api/tokens', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ label: tokenLabel, scopes: ['read:games', 'read:evals', 'bot:play'] }),
    });
    const data = await resp.json().catch(() => ({}));
    if (data?.secretOnce) {
      setNewTokenSecret(data.secretOnce);
      setTokens((prev) => [data.token, ...prev]);
    }
  };

  const handleRevokeToken = async (id: string) => {
    await fetch(`/api/tokens/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    setTokens((prev) => prev.filter((t) => t.id !== id));
  };

  const handleConnectDgt = async (preferUsb: boolean) => {
    const res = await connectDgtBoard({
      preferUsb,
      onBoardFen: (fenBoard) => setDgtBoardFen(fenBoard),
    });
    setDgtStatus(res.status);
    setDgtDisconnect(() => res.disconnect);
  };

  const handleGdprExport = async () => {
    try {
      const resp = await fetch('/api/account/export', { headers: authHeaders });
      const data = await resp.json();
      const bundle = {
        ...data,
        localGames: games,
        ratings: userRatings,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `caissa-gdpr-archive-${prefs.username}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusNote('Downloaded full GDPR JSON + PGN archive.');
    } catch {
      setStatusNote('Unable to export archive right now.');
    }
  };

  const handleCloseAccount = async () => {
    if (closeConfirmInput.trim() !== prefs.username || !authToken) return;
    const resp = await fetch('/api/account/close', {
      method: 'POST',
      headers: authHeaders,
    });
    if (resp.ok) {
      setStatusNote('Account marked closed.');
      onAccountClosed?.();
      onClose();
    }
  };

  const wins = games.filter((g) => (g.userColor === 'w' && g.result === '1-0') || (g.userColor === 'b' && g.result === '0-1')).length;
  const draws = games.filter((g) => g.result === '1/2-1/2').length;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto thin-scroll bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              {prefs.titleBadge && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white font-mono text-xs font-extrabold">
                  {prefs.titleBadge}
                </span>
              )}
              <span>{authUser?.username || prefs.username}</span>
              {prefs.supporterFlair && prefs.supporterFlair !== 'none' && (
                <span title="Supporter Wings Flair">
                  {FLAIRS.find((f) => f.id === prefs.supporterFlair)?.glyph}
                </span>
              )}
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Glicko-2 ratings, trophies, DGT board bridge, API tokens, block list &amp; GDPR controls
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

        {fairPlayFlag.flagged && (
          <div className="p-3 rounded-lg border border-red-400 dark:border-red-800 bg-red-50 dark:bg-red-950/40 flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Fair-Play Assistance Notice:</strong> This account was flagged for computer-assisted play ({fairPlayFlag.reason || 'ACPL & move-time review'}).
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 border-b border-stone-200 dark:border-zinc-800 pb-2">
          {([
            ['profile', 'Ratings, Trophies & Timeline'],
            ['hardware', 'DGT e-Board & Vacation'],
            ['tokens', 'API / Bot Tokens & Blocks'],
            ['privacy', 'GDPR, Kid Mode & Privacy'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                section === id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {section === 'profile' && (
          <div className="space-y-5">
            {/* All 13 Glicko-2 pools including Ultrabullet & Variants */}
            <div>
              <div className="text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-2">
                Glicko-2 Rating Pools (? indicates provisional RD ≥ 110)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VARIANT_KEYS.map(({ key, label }) => {
                  const val = (userRatings[key] as number | undefined) ?? 1500;
                  const entry = userRatings.glicko?.[key] || { r: val, rd: key === 'blitz' || key === 'rapid' ? 85 : 165, vol: 0.06 };
                  const peak = entry.peak || val;
                  return (
                    <div
                      key={key}
                      className="p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950"
                    >
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400">{label}</div>
                      <div className="text-base font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                        {formatRatingWithProvisional(val, entry)}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 tabular-nums">
                        RD {entry.rd.toFixed(0)} · Peak {peak}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Title Badge & Supporter Flair */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
                  FIDE / Caissa Title Badge
                </label>
                <select
                  value={prefs.titleBadge || ''}
                  onChange={(e) => saveMeta({ titleBadge: e.target.value as ChessTitleBadge | '' })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                >
                  {TITLES.map((t) => (
                    <option key={t.id || 'none'} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Supporter Wings Flair
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FLAIRS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => saveMeta({ supporterFlair: f.id })}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                        (prefs.supporterFlair || 'none') === f.id
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-stone-200 dark:border-zinc-800'
                      }`}
                    >
                      {f.glyph} {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Trophy Case & Career Milestones */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5 text-stone-800 dark:text-zinc-200">
                  <Trophy className="w-4 h-4 text-amber-500" /> Tournament Trophies
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2 py-1 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 font-medium">
                    Top 10 Arena Finisher
                  </span>
                  <span className="px-2 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 font-medium">
                    Marathon Participant
                  </span>
                  <span className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-medium">
                    Swiss Podium Contender
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-1.5 text-xs">
                <div className="font-semibold flex items-center gap-1.5 text-stone-800 dark:text-zinc-200">
                  <Award className="w-4 h-4 text-emerald-600" /> Chronological Activity &amp; Milestones
                </div>
                <div className="text-stone-600 dark:text-zinc-400 tabular-nums">
                  {games.length} rated/casual games · {wins} wins · {draws} draws
                </div>
                <div className="space-y-1 max-h-24 overflow-y-auto thin-scroll text-[11px]">
                  {games.slice(0, 5).map((g) => (
                    <div key={g.id} className="flex justify-between gap-2 text-stone-600 dark:text-zinc-400">
                      <span className="truncate">
                        {g.white} vs {g.black} ({g.timeControl})
                      </span>
                      <span className="font-mono font-semibold shrink-0">{g.result}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cross-Device Cloud Sync */}
            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-1.5 text-stone-800 dark:text-zinc-200">
                  <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Cross-Device Account Cloud Sync
                </div>
                <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
                  {cloudUpdatedAt
                    ? `Last synced ${new Date(cloudUpdatedAt).toLocaleString()}`
                    : authToken
                    ? 'Ready to sync'
                    : 'Sign in required'}
                </span>
              </div>
              <p className="text-stone-600 dark:text-zinc-400">
                Synchronize your ratings, XP, coins, opening SRS repertoire, puzzles, traps, and board settings across phone &amp; desktop.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!authToken || cloudBusy}
                  onClick={async () => {
                    if (!authToken) return;
                    setCloudBusy(true);
                    const snap = buildLocalCloudSnapshot({ prefs, userRatings });
                    const res = await pushCloudSyncSnapshot(authToken, snap);
                    setCloudBusy(false);
                    if (res.ok) {
                      setCloudUpdatedAt(res.updatedAt || new Date().toISOString());
                      setStatusNote('Synced local profile, repertoire & ratings to cloud.');
                    } else {
                      setStatusNote(res.error || 'Could not sync to cloud.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Sync Now
                </button>
                <button
                  type="button"
                  disabled={!authToken || cloudBusy}
                  onClick={async () => {
                    if (!authToken) return;
                    setCloudBusy(true);
                    const res = await pullCloudSyncSnapshot(authToken);
                    setCloudBusy(false);
                    if (res.ok && res.snapshot) {
                      mergeCloudSnapshotIntoLocal(res.snapshot);
                      setCloudUpdatedAt(res.updatedAt || res.snapshot.updatedAt);
                      setStatusNote('Restored & merged cloud progress into this device.');
                    } else if (res.ok) {
                      setStatusNote('No cloud backup saved for this account yet.');
                    } else {
                      setStatusNote(res.error || 'Could not fetch cloud backup.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 text-stone-800 dark:text-zinc-200 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Restore from Cloud
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'hardware' && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-stone-800 dark:text-zinc-200">
                  <Usb className="w-4 h-4 text-emerald-600" />
                  DGT Electronic Board Driver (WebSerial / WebUSB)
                </div>
                <span className="font-mono text-[11px] text-stone-500">{dgtStatus.deviceLabel}</span>
              </div>
              <p className="text-stone-600 dark:text-zinc-400">
                Pair a physical DGT Smart Board over Serial (9600 baud) or USB to stream real-time physical board FEN updates directly into Caissa.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleConnectDgt(false)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Connect DGT via WebSerial {isWebSerialSupported() ? '' : '(Unsupported)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleConnectDgt(true)}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 font-semibold"
                >
                  Connect via WebUSB {isWebUsbSupported() ? '' : '(Unsupported)'}
                </button>
                {dgtStatus.connected && dgtDisconnect && (
                  <button
                    type="button"
                    onClick={async () => {
                      await dgtDisconnect();
                      setDgtStatus({ connected: false, transport: 'none', deviceLabel: 'Disconnected' });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
                  >
                    Disconnect
                  </button>
                )}
              </div>
              {dgtStatus.error && (
                <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200">
                  {dgtStatus.error}
                </div>
              )}
              {dgtBoardFen && (
                <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/30 font-mono text-[11px]">
                  Live DGT Board FEN: {dgtBoardFen}
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-stone-800 dark:text-zinc-200">
                <Umbrella className="w-4 h-4 text-sky-600" />
                Correspondence Vacation Freeze
              </div>
              <p className="text-stone-600 dark:text-zinc-400">
                Pause correspondence move clocks across active multi-day matches until your return date.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={prefs.vacationUntil || ''}
                  onChange={(e) => saveMeta({ vacationUntil: e.target.value || null })}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                {prefs.vacationUntil && (
                  <button
                    type="button"
                    onClick={() => saveMeta({ vacationUntil: null })}
                    className="px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 font-medium"
                  >
                    End Vacation Early
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'tokens' && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-3">
              <div className="font-semibold flex items-center gap-1.5 text-stone-800 dark:text-zinc-200">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                Personal API &amp; Bot Scoped Access Tokens (SHA-256 hashed)
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tokenLabel}
                  onChange={(e) => setTokenLabel(e.target.value)}
                  placeholder="Token description (e.g. Lichess Bot)"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={handleCreateToken}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Generate Token
                </button>
              </div>
              {newTokenSecret && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400 dark:border-emerald-800 flex items-center justify-between gap-2">
                  <code className="font-mono text-[11px] break-all">{newTokenSecret}</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(newTokenSecret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1800);
                    }}
                    className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1 shrink-0"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSecret ? 'Copied' : 'Copy Once'}
                  </button>
                </div>
              )}
              <div className="space-y-1.5">
                {tokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="flex items-center justify-between px-3 py-2 rounded border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950"
                  >
                    <div>
                      <div className="font-semibold">{tok.label}</div>
                      <div className="font-mono text-[11px] text-stone-500">
                        {tok.prefix}… · {tok.scopes.join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeToken(tok.id)}
                      className="text-red-600 hover:text-red-700 p-1"
                      title="Revoke token"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {tokens.length === 0 && (
                  <div className="text-stone-500">No active personal tokens generated yet.</div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2.5">
              <div className="font-semibold flex items-center gap-1.5 text-stone-800 dark:text-zinc-200">
                <Ban className="w-4 h-4 text-rose-500" />
                Blocked Players List (Blocks DMs, Challenges &amp; Lobby Chat)
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={blockInput}
                  onChange={(e) => setBlockInput(e.target.value)}
                  placeholder="Username to block..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={() => handleToggleBlock(blockInput, 'block')}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold"
                >
                  Block
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {blockedUsers.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleToggleBlock(u, 'unblock')}
                    className="px-2.5 py-1 rounded border border-stone-300 dark:border-zinc-700 text-xs flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <span>{u}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
                {blockedUsers.length === 0 && (
                  <span className="text-stone-500">No blocked players.</span>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'privacy' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2">
                <div className="font-semibold text-stone-800 dark:text-zinc-200">
                  Chess Insights Privacy
                </div>
                <select
                  value={prefs.insightsPrivacy || 'public'}
                  onChange={(e) => saveMeta({ insightsPrivacy: e.target.value as InsightsPrivacy })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="public">Public (Anyone)</option>
                  <option value="friends">Friends Only</option>
                  <option value="private">Private (Only Me)</option>
                </select>
              </div>

              <div className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2">
                <div className="font-semibold text-stone-800 dark:text-zinc-200">
                  Kid Mode Supervised Lock
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!prefs.kidMode}
                    onChange={(e) => saveMeta({ kidMode: e.target.checked })}
                    className="accent-emerald-600"
                  />
                  <span>Hide live chat rooms, DMs, forums &amp; public social feeds</span>
                </label>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2.5">
              <div className="font-semibold text-stone-800 dark:text-zinc-200">
                GDPR Full Account Data Export
              </div>
              <p className="text-stone-600 dark:text-zinc-400">
                Download your full PGN game history, Glicko-2 ratings, direct messages, blocked accounts, and preferences as portable JSON.
              </p>
              <button
                type="button"
                onClick={handleGdprExport}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download Complete GDPR Archive (.json)
              </button>
            </div>

            {authToken && (
              <div className="p-4 rounded-lg border border-red-300 dark:border-red-900/70 bg-red-50/50 dark:bg-red-950/20 space-y-2">
                <div className="font-semibold text-red-700 dark:text-red-300">
                  Self-Service Account Closure
                </div>
                <p className="text-stone-600 dark:text-zinc-400">
                  Type <strong>{prefs.username}</strong> below to revoke API tokens and close this account cleanly.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={closeConfirmInput}
                    onChange={(e) => setCloseConfirmInput(e.target.value)}
                    placeholder={`Type ${prefs.username}`}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    disabled={closeConfirmInput.trim() !== prefs.username}
                    onClick={handleCloseAccount}
                    className="px-3 py-1.5 rounded-lg bg-red-600 disabled:opacity-40 text-white font-semibold"
                  >
                    Close Account
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {statusNote && (
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 pt-1">
            {statusNote}
          </div>
        )}
      </div>
    </div>
  );
};
