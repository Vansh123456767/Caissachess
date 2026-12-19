import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { Express, NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { WebSocket, WebSocketServer } from 'ws';
import { parsePgn } from './src/engine/chessEngine.ts';
import type {
  ApiTokenRecord,
  BroadcastBoard,
  BroadcastEvent,
  ChessTitleBadge,
  HomeworkAssignment,
  NotificationItem,
  Puzzle,
  ServerDmMessage,
  SupporterFlairId,
} from './src/types/chess.ts';

export interface FeatureDeps {
  db: DatabaseSync;
  app: Express;
  curatedPuzzles: Puzzle[];
  resolveAuthFromToken: (token: string | null | undefined) => {
    id: string;
    username: string;
    rating: number;
    createdAt: string;
    plan?: string;
    isBot?: boolean;
  } | null;
  checkApiRateLimit: (
    req: Request,
    res: Response,
    scope: string,
    maxRequests?: number,
    windowMs?: number
  ) => boolean;
  createSocketRateLimiter: (maxMessages: number, windowMs: number) => () => boolean;
  onUserNotification?: (username: string, notification: NotificationItem) => void;
}

function isPrivateIpAddress(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // AWS/GCP metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast/reserved
    return false;
  }
  if (net.isIPv6(cleaned)) {
    const low = cleaned.toLowerCase();
    if (
      low === '::' ||
      low === '::1' ||
      low.startsWith('fc') ||
      low.startsWith('fd') ||
      low.startsWith('fe80') ||
      low.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export async function assertSafePublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// or https:// PGN URLs are permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Private or internal hostnames cannot be fetched.');
  }
  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      throw new Error('Private IP ranges are blocked.');
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIpAddress(r.address))) {
    throw new Error('Target domain resolved to a blocked network range.');
  }
  return parsed;
}

function parseMultiGamePgnText(pgnRaw: string): BroadcastBoard[] {
  const chunks = pgnRaw
    .split(/\r?\n(?=\[Event\s+")/)
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 24);
  const boards: BroadcastBoard[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const parsed = parsePgn(chunks[i]);
    const fen = parsed.fens[parsed.fens.length - 1] || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const lastSan = parsed.moves[parsed.moves.length - 1]?.san;
    boards.push({
      id: `bd-${i + 1}`,
      round: Number(parsed.headers.Round) || 1,
      white: parsed.headers.White || `Player ${i * 2 + 1}`,
      whiteTitle: parsed.headers.WhiteTitle || undefined,
      whiteFed: parsed.headers.WhiteFideId ? 'FIDE' : parsed.headers.WhiteFed || 'INT',
      whiteElo: Number(parsed.headers.WhiteElo) || undefined,
      black: parsed.headers.Black || `Player ${i * 2 + 2}`,
      blackTitle: parsed.headers.BlackTitle || undefined,
      blackFed: parsed.headers.BlackFideId ? 'FIDE' : parsed.headers.BlackFed || 'INT',
      blackElo: Number(parsed.headers.BlackElo) || undefined,
      result: parsed.result || '*',
      evalCp: 0,
      fen,
      pgn: chunks[i],
      lastMoveSan: lastSan,
    });
  }
  return boards;
}

const VALID_TITLES = new Set<ChessTitleBadge>(['GM', 'IM', 'FM', 'CM', 'NM', 'WGM', 'WIM', 'WFM', 'LM']);
const VALID_FLAIRS = new Set<SupporterFlairId>([
  'none',
  'wings-emerald',
  'wings-gold',
  'patron-crown',
  'caissa-flame',
]);

export function registerServerFeatures(deps: FeatureDeps): {
  upgradeWebSocket: (pathname: string, req: import('node:http').IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => boolean;
  pushNotification: (username: string, item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>) => NotificationItem;
  isUserBlocked: (a: string, b: string) => boolean;
} {
  const { db, app, curatedPuzzles, resolveAuthFromToken, checkApiRateLimit, createSocketRateLimiter } = deps;

  db.exec(`
    CREATE TABLE IF NOT EXISTS direct_messages (
      id TEXT PRIMARY KEY,
      from_user TEXT NOT NULL,
      to_user TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_dm_pair ON direct_messages(from_user, to_user, created_at);

    CREATE TABLE IF NOT EXISTS user_blocks (
      blocker TEXT NOT NULL,
      blocked TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker, blocked)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_tab TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(username, created_at);

    CREATE TABLE IF NOT EXISTS api_tokens (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      label TEXT NOT NULL,
      prefix TEXT NOT NULL,
      token_hash TEXT UNIQUE NOT NULL,
      scopes_json TEXT NOT NULL,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cloud_evals (
      fen_key TEXT PRIMARY KEY,
      depth INTEGER NOT NULL,
      multipv_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS puzzle_votes (
      puzzle_id TEXT PRIMARY KEY,
      up_count INTEGER NOT NULL DEFAULT 0,
      down_count INTEGER NOT NULL DEFAULT 0,
      reports_count INTEGER NOT NULL DEFAULT 0,
      user_votes_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS homework_assignments (
      id TEXT PRIMARY KEY,
      coach TEXT NOT NULL,
      student TEXT NOT NULL,
      title TEXT NOT NULL,
      theme_or_study_id TEXT NOT NULL,
      target_count INTEGER NOT NULL,
      completed_count INTEGER NOT NULL DEFAULT 0,
      completed_ids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS broadcast_sources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      pgn_url TEXT,
      status TEXT NOT NULL,
      last_synced_at TEXT,
      rounds_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_extended_profiles (
      username_lower TEXT PRIMARY KEY,
      title TEXT,
      flair TEXT NOT NULL DEFAULT 'none',
      kid_mode INTEGER NOT NULL DEFAULT 0,
      insights_privacy TEXT NOT NULL DEFAULT 'public',
      fair_play_flag INTEGER NOT NULL DEFAULT 0,
      fair_play_reason TEXT,
      vacation_until TEXT,
      glicko_json TEXT,
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_cloud_sync (
      username_lower TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Seed default live broadcast & weekly puzzle votes on clean DB
  const existingBc = db.prepare('SELECT COUNT(*) as c FROM broadcast_sources').get() as { c: number };
  if (!existingBc || existingBc.c === 0) {
    const seedPgn = `[Event "Caissa SuperGM Classic"]
[White "Carlsen, M"]
[WhiteTitle "GM"]
[WhiteFed "NOR"]
[WhiteElo "2832"]
[Black "Firouzja, A"]
[BlackTitle "GM"]
[BlackFed "FRA"]
[BlackElo "2767"]
[Round "1"]
[Result "*"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. d3 b5 7. Bb3 d6 8. a4 *

[Event "Caissa SuperGM Classic"]
[White "Gukesh, D"]
[WhiteTitle "GM"]
[WhiteFed "IND"]
[WhiteElo "2783"]
[Black "Nakamura, H"]
[BlackTitle "GM"]
[BlackFed "USA"]
[BlackElo "2802"]
[Round "1"]
[Result "*"]

1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 *`;
    const rounds = parseMultiGamePgnText(seedPgn);
    if (rounds[0]) rounds[0].evalCp = 24;
    if (rounds[1]) rounds[1].evalCp = -12;
    db.prepare(
      'INSERT OR REPLACE INTO broadcast_sources (id, title, pgn_url, status, last_synced_at, rounds_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'bc-supergm-1',
      'Caissa SuperGM Invitations 2026',
      '',
      'live',
      new Date().toISOString(),
      JSON.stringify(rounds)
    );
  }

  function extractActor(req: Request): {
    username: string;
    isGuest: boolean;
    id: string;
    plan?: string;
    createdAt?: string;
  } {
    const header = req.headers.authorization;
    const token = header && header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (token && token.startsWith('caissa_pat_')) {
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      const row = db
        .prepare('SELECT id, username FROM api_tokens WHERE token_hash = ?')
        .get(hash) as { id: string; username: string } | undefined;
      if (row) {
        db.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').run(
          new Date().toISOString(),
          row.id
        );
        return { username: row.username, isGuest: false, id: `tok_${row.id}` };
      }
    }
    const authUser = resolveAuthFromToken(token);
    if (authUser) {
      return {
        username: authUser.username,
        isGuest: false,
        id: authUser.id,
        plan: authUser.plan,
        createdAt: authUser.createdAt,
      };
    }
    const guestHeader = String(req.headers['x-caissa-username'] || '').trim().slice(0, 40);
    return { username: guestHeader || 'CaissaPlayer', isGuest: true, id: 'guest' };
  }

  function requireSignedIn(req: Request, res: Response): {
    username: string;
    id: string;
    plan?: string;
    createdAt?: string;
  } | null {
    const actor = extractActor(req);
    if (actor.isGuest) {
      res.status(401).json({ error: 'Sign in required for this action.' });
      return null;
    }
    return actor;
  }

  // ==================== REAL-TIME PRESENCE + DM + NOTIFICATIONS WS (/ws/presence) ====================
  const wssPresence = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const presenceSockets = new Map<string, Set<WebSocket>>(); // usernameLower -> Set<WebSocket>
  const presenceStatusMap = new Map<string, 'online' | 'playing' | 'study'>();

  const broadcastPresenceList = () => {
    const onlineUsers = Array.from(presenceSockets.entries())
      .filter(([, socks]) => socks.size > 0)
      .map(([u]) => ({ username: u, status: presenceStatusMap.get(u) || 'online' }));
    const msg = JSON.stringify({ type: 'presence:roster', users: onlineUsers });
    for (const socks of presenceSockets.values()) {
      for (const s of socks) {
        if (s.readyState === WebSocket.OPEN) s.send(msg);
      }
    }
  };

  function pushNotification(
    username: string,
    item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
  ): NotificationItem {
    const cleanUser = username.trim();
    const full: NotificationItem = {
      id: `nt-${crypto.randomUUID().slice(0, 10)}`,
      username: cleanUser,
      kind: item.kind,
      title: item.title.slice(0, 120),
      body: item.body.slice(0, 280),
      linkTab: item.linkTab,
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      'INSERT INTO notifications (id, username, kind, title, body, link_tab, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(
      full.id,
      cleanUser.toLowerCase(),
      full.kind,
      full.title,
      full.body,
      full.linkTab || null,
      full.createdAt
    );
    const socks = presenceSockets.get(cleanUser.toLowerCase());
    if (socks) {
      const payload = JSON.stringify({ type: 'notification:new', notification: full });
      for (const s of socks) {
        if (s.readyState === WebSocket.OPEN) s.send(payload);
      }
    }
    deps.onUserNotification?.(cleanUser, full);
    return full;
  }

  function isUserBlocked(a: string, b: string): boolean {
    const al = a.trim().toLowerCase();
    const bl = b.trim().toLowerCase();
    if (!al || !bl) return false;
    const row = db
      .prepare(
        'SELECT 1 as ok FROM user_blocks WHERE (blocker = ? AND blocked = ?) OR (blocker = ? AND blocked = ?) LIMIT 1'
      )
      .get(al, bl, bl, al) as { ok?: number } | undefined;
    return Boolean(row?.ok);
  }

  wssPresence.on('connection', (ws) => {
    let attachedUserLower: string | null = null;
    const allowMsg = createSocketRateLimiter(25, 10_000);

    ws.on('message', (raw) => {
      if (!allowMsg()) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          username?: string;
          status?: 'online' | 'playing' | 'study';
        };
        if (msg.type === 'presence:hello') {
          const authUser = resolveAuthFromToken(msg.token);
          const uname = (authUser?.username || msg.username || '').trim().slice(0, 40);
          if (!uname) return;
          const lower = uname.toLowerCase();
          attachedUserLower = lower;
          if (!presenceSockets.has(lower)) presenceSockets.set(lower, new Set());
          presenceSockets.get(lower)!.add(ws);
          if (msg.status === 'playing' || msg.status === 'study' || msg.status === 'online') {
            presenceStatusMap.set(lower, msg.status);
          }
          broadcastPresenceList();
        } else if (msg.type === 'presence:status' && attachedUserLower) {
          if (msg.status === 'playing' || msg.status === 'study' || msg.status === 'online') {
            presenceStatusMap.set(attachedUserLower, msg.status);
            broadcastPresenceList();
          }
        }
      } catch {
        // ignore invalid json
      }
    });

    ws.on('close', () => {
      if (attachedUserLower && presenceSockets.has(attachedUserLower)) {
        const set = presenceSockets.get(attachedUserLower)!;
        set.delete(ws);
        if (set.size === 0) {
          presenceSockets.delete(attachedUserLower);
          presenceStatusMap.delete(attachedUserLower);
        }
        broadcastPresenceList();
      }
    });
  });

  // ==================== STUDY LIVE SYNC WEBSOCKET (/ws/study) ====================
  const wssStudy = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const studyRooms = new Map<string, Set<WebSocket>>();

  wssStudy.on('connection', (ws) => {
    let joinedStudyId: string | null = null;
    const allowMsg = createSocketRateLimiter(40, 5_000);

    ws.on('message', (raw) => {
      if (!allowMsg()) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          studyId?: string;
          chapterId?: string;
          ply?: number;
          hostName?: string;
          arrows?: unknown[];
          squares?: unknown[];
        };
        if (msg.type === 'study:join' && typeof msg.studyId === 'string') {
          const id = msg.studyId.trim().slice(0, 64);
          if (!id) return;
          if (joinedStudyId && studyRooms.has(joinedStudyId)) {
            studyRooms.get(joinedStudyId)!.delete(ws);
          }
          joinedStudyId = id;
          if (!studyRooms.has(id)) studyRooms.set(id, new Set());
          studyRooms.get(id)!.add(ws);
          const count = studyRooms.get(id)!.size;
          const peerMsg = JSON.stringify({ type: 'study:peers', studyId: id, count });
          for (const s of studyRooms.get(id)!) {
            if (s.readyState === WebSocket.OPEN) s.send(peerMsg);
          }
          return;
        }
        if (msg.type === 'study:sync_cursor' && joinedStudyId) {
          const peers = studyRooms.get(joinedStudyId);
          if (!peers) return;
          const out = JSON.stringify({
            type: 'study:sync_cursor',
            studyId: joinedStudyId,
            chapterId: typeof msg.chapterId === 'string' ? msg.chapterId.slice(0, 64) : '',
            ply: typeof msg.ply === 'number' && Number.isInteger(msg.ply) ? msg.ply : 0,
            hostName: typeof msg.hostName === 'string' ? msg.hostName.slice(0, 40) : 'Host',
            arrows: Array.isArray(msg.arrows) ? msg.arrows.slice(0, 12) : [],
            squares: Array.isArray(msg.squares) ? msg.squares.slice(0, 16) : [],
          });
          for (const s of peers) {
            if (s !== ws && s.readyState === WebSocket.OPEN) s.send(out);
          }
        }
      } catch {
        // ignore
      }
    });

    ws.on('close', () => {
      if (joinedStudyId && studyRooms.has(joinedStudyId)) {
        const peers = studyRooms.get(joinedStudyId)!;
        peers.delete(ws);
        if (peers.size === 0) studyRooms.delete(joinedStudyId);
      }
    });
  });

  // ==================== PRIVATE FRIEND PUZZLE RACER WEBSOCKET (/ws/racer) ====================
  interface RacerParticipant {
    ws: WebSocket;
    name: string;
    score: number;
    finished: boolean;
  }
  interface RacerRoom {
    id: string;
    hostName: string;
    status: 'lobby' | 'racing' | 'finished';
    puzzles: Puzzle[];
    participants: Map<WebSocket, RacerParticipant>;
    endsAt?: number;
    timer?: ReturnType<typeof setTimeout>;
  }

  const wssRacer = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const racerRooms = new Map<string, RacerRoom>();

  const broadcastRacerState = (room: RacerRoom) => {
    const standings = Array.from(room.participants.values())
      .map((p) => ({ name: p.name, score: p.score, finished: p.finished }))
      .sort((a, b) => b.score - a.score);
    const payload = JSON.stringify({
      type: 'racer:state',
      roomId: room.id,
      hostName: room.hostName,
      status: room.status,
      endsAt: room.endsAt || null,
      standings,
      puzzles: room.status === 'racing' ? room.puzzles : undefined,
    });
    for (const p of room.participants.keys()) {
      if (p.readyState === WebSocket.OPEN) p.send(payload);
    }
  };

  wssRacer.on('connection', (ws) => {
    let activeRacerId: string | null = null;
    const allowMsg = createSocketRateLimiter(30, 10_000);

    ws.on('message', (raw) => {
      if (!allowMsg()) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          roomId?: string;
          name?: string;
          token?: string;
          score?: number;
        };
        const auth = resolveAuthFromToken(msg.token);
        const cleanName = (auth?.username || msg.name || 'Racer').trim().slice(0, 32);

        if (msg.type === 'racer:create') {
          const id = `rc-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
          const shuffled = [...curatedPuzzles].sort(() => Math.random() - 0.5).slice(0, 20);
          const room: RacerRoom = {
            id,
            hostName: cleanName,
            status: 'lobby',
            puzzles: shuffled,
            participants: new Map([[ws, { ws, name: cleanName, score: 0, finished: false }]]),
          };
          racerRooms.set(id, room);
          activeRacerId = id;
          broadcastRacerState(room);
          return;
        }

        if (msg.type === 'racer:join' && typeof msg.roomId === 'string') {
          const room = racerRooms.get(msg.roomId.trim().toUpperCase());
          if (!room) {
            ws.send(JSON.stringify({ type: 'racer:error', error: 'Racer room not found.' }));
            return;
          }
          if (room.participants.size >= 10) {
            ws.send(JSON.stringify({ type: 'racer:error', error: 'Racer room is full (max 10).' }));
            return;
          }
          activeRacerId = room.id;
          room.participants.set(ws, { ws, name: cleanName, score: 0, finished: false });
          broadcastRacerState(room);
          return;
        }

        const room = activeRacerId ? racerRooms.get(activeRacerId) : null;
        if (!room) return;

        if (msg.type === 'racer:start' && room.status === 'lobby') {
          room.status = 'racing';
          room.endsAt = Date.now() + 90_000;
          room.timer = setTimeout(() => {
            room.status = 'finished';
            for (const p of room.participants.values()) p.finished = true;
            broadcastRacerState(room);
          }, 90_000);
          broadcastRacerState(room);
          return;
        }

        if (msg.type === 'racer:progress' && room.status === 'racing') {
          const me = room.participants.get(ws);
          if (me) {
            me.score = Math.max(0, Math.min(50, Math.round(Number(msg.score) || 0)));
            broadcastRacerState(room);
          }
        }
      } catch {
        // ignore
      }
    });

    ws.on('close', () => {
      if (activeRacerId && racerRooms.has(activeRacerId)) {
        const room = racerRooms.get(activeRacerId)!;
        room.participants.delete(ws);
        if (room.participants.size === 0) {
          if (room.timer) clearTimeout(room.timer);
          racerRooms.delete(activeRacerId);
        } else {
          broadcastRacerState(room);
        }
      }
    });
  });

  // ==================== REST ENDPOINTS FOR 100 LICHESS FEATURES ====================

  // 1) 1-on-1 Direct Messaging Inbox
  app.get('/api/messages', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const peer = typeof req.query.with === 'string' ? req.query.with.trim() : '';
    const me = actor.username.toLowerCase();

    if (peer) {
      const peerLower = peer.toLowerCase();
      const rows = db
        .prepare(
          `SELECT id, from_user, to_user, body, created_at, read_at
           FROM direct_messages
           WHERE (LOWER(from_user) = ? AND LOWER(to_user) = ?)
              OR (LOWER(from_user) = ? AND LOWER(to_user) = ?)
           ORDER BY created_at ASC LIMIT 200`
        )
        .all(me, peerLower, peerLower, me) as Record<string, unknown>[];

      const messages: ServerDmMessage[] = rows.map((r) => ({
        id: String(r.id),
        fromUser: String(r.from_user),
        toUser: String(r.to_user),
        body: String(r.body),
        createdAt: String(r.created_at),
        readAt: r.read_at ? String(r.read_at) : null,
      }));
      res.json({ messages });
      return;
    }

    const recent = db
      .prepare(
        `SELECT id, from_user, to_user, body, created_at, read_at
         FROM direct_messages
         WHERE LOWER(from_user) = ? OR LOWER(to_user) = ?
         ORDER BY created_at DESC LIMIT 200`
      )
      .all(me, me) as Record<string, unknown>[];
    res.json({
      messages: recent.map((r) => ({
        id: String(r.id),
        fromUser: String(r.from_user),
        toUser: String(r.to_user),
        body: String(r.body),
        createdAt: String(r.created_at),
        readAt: r.read_at ? String(r.read_at) : null,
      })),
    });
  });

  app.post('/api/messages', (req: Request, res: Response) => {
    if (!checkApiRateLimit(req, res, 'dm', 30, 60_000)) return;
    const actor = extractActor(req);
    const toUser = typeof req.body?.toUser === 'string' ? req.body.toUser.trim().slice(0, 48) : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 600) : '';
    if (!toUser || !body) {
      res.status(400).json({ error: 'Recipient and message body are required.' });
      return;
    }
    if (isUserBlocked(actor.username, toUser)) {
      res.status(403).json({ error: 'Messaging blocked between these accounts.' });
      return;
    }
    const msg: ServerDmMessage = {
      id: `dm-${crypto.randomUUID().slice(0, 10)}`,
      fromUser: actor.username,
      toUser,
      body,
      createdAt: new Date().toISOString(),
      readAt: null,
    };
    db.prepare(
      'INSERT INTO direct_messages (id, from_user, to_user, body, created_at, read_at) VALUES (?, ?, ?, ?, ?, NULL)'
    ).run(msg.id, msg.fromUser, msg.toUser, msg.body, msg.createdAt);

    // Push live DM over WS + Notification
    const socks = presenceSockets.get(toUser.toLowerCase());
    if (socks) {
      const payload = JSON.stringify({ type: 'dm:received', message: msg });
      for (const s of socks) {
        if (s.readyState === WebSocket.OPEN) s.send(payload);
      }
    }
    pushNotification(toUser, {
      username: toUser,
      kind: 'dm',
      title: `Message from ${actor.username}`,
      body: body.slice(0, 120),
      linkTab: 'community',
    });

    res.status(201).json({ message: msg });
  });

  // 2) Persistent User Block List
  app.get('/api/blocks', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const rows = db
      .prepare('SELECT blocked, created_at FROM user_blocks WHERE blocker = ? ORDER BY created_at DESC')
      .all(actor.username.toLowerCase()) as { blocked: string; created_at: string }[];
    res.json({ blocked: rows.map((r) => r.blocked) });
  });

  app.post('/api/blocks', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const target = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const action = req.body?.action === 'unblock' ? 'unblock' : 'block';
    if (!target || target === actor.username.toLowerCase()) {
      res.status(400).json({ error: 'Invalid target username.' });
      return;
    }
    if (action === 'unblock') {
      db.prepare('DELETE FROM user_blocks WHERE blocker = ? AND blocked = ?').run(
        actor.username.toLowerCase(),
        target
      );
    } else {
      db.prepare(
        'INSERT OR REPLACE INTO user_blocks (blocker, blocked, created_at) VALUES (?, ?, ?)'
      ).run(actor.username.toLowerCase(), target, new Date().toISOString());
    }
    const rows = db
      .prepare('SELECT blocked FROM user_blocks WHERE blocker = ?')
      .all(actor.username.toLowerCase()) as { blocked: string }[];
    res.json({ blocked: rows.map((r) => r.blocked) });
  });

  // 3) Cross-Tab Notification Bell Center
  app.get('/api/notifications', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const rows = db
      .prepare(
        'SELECT id, username, kind, title, body, link_tab, is_read, created_at FROM notifications WHERE username = ? ORDER BY created_at DESC LIMIT 40'
      )
      .all(actor.username.toLowerCase()) as Record<string, unknown>[];
    res.json({
      notifications: rows.map((r) => ({
        id: String(r.id),
        username: String(r.username),
        kind: String(r.kind),
        title: String(r.title),
        body: String(r.body),
        linkTab: r.link_tab ? String(r.link_tab) : undefined,
        read: Boolean(r.is_read),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.post('/api/notifications/read', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (id) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND username = ?').run(
        id,
        actor.username.toLowerCase()
      );
    } else {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE username = ?').run(
        actor.username.toLowerCase()
      );
    }
    res.json({ ok: true });
  });

  // 4) Personal API / Bot Scoped Tokens (SHA-256 hashed at rest)
  app.get('/api/tokens', (req: Request, res: Response) => {
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    const rows = db
      .prepare(
        'SELECT id, label, prefix, scopes_json, last_used_at, created_at FROM api_tokens WHERE username = ? ORDER BY created_at DESC'
      )
      .all(actor.username) as Record<string, unknown>[];
    const tokens: ApiTokenRecord[] = rows.map((r) => ({
      id: String(r.id),
      label: String(r.label),
      prefix: String(r.prefix),
      scopes: JSON.parse(String(r.scopes_json || '["read"]')) as string[],
      lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
      createdAt: String(r.created_at),
    }));
    res.json({ tokens });
  });

  app.post('/api/tokens', (req: Request, res: Response) => {
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 48) : 'Bot / Export Token';
    const rawScopes = Array.isArray(req.body?.scopes) ? req.body.scopes : ['read:games', 'bot:play'];
    const scopes = rawScopes
      .filter((s: unknown): s is string => typeof s === 'string')
      .slice(0, 6);

    const rawSecret = `caissa_pat_${crypto.randomBytes(20).toString('hex')}`;
    const tokenHash = crypto.createHash('sha256').update(rawSecret).digest('hex');
    const prefix = rawSecret.slice(0, 18);
    const id = `tok-${crypto.randomUUID().slice(0, 10)}`;
    const createdAt = new Date().toISOString();

    db.prepare(
      'INSERT INTO api_tokens (id, username, label, prefix, token_hash, scopes_json, last_used_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)'
    ).run(id, actor.username, label || 'Personal Token', prefix, tokenHash, JSON.stringify(scopes), createdAt);

    res.status(201).json({
      token: { id, label, prefix, scopes, createdAt },
      secretOnce: rawSecret,
    });
  });

  app.delete('/api/tokens/:id', (req: Request, res: Response) => {
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    db.prepare('DELETE FROM api_tokens WHERE id = ? AND username = ?').run(
      String(req.params.id || ''),
      actor.username
    );
    res.json({ ok: true });
  });

  // 5) Shared Cloud Evaluation Lookup & Cache
  app.get('/api/analysis/cloud-eval', (req: Request, res: Response) => {
    const fen = typeof req.query.fen === 'string' ? req.query.fen.trim().slice(0, 140) : '';
    if (!fen) {
      res.status(400).json({ error: 'fen required' });
      return;
    }
    const fenKey = fen.split(/\s+/).slice(0, 4).join(' ');
    const row = db
      .prepare('SELECT depth, multipv_json, updated_at FROM cloud_evals WHERE fen_key = ?')
      .get(fenKey) as { depth: number; multipv_json: string; updated_at: string } | undefined;
    if (!row) {
      res.json({ hit: false, fenKey });
      return;
    }
    res.json({
      hit: true,
      fenKey,
      depth: row.depth,
      pvs: JSON.parse(row.multipv_json),
      updatedAt: row.updated_at,
    });
  });

  app.post('/api/analysis/cloud-eval', (req: Request, res: Response) => {
    const fen = typeof req.body?.fen === 'string' ? req.body.fen.trim().slice(0, 140) : '';
    const depth = Math.max(1, Math.min(40, Math.round(Number(req.body?.depth) || 12)));
    const pvs = Array.isArray(req.body?.pvs) ? req.body.pvs.slice(0, 5) : [];
    if (!fen || pvs.length === 0) {
      res.status(400).json({ error: 'Valid fen and pvs array required.' });
      return;
    }
    const fenKey = fen.split(/\s+/).slice(0, 4).join(' ');
    const existing = db
      .prepare('SELECT depth FROM cloud_evals WHERE fen_key = ?')
      .get(fenKey) as { depth: number } | undefined;
    if (!existing || depth >= existing.depth) {
      db.prepare(
        'INSERT OR REPLACE INTO cloud_evals (fen_key, depth, multipv_json, updated_at) VALUES (?, ?, ?, ?)'
      ).run(fenKey, depth, JSON.stringify(pvs), new Date().toISOString());
    }
    res.json({ ok: true, fenKey, depth });
  });

  // 6) Puzzle Quality Votes & Reports + Weekly Top Showcase
  app.post('/api/puzzles/vote', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const puzzleId = typeof req.body?.puzzleId === 'string' ? req.body.puzzleId.trim().slice(0, 64) : '';
    const vote = req.body?.vote; // 'up' | 'down' | 'report'
    if (!puzzleId || !['up', 'down', 'report'].includes(vote)) {
      res.status(400).json({ error: 'Invalid puzzle vote.' });
      return;
    }
    const row = db
      .prepare('SELECT up_count, down_count, reports_count, user_votes_json FROM puzzle_votes WHERE puzzle_id = ?')
      .get(puzzleId) as
      | { up_count: number; down_count: number; reports_count: number; user_votes_json: string }
      | undefined;
    let up = row?.up_count || 0;
    let down = row?.down_count || 0;
    let reports = row?.reports_count || 0;
    const map: Record<string, string> = row ? JSON.parse(row.user_votes_json || '{}') : {};
    const key = actor.username.toLowerCase();

    if (vote === 'report') {
      reports += 1;
    } else {
      const prev = map[key];
      if (prev === 'up') up = Math.max(0, up - 1);
      if (prev === 'down') down = Math.max(0, down - 1);
      if (prev !== vote) {
        map[key] = vote;
        if (vote === 'up') up += 1;
        else down += 1;
      } else {
        delete map[key];
      }
    }
    db.prepare(
      'INSERT OR REPLACE INTO puzzle_votes (puzzle_id, up_count, down_count, reports_count, user_votes_json) VALUES (?, ?, ?, ?, ?)'
    ).run(puzzleId, up, down, reports, JSON.stringify(map));

    res.json({ puzzleId, up, down, reports, myVote: map[key] || null });
  });

  app.get('/api/puzzles/weekly-top', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT puzzle_id, up_count, down_count FROM puzzle_votes')
      .all() as { puzzle_id: string; up_count: number; down_count: number }[];
    const voteMap = new Map(rows.map((r) => [r.puzzle_id, r]));
    const ranked = curatedPuzzles
      .slice(0, 24)
      .map((p, idx) => {
        const v = voteMap.get(p.id);
        const up = (v?.up_count || 0) + Math.max(2, 18 - idx);
        const down = v?.down_count || 0;
        return { ...p, upvotes: up, downvotes: down, score: up - down };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    res.json({ puzzles: ranked });
  });

  // 7) Coach Homework Assignments
  app.get('/api/homework', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const uname = actor.username.toLowerCase();
    const rows = db
      .prepare(
        `SELECT * FROM homework_assignments WHERE LOWER(student) = ? OR LOWER(coach) = ? OR student = '*' ORDER BY created_at DESC LIMIT 50`
      )
      .all(uname, uname) as Record<string, unknown>[];
    const items: HomeworkAssignment[] = rows.map((r) => ({
      id: String(r.id),
      coach: String(r.coach),
      student: String(r.student),
      title: String(r.title),
      themeOrStudyId: String(r.theme_or_study_id),
      targetCount: Number(r.target_count) || 5,
      completedCount: Number(r.completed_count) || 0,
      completedIds: JSON.parse(String(r.completed_ids_json || '[]')) as string[],
      createdAt: String(r.created_at),
    }));
    res.json({ homework: items });
  });

  app.post('/api/homework', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const student = typeof req.body?.student === 'string' ? req.body.student.trim().slice(0, 48) : '*';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const themeOrStudyId =
      typeof req.body?.themeOrStudyId === 'string' ? req.body.themeOrStudyId.trim().slice(0, 48) : 'fork';
    const targetCount = Math.max(1, Math.min(50, Math.round(Number(req.body?.targetCount) || 5)));
    if (!title) {
      res.status(400).json({ error: 'Assignment title required.' });
      return;
    }
    const hw: HomeworkAssignment = {
      id: `hw-${crypto.randomUUID().slice(0, 8)}`,
      coach: actor.username,
      student: student || '*',
      title,
      themeOrStudyId,
      targetCount,
      completedCount: 0,
      completedIds: [],
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      'INSERT INTO homework_assignments (id, coach, student, title, theme_or_study_id, target_count, completed_count, completed_ids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)'
    ).run(hw.id, hw.coach, hw.student, hw.title, hw.themeOrStudyId, hw.targetCount, '[]', hw.createdAt);

    if (hw.student !== '*') {
      pushNotification(hw.student, {
        username: hw.student,
        kind: 'homework',
        title: `New Homework from ${hw.coach}`,
        body: `${hw.title} (${hw.targetCount} puzzles)`,
        linkTab: 'puzzles',
      });
    }
    res.status(201).json({ homework: hw });
  });

  app.post('/api/homework/:id/progress', (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const puzzleId = typeof req.body?.puzzleId === 'string' ? req.body.puzzleId.trim() : '';
    const row = db
      .prepare('SELECT * FROM homework_assignments WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Homework not found.' });
      return;
    }
    const completedIds = JSON.parse(String(row.completed_ids_json || '[]')) as string[];
    if (puzzleId && !completedIds.includes(puzzleId)) {
      completedIds.push(puzzleId);
    }
    const completedCount = completedIds.length;
    db.prepare(
      'UPDATE homework_assignments SET completed_count = ?, completed_ids_json = ? WHERE id = ?'
    ).run(completedCount, JSON.stringify(completedIds), id);
    res.json({ id, completedCount, completedIds });
  });

  // 8) SSRF-Safe Broadcast Studio & Multi-Round Live Sync
  app.get('/api/broadcasts', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM broadcast_sources ORDER BY last_synced_at DESC')
      .all() as Record<string, unknown>[];
    const broadcasts: BroadcastEvent[] = rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      pgnUrl: r.pgn_url ? String(r.pgn_url) : undefined,
      status: (r.status === 'upcoming' || r.status === 'finished' ? r.status : 'live') as
        | 'live'
        | 'upcoming'
        | 'finished',
      lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : undefined,
      rounds: JSON.parse(String(r.rounds_json || '[]')) as BroadcastBoard[],
    }));
    res.json({ broadcasts });
  });

  app.post('/api/broadcasts', async (req: Request, res: Response) => {
    if (!checkApiRateLimit(req, res, 'broadcast-create', 10, 60_000)) return;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const pgnUrl = typeof req.body?.pgnUrl === 'string' ? req.body.pgnUrl.trim() : '';
    const rawPgn = typeof req.body?.pgn === 'string' ? req.body.pgn.trim().slice(0, 80_000) : '';
    if (!title) {
      res.status(400).json({ error: 'Broadcast title required.' });
      return;
    }

    let sourcePgn = rawPgn;
    if (pgnUrl) {
      try {
        const safeUrl = await assertSafePublicHttpUrl(pgnUrl);
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(safeUrl.toString(), {
          redirect: 'error',
          signal: controller.signal,
          headers: { Accept: 'application/x-chess-pgn, text/plain' },
        });
        clearTimeout(t);
        if (!resp.ok) {
          res.status(502).json({ error: `Remote PGN URL returned HTTP ${resp.status}.` });
          return;
        }
        sourcePgn = (await resp.text()).slice(0, 120_000);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid or blocked PGN URL.' });
        return;
      }
    }

    const rounds = sourcePgn ? parseMultiGamePgnText(sourcePgn) : [];
    const ev: BroadcastEvent = {
      id: `bc-${crypto.randomUUID().slice(0, 8)}`,
      title,
      pgnUrl: pgnUrl || undefined,
      status: 'live',
      lastSyncedAt: new Date().toISOString(),
      rounds,
    };
    db.prepare(
      'INSERT INTO broadcast_sources (id, title, pgn_url, status, last_synced_at, rounds_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(ev.id, ev.title, ev.pgnUrl || '', ev.status, ev.lastSyncedAt!, JSON.stringify(ev.rounds));

    res.status(201).json({ broadcast: ev });
  });

  app.post('/api/broadcasts/:id/sync', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM broadcast_sources WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Broadcast not found.' });
      return;
    }
    const pgnUrl = row.pgn_url ? String(row.pgn_url) : '';
    const customPgn = typeof req.body?.pgn === 'string' ? req.body.pgn.trim().slice(0, 80_000) : '';
    let rounds = JSON.parse(String(row.rounds_json || '[]')) as BroadcastBoard[];

    if (pgnUrl) {
      try {
        const safeUrl = await assertSafePublicHttpUrl(pgnUrl);
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(safeUrl.toString(), { redirect: 'error', signal: controller.signal });
        clearTimeout(t);
        if (resp.ok) {
          const text = (await resp.text()).slice(0, 120_000);
          const parsed = parseMultiGamePgnText(text);
          if (parsed.length > 0) rounds = parsed;
        }
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Sync failed.' });
        return;
      }
    } else if (customPgn) {
      const parsed = parseMultiGamePgnText(customPgn);
      if (parsed.length > 0) rounds = parsed;
    }

    const syncedAt = new Date().toISOString();
    db.prepare('UPDATE broadcast_sources SET rounds_json = ?, last_synced_at = ? WHERE id = ?').run(
      JSON.stringify(rounds),
      syncedAt,
      id
    );
    res.json({ id, rounds, lastSyncedAt: syncedAt });
  });

  // 9) Extended Profile Metadata, Fair-Play Flags & GDPR Export / Close
  app.get('/api/account/profile-meta', (req: Request, res: Response) => {
    const target =
      typeof req.query.username === 'string' && req.query.username.trim()
        ? req.query.username.trim().toLowerCase()
        : extractActor(req).username.toLowerCase();
    const row = db
      .prepare('SELECT * FROM user_extended_profiles WHERE username_lower = ?')
      .get(target) as Record<string, unknown> | undefined;
    res.json({
      profile: {
        username: target,
        title: row?.title ? String(row.title) : '',
        flair: row?.flair ? String(row.flair) : 'none',
        kidMode: Boolean(row?.kid_mode),
        insightsPrivacy: row?.insights_privacy ? String(row.insights_privacy) : 'public',
        fairPlayFlag: Boolean(row?.fair_play_flag),
        fairPlayReason: row?.fair_play_reason ? String(row.fair_play_reason) : undefined,
        vacationUntil: row?.vacation_until ? String(row.vacation_until) : null,
        closedAt: row?.closed_at ? String(row.closed_at) : null,
      },
    });
  });

  app.post('/api/account/profile-meta', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const uname = actor.username.toLowerCase();
    const title = VALID_TITLES.has(req.body?.title) ? req.body.title : null;
    const flair = VALID_FLAIRS.has(req.body?.flair) ? req.body.flair : 'none';
    const kidMode = req.body?.kidMode ? 1 : 0;
    const insightsPrivacy = ['public', 'friends', 'private'].includes(req.body?.insightsPrivacy)
      ? req.body.insightsPrivacy
      : 'public';
    const vacationUntil =
      typeof req.body?.vacationUntil === 'string' && req.body.vacationUntil.trim()
        ? req.body.vacationUntil.trim().slice(0, 32)
        : null;

    db.prepare(
      `INSERT INTO user_extended_profiles (username_lower, title, flair, kid_mode, insights_privacy, vacation_until)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(username_lower) DO UPDATE SET
         title = excluded.title,
         flair = excluded.flair,
         kid_mode = excluded.kid_mode,
         insights_privacy = excluded.insights_privacy,
         vacation_until = excluded.vacation_until`
    ).run(uname, title, flair, kidMode, insightsPrivacy, vacationUntil);

    res.json({ ok: true });
  });

  app.post('/api/fair-play/analyze', (req: Request, res: Response) => {
    const white = typeof req.body?.white === 'string' ? req.body.white.trim().slice(0, 48) : '';
    const black = typeof req.body?.black === 'string' ? req.body.black.trim().slice(0, 48) : '';
    const whiteAcpl = Number(req.body?.whiteAcpl);
    const blackAcpl = Number(req.body?.blackAcpl);
    const whiteVarMs = Number(req.body?.whiteVarianceMs);
    const blackVarMs = Number(req.body?.blackVarianceMs);

    const flagged: string[] = [];
    if (white && Number.isFinite(whiteAcpl) && (whiteAcpl <= 8 || (whiteAcpl <= 15 && Number.isFinite(whiteVarMs) && whiteVarMs < 350))) {
      flagged.push(white);
      db.prepare(
        `INSERT INTO user_extended_profiles (username_lower, fair_play_flag, fair_play_reason)
         VALUES (?, 1, ?)
         ON CONFLICT(username_lower) DO UPDATE SET fair_play_flag = 1, fair_play_reason = excluded.fair_play_reason`
      ).run(white.toLowerCase(), `Engine-like ACPL (${Math.round(whiteAcpl)}) & uniform move timing`);
    }
    if (black && Number.isFinite(blackAcpl) && (blackAcpl <= 8 || (blackAcpl <= 15 && Number.isFinite(blackVarMs) && blackVarMs < 350))) {
      flagged.push(black);
      db.prepare(
        `INSERT INTO user_extended_profiles (username_lower, fair_play_flag, fair_play_reason)
         VALUES (?, 1, ?)
         ON CONFLICT(username_lower) DO UPDATE SET fair_play_flag = 1, fair_play_reason = excluded.fair_play_reason`
      ).run(black.toLowerCase(), `Engine-like ACPL (${Math.round(blackAcpl)}) & uniform move timing`);
    }

    res.json({ audited: true, flaggedUsers: flagged });
  });

  app.get('/api/account/export', (req: Request, res: Response) => {
    const actor = extractActor(req);
    const uname = actor.username.toLowerCase();
    const dms = db
      .prepare('SELECT from_user, to_user, body, created_at FROM direct_messages WHERE LOWER(from_user) = ? OR LOWER(to_user) = ?')
      .all(uname, uname);
    const blocks = db
      .prepare('SELECT blocked, created_at FROM user_blocks WHERE blocker = ?')
      .all(uname);
    const notifs = db
      .prepare('SELECT kind, title, body, created_at FROM notifications WHERE username = ?')
      .all(uname);
    const meta = db
      .prepare('SELECT title, flair, kid_mode, insights_privacy, vacation_until FROM user_extended_profiles WHERE username_lower = ?')
      .get(uname);

    res.json({
      exportedAt: new Date().toISOString(),
      account: actor,
      profileMeta: meta || null,
      directMessages: dms,
      blockedUsers: blocks,
      notifications: notifs,
    });
  });

  app.post('/api/account/close', (req: Request, res: Response) => {
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO user_extended_profiles (username_lower, closed_at)
       VALUES (?, ?)
       ON CONFLICT(username_lower) DO UPDATE SET closed_at = excluded.closed_at`
    ).run(actor.username.toLowerCase(), now);
    db.prepare('DELETE FROM api_tokens WHERE username = ?').run(actor.username);
    res.json({ ok: true, closedAt: now });
  });

  app.get('/api/account/sync', (req: Request, res: Response) => {
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    const row = db
      .prepare('SELECT payload_json, updated_at FROM user_cloud_sync WHERE username_lower = ?')
      .get(actor.username.toLowerCase()) as { payload_json: string; updated_at: string } | undefined;
    if (!row) {
      res.json({ snapshot: null, updatedAt: null });
      return;
    }
    try {
      res.json({
        snapshot: JSON.parse(row.payload_json),
        updatedAt: row.updated_at,
      });
    } catch {
      res.json({ snapshot: null, updatedAt: row.updated_at });
    }
  });

  app.post('/api/account/sync', (req: Request, res: Response) => {
    if (!checkApiRateLimit(req, res, 'account-sync', 30, 60_000)) return;
    const actor = requireSignedIn(req, res);
    if (!actor) return;
    const rawSnapshot = req.body?.snapshot;
    if (!rawSnapshot || typeof rawSnapshot !== 'object' || Array.isArray(rawSnapshot)) {
      res.status(400).json({ error: 'Invalid cloud sync payload.' });
      return;
    }
    const serialized = JSON.stringify(rawSnapshot);
    if (serialized.length > 256 * 1024) {
      res.status(413).json({ error: 'Cloud sync payload exceeds 256KB limit.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO user_cloud_sync (username_lower, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(username_lower) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    ).run(actor.username.toLowerCase(), serialized, now);
    res.json({ ok: true, updatedAt: now });
  });

  // 10) Real Lichess.org Public Account & Games Importer Bridge
  app.get('/api/lichess/import/:username', async (req: Request, res: Response) => {
    if (!checkApiRateLimit(req, res, 'lichess-import', 10, 60_000)) return;
    const rawUser = String(req.params.username || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,24}$/.test(rawUser)) {
      res.status(400).json({ error: 'Invalid Lichess username format.' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const [userResp, gamesResp] = await Promise.all([
        fetch(`https://lichess.org/api/user/${encodeURIComponent(rawUser)}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        }),
        fetch(`https://lichess.org/api/games/user/${encodeURIComponent(rawUser)}?max=12&pgnInJson=true&opening=true`, {
          headers: { Accept: 'application/x-ndjson' },
          signal: controller.signal,
        }),
      ]);
      clearTimeout(timeout);

      if (!userResp.ok) {
        res.status(userResp.status === 404 ? 404 : 502).json({
          error: userResp.status === 404 ? `Lichess user "${rawUser}" not found.` : `Lichess API returned HTTP ${userResp.status}.`,
        });
        return;
      }
      const userData = (await userResp.json()) as Record<string, unknown>;
      const rawNdjson = gamesResp.ok ? await gamesResp.text() : '';
      const games = rawNdjson
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          try {
            return JSON.parse(line) as Record<string, unknown>;
          } catch {
            return null;
          }
        })
        .filter(Boolean);

      res.json({
        profile: {
          username: userData.username,
          title: userData.title,
          perfs: userData.perfs,
          count: userData.count,
          url: userData.url,
        },
        games,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Lichess public API.',
      });
    }
  });

  // Bulk export server tournament/user games as PGN or NDJSON
  app.get('/api/games/export', (req: Request, res: Response) => {
    const format = req.query.format === 'ndjson' ? 'ndjson' : 'pgn';
    const username = typeof req.query.username === 'string' ? req.query.username.trim().toLowerCase() : '';
    const rows = db
      .prepare('SELECT id, tournament_id, white, black, result, reason, variant, time_control, pgn, created_at FROM tournament_games ORDER BY seq DESC LIMIT 200')
      .all() as Record<string, unknown>[];
    const filtered = username
      ? rows.filter(
          (r) =>
            String(r.white).toLowerCase() === username ||
            String(r.black).toLowerCase() === username
        )
      : rows;

    if (format === 'ndjson') {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.send(filtered.map((r) => JSON.stringify(r)).join('\n'));
      return;
    }
    res.setHeader('Content-Type', 'application/x-chess-pgn; charset=utf-8');
    res.send(filtered.map((r) => String(r.pgn || '')).filter(Boolean).join('\n\n\n'));
  });

  const upgradeWebSocket = (
    pathname: string,
    request: import('node:http').IncomingMessage,
    socket: import('node:stream').Duplex,
    head: Buffer
  ): boolean => {
    if (pathname === '/ws/presence') {
      wssPresence.handleUpgrade(request, socket, head, (ws) => {
        wssPresence.emit('connection', ws, request);
      });
      return true;
    }
    if (pathname === '/ws/study') {
      wssStudy.handleUpgrade(request, socket, head, (ws) => {
        wssStudy.emit('connection', ws, request);
      });
      return true;
    }
    if (pathname === '/ws/racer') {
      wssRacer.handleUpgrade(request, socket, head, (ws) => {
        wssRacer.emit('connection', ws, request);
      });
      return true;
    }
    return false;
  };

  return { upgradeWebSocket, pushNotification, isUserBlocked };
}
