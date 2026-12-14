import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AuthUser,
  ChessVariant,
  NotificationItem,
  ServerDmMessage,
  UserPreferences,
} from '../types/chess';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Send,
  Swords,
  Users,
  X,
} from 'lucide-react';

type PresenceStatus = 'online' | 'playing' | 'study';

interface OnlineUserEntry {
  username: string;
  status: PresenceStatus;
}

interface SocialOverlayBarProps {
  prefs: UserPreferences;
  authUser: AuthUser | null;
  authToken: string | null;
  visitorId: string;
  onNavigateTab: (
    tab: 'play' | 'analysis' | 'puzzles' | 'tournaments' | 'community' | 'tasks' | 'guide'
  ) => void;
  onChallengeFriend: (variant: ChessVariant) => void;
}

type DrawerTab = 'alerts' | 'online' | 'dms';

export const SocialOverlayBar: React.FC<SocialOverlayBarProps> = ({
  prefs,
  authUser,
  authToken,
  visitorId,
  onNavigateTab,
  onChallengeFriend,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('alerts');
  const [myStatus, setMyStatus] = useState<PresenceStatus>('online');
  const [onlineUsers, setOnlineUsers] = useState<OnlineUserEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [messages, setMessages] = useState<ServerDmMessage[]>([]);
  const [dmTo, setDmTo] = useState('');
  const [dmBody, setDmBody] = useState('');
  const [dmError, setDmError] = useState<string | null>(null);
  const [sendingDm, setSendingDm] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  const effectiveUsername = useMemo(
    () => (authUser?.username || prefs.username || visitorId || 'CaissaPlayer').trim(),
    [authUser?.username, prefs.username, visitorId]
  );

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-caissa-username': effectiveUsername,
    };
    if (authToken) {
      h.Authorization = `Bearer ${authToken}`;
    }
    return h;
  }, [authToken, effectiveUsername]);

  const fetchNotifications = useCallback(async () => {
    try {
      const resp = await fetch('/api/notifications', { headers: buildHeaders() });
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data?.notifications)) {
        setNotifications(data.notifications);
      }
    } catch {
      // ignore offline
    }
  }, [buildHeaders]);

  const fetchMessages = useCallback(async () => {
    try {
      const resp = await fetch('/api/messages', { headers: buildHeaders() });
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data?.messages)) {
        setMessages(data.messages);
      }
    } catch {
      // ignore offline
    }
  }, [buildHeaders]);

  useEffect(() => {
    if (prefs.kidMode) return;
    fetchNotifications();
    fetchMessages();
  }, [prefs.kidMode, fetchNotifications, fetchMessages]);

  useEffect(() => {
    if (prefs.kidMode) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/presence`;
    let ws: WebSocket | null = null;
    let closed = false;

    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (closed || !ws) return;
        ws.send(
          JSON.stringify({
            type: 'presence:hello',
            token: authToken || undefined,
            username: effectiveUsername,
            status: myStatus,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data || '{}'));
          if (data?.type === 'presence:roster' && Array.isArray(data.users)) {
            setOnlineUsers(data.users);
          } else if (data?.type === 'notification:new' && data.notification) {
            setNotifications((prev) => [data.notification as NotificationItem, ...prev].slice(0, 40));
          } else if (data?.type === 'dm:received' && data.message) {
            setMessages((prev) => [data.message as ServerDmMessage, ...prev].slice(0, 100));
          }
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      // ignore ws init failure
    }

    return () => {
      closed = true;
      wsRef.current = null;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [prefs.kidMode, authToken, effectiveUsername, myStatus]);

  const handleStatusChange = (nextStatus: PresenceStatus) => {
    setMyStatus(nextStatus);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'presence:status', status: nextStatus }));
    }
  };

  const markNotificationRead = async (id?: string) => {
    setNotifications((prev) =>
      prev.map((n) => (!id || n.id === id ? { ...n, read: true } : n))
    );
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(id ? { id } : {}),
      });
    } catch {
      // ignore offline
    }
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = dmTo.trim();
    const body = dmBody.trim();
    if (!target || !body || sendingDm) return;
    setSendingDm(true);
    setDmError(null);
    try {
      const resp = await fetch('/api/messages', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({ toUser: target, body }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setDmError(data?.error || 'Could not send message.');
      } else if (data?.message) {
        setMessages((prev) => [data.message as ServerDmMessage, ...prev].slice(0, 100));
        setDmBody('');
      }
    } catch {
      setDmError('Network error sending message.');
    } finally {
      setSendingDm(false);
    }
  };

  if (prefs.kidMode) {
    return null;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const peersOnline = onlineUsers.filter(
    (u) => u.username.toLowerCase() !== effectiveUsername.toLowerCase()
  );

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="w-80 sm:w-96 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden flex flex-col max-h-[70vh]">
          <div className="px-3 py-2.5 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2 bg-stone-50 dark:bg-zinc-950">
            <div className="flex items-center gap-1">
              {(
                [
                  ['alerts', `Alerts (${unreadCount})`],
                  ['online', `Online (${onlineUsers.length})`],
                  ['dms', `DMs (${messages.length})`],
                ] as [DrawerTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-2 py-1 rounded-md text-xs font-semibold tabular-nums cursor-pointer ${
                    tab === id
                      ? 'bg-emerald-600 text-white'
                      : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-md text-stone-500 hover:bg-stone-200/70 dark:hover:bg-zinc-800 cursor-pointer"
              aria-label="Close social drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 overflow-y-auto thin-scroll space-y-2.5 text-xs flex-1">
            {tab === 'alerts' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead()}
                      className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-stone-500 dark:text-zinc-400">
                    No notifications yet. Challenges, homework, and DMs appear here.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.linkTab) {
                            onNavigateTab(n.linkTab);
                            setOpen(false);
                          }
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          n.read
                            ? 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/40 text-stone-600 dark:text-zinc-400'
                            : 'border-emerald-600/40 bg-emerald-50/70 dark:bg-emerald-950/30 text-stone-900 dark:text-zinc-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{n.title}</span>
                          <span className="text-[10px] font-mono text-stone-500 dark:text-zinc-400 shrink-0">
                            {n.kind}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-600 dark:text-zinc-400 mt-0.5 line-clamp-2">
                          {n.body}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'online' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
                  <span className="font-semibold text-stone-700 dark:text-zinc-300 truncate">
                    {effectiveUsername}
                  </span>
                  <select
                    value={myStatus}
                    onChange={(e) => handleStatusChange(e.target.value as PresenceStatus)}
                    className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                    aria-label="Your online status"
                  >
                    <option value="online">Online</option>
                    <option value="playing">Playing</option>
                    <option value="study">In Study</option>
                  </select>
                </div>

                {peersOnline.length === 0 ? (
                  <div className="py-5 text-center text-stone-500 dark:text-zinc-400">
                    No other players connected right now. Open another tab or challenge a friend.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {peersOnline.map((u) => (
                      <div
                        key={u.username}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-stone-800 dark:text-zinc-200 truncate">
                            {u.username}
                          </div>
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            {u.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setDmTo(u.username);
                              setTab('dms');
                            }}
                            className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-[11px] font-semibold cursor-pointer"
                          >
                            DM
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onChallengeFriend('standard');
                              setOpen(false);
                            }}
                            className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Swords className="w-3 h-3" />
                            Challenge
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'dms' && (
              <div className="space-y-3">
                <form onSubmit={handleSendDm} className="space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={dmTo}
                      onChange={(e) => setDmTo(e.target.value)}
                      placeholder="Recipient username"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={dmBody}
                      onChange={(e) => setDmBody(e.target.value)}
                      placeholder="Write a direct message..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={sendingDm || !dmTo.trim() || !dmBody.trim()}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {dmError && (
                    <div className="text-[11px] text-rose-600 dark:text-rose-400">{dmError}</div>
                  )}
                </form>

                <div className="space-y-1.5">
                  {messages.length === 0 ? (
                    <div className="py-4 text-center text-stone-500 dark:text-zinc-400">
                      No recent direct messages.
                    </div>
                  ) : (
                    messages.slice(0, 20).map((m) => (
                      <div
                        key={m.id}
                        className="p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-700 dark:text-zinc-300">
                          <span>
                            {m.fromUser} {'->'} {m.toUser}
                          </span>
                          <span className="font-mono text-[10px] text-stone-500 dark:text-zinc-500">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-stone-800 dark:text-zinc-200 mt-0.5 break-words">
                          {m.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          fetchNotifications();
          fetchMessages();
        }}
        className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-800 dark:text-zinc-100 hover:bg-stone-50 dark:hover:bg-zinc-800 shadow-lg text-xs font-semibold flex items-center gap-2.5 tabular-nums cursor-pointer"
        aria-expanded={open}
        aria-label="Toggle live presence, alerts, and messages drawer"
      >
        <span className="flex items-center gap-1">
          <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>{unreadCount}</span>
        </span>
        <span className="text-stone-300 dark:text-zinc-700">·</span>
        <span className="flex items-center gap-1">
          <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{onlineUsers.length}</span>
        </span>
        <span className="text-stone-300 dark:text-zinc-700">·</span>
        <span className="flex items-center gap-1">
          <MessageSquare className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          <span>{messages.length}</span>
        </span>
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
};
