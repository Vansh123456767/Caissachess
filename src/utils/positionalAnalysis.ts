import type { BoardState, Move, Piece, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';

export interface SidePawnReport {
  color: PieceColor;
  total: number;
  isolated: string[];
  doubled: string[];
  passed: string[];
  backward: string[];
  islands: number;
  bishopPair: boolean;
  outposts: string[];
  kingShelter: number; // 0..100
  spaceSquares: number;
}

export interface PositionalReport {
  white: SidePawnReport;
  black: SidePawnReport;
  summaryNotes: string[];
  controlBalance: number; // >0 favors White
}

const FILE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function isPawnOnFile(board: (Piece | null)[][], color: PieceColor, file: number): boolean {
  if (file < 0 || file > 7) return false;
  for (let r = 0; r < 8; r++) {
    const p = board[r][file];
    if (p && p.color === color && p.type === 'p') return true;
  }
  return false;
}

function analyzeSide(state: BoardState, color: PieceColor): SidePawnReport {
  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  const pawns: { r: number; c: number; sq: string }[] = [];
  let bishops = 0;
  let kingPos: [number, number] | null = null;
  const pawnFiles = new Array<number>(8).fill(0);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== color) continue;
      if (p.type === 'p') {
        pawns.push({ r, c, sq: coordToSq(r, c) });
        pawnFiles[c] += 1;
      } else if (p.type === 'b') {
        bishops += 1;
      } else if (p.type === 'k') {
        kingPos = [r, c];
      }
    }
  }

  // Pawn islands
  let islands = 0;
  let inIsland = false;
  for (let f = 0; f < 8; f++) {
    if (pawnFiles[f] > 0) {
      if (!inIsland) {
        islands += 1;
        inIsland = true;
      }
    } else {
      inIsland = false;
    }
  }

  const isolated: string[] = [];
  const doubled: string[] = [];
  const passed: string[] = [];
  const backward: string[] = [];

  for (const pw of pawns) {
    // Doubled pawn
    if (pawnFiles[pw.c] > 1) {
      doubled.push(pw.sq);
    }
    // Isolated pawn (no friendly pawn on adjacent files)
    const hasLeft = isPawnOnFile(state.board, color, pw.c - 1);
    const hasRight = isPawnOnFile(state.board, color, pw.c + 1);
    if (!hasLeft && !hasRight) {
      isolated.push(pw.sq);
    }

    // Passed pawn (no enemy pawn ahead on same or adjacent files)
    let enemyAhead = false;
    for (let f = Math.max(0, pw.c - 1); f <= Math.min(7, pw.c + 1); f++) {
      if (color === 'w') {
        for (let rr = pw.r - 1; rr >= 0; rr--) {
          const ep = state.board[rr][f];
          if (ep && ep.color === opp && ep.type === 'p') {
            enemyAhead = true;
            break;
          }
        }
      } else {
        for (let rr = pw.r + 1; rr <= 7; rr++) {
          const ep = state.board[rr][f];
          if (ep && ep.color === opp && ep.type === 'p') {
            enemyAhead = true;
            break;
          }
        }
      }
      if (enemyAhead) break;
    }
    if (!enemyAhead) {
      passed.push(pw.sq);
    }

    // Backward pawn heuristic (no friendly pawn behind or beside supporting it on adjacent files)
    if (hasLeft || hasRight) {
      let hasSupportBehindOrEqual = false;
      for (const adj of [pw.c - 1, pw.c + 1]) {
        if (adj < 0 || adj > 7) continue;
        if (color === 'w') {
          for (let rr = pw.r; rr <= 6; rr++) {
            const fp = state.board[rr][adj];
            if (fp && fp.color === color && fp.type === 'p') {
              hasSupportBehindOrEqual = true;
              break;
            }
          }
        } else {
          for (let rr = pw.r; rr >= 1; rr--) {
            const fp = state.board[rr][adj];
            if (fp && fp.color === color && fp.type === 'p') {
              hasSupportBehindOrEqual = true;
              break;
            }
          }
        }
      }
      if (!hasSupportBehindOrEqual && !isolated.includes(pw.sq)) {
        backward.push(pw.sq);
      }
    }
  }

  // Outpost squares: ranks 4-6 for White (r=2..4), ranks 3-5 for Black (r=3..5)
  // Supported by own pawn and cannot be attacked by enemy pawn on adjacent files
  const outposts: string[] = [];
  const startR = color === 'w' ? 2 : 3;
  const endR = color === 'w' ? 4 : 5;
  for (let r = startR; r <= endR; r++) {
    for (let c = 1; c <= 6; c++) {
      const supportR = color === 'w' ? r + 1 : r - 1;
      if (supportR < 0 || supportR > 7) continue;
      const supportedByOwnPawn =
        state.board[supportR][c - 1]?.color === color &&
          state.board[supportR][c - 1]?.type === 'p'
          ? true
          : state.board[supportR][c + 1]?.color === color &&
              state.board[supportR][c + 1]?.type === 'p';
      if (!supportedByOwnPawn) continue;

      let canBeChased = false;
      for (const adj of [c - 1, c + 1]) {
        if (color === 'w') {
          for (let rr = r - 1; rr >= 1; rr--) {
            if (state.board[rr][adj]?.color === opp && state.board[rr][adj]?.type === 'p') {
              canBeChased = true;
              break;
            }
          }
        } else {
          for (let rr = r + 1; rr <= 6; rr++) {
            if (state.board[rr][adj]?.color === opp && state.board[rr][adj]?.type === 'p') {
              canBeChased = true;
              break;
            }
          }
        }
      }
      if (!canBeChased) {
        const sqPiece = state.board[r][c];
        if (!sqPiece || (sqPiece.color === color && (sqPiece.type === 'n' || sqPiece.type === 'b'))) {
          outposts.push(coordToSq(r, c));
        }
      }
    }
  }

  // King safety pawn shelter (0..100)
  let kingShelter = 50;
  if (kingPos) {
    const [kr, kc] = kingPos;
    const isBackRankish = color === 'w' ? kr >= 6 : kr <= 1;
    if (isBackRankish) {
      let shieldCount = 0;
      const dir = color === 'w' ? -1 : 1;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = kc + dc;
        if (nc < 0 || nc > 7) continue;
        const r1 = kr + dir;
        const r2 = kr + dir * 2;
        if (r1 >= 0 && r1 < 8 && state.board[r1][nc]?.color === color && state.board[r1][nc]?.type === 'p') {
          shieldCount += 1;
        } else if (
          r2 >= 0 &&
          r2 < 8 &&
          state.board[r2][nc]?.color === color &&
          state.board[r2][nc]?.type === 'p'
        ) {
          shieldCount += 0.65;
        }
      }
      kingShelter = Math.round(Math.min(100, 35 + shieldCount * 22));
    } else {
      // Exposed king in center
      kingShelter = Math.max(15, 42 - Math.abs(kc - 3.5) * 3);
    }
  }

  // Space: count pawns advanced to enemy half or 4th/5th rank central files
  let spaceSquares = 0;
  for (const pw of pawns) {
    const advance = color === 'w' ? 6 - pw.r : pw.r - 1;
    if (advance >= 2) {
      spaceSquares += pw.c >= 2 && pw.c <= 5 ? 2 : 1;
    } else if (advance === 1 && pw.c >= 2 && pw.c <= 5) {
      spaceSquares += 1;
    }
  }

  return {
    color,
    total: pawns.length,
    isolated,
    doubled,
    passed,
    backward,
    islands,
    bishopPair: bishops >= 2,
    outposts: outposts.slice(0, 4),
    kingShelter: Math.round(kingShelter),
    spaceSquares,
  };
}

export function analyzePositionStructure(state: BoardState): PositionalReport {
  const white = analyzeSide(state, 'w');
  const black = analyzeSide(state, 'b');
  const summaryNotes: string[] = [];

  if (white.passed.length > 0) {
    summaryNotes.push(`White has passed pawn${white.passed.length > 1 ? 's' : ''} on ${white.passed.join(', ')}.`);
  }
  if (black.passed.length > 0) {
    summaryNotes.push(`Black has passed pawn${black.passed.length > 1 ? 's' : ''} on ${black.passed.join(', ')}.`);
  }
  if (white.bishopPair && !black.bishopPair) {
    summaryNotes.push('White holds the bishop pair advantage.');
  } else if (black.bishopPair && !white.bishopPair) {
    summaryNotes.push('Black holds the bishop pair advantage.');
  }
  if (white.isolated.length > black.isolated.length + 0) {
    summaryNotes.push(`White carries ${white.isolated.length} isolated pawn${white.isolated.length > 1 ? 's' : ''} (${white.isolated.join(', ')}).`);
  } else if (black.isolated.length > white.isolated.length) {
    summaryNotes.push(`Black carries ${black.isolated.length} isolated pawn${black.isolated.length > 1 ? 's' : ''} (${black.isolated.join(', ')}).`);
  }
  if (white.outposts.length > 0) {
    summaryNotes.push(`Strong White outpost square${white.outposts.length > 1 ? 's' : ''}: ${white.outposts.join(', ')}.`);
  }
  if (black.outposts.length > 0) {
    summaryNotes.push(`Strong Black outpost square${black.outposts.length > 1 ? 's' : ''}: ${black.outposts.join(', ')}.`);
  }
  if (white.kingShelter + 18 <= black.kingShelter) {
    summaryNotes.push('White king shelter looks looser than Black’s.');
  } else if (black.kingShelter + 18 <= white.kingShelter) {
    summaryNotes.push('Black king shelter looks looser than White’s.');
  }
  if (summaryNotes.length === 0) {
    summaryNotes.push('Structurally balanced position — focus on piece activity and central control.');
  }

  const controlBalance = white.spaceSquares - black.spaceSquares;
  return { white, black, summaryNotes, controlBalance };
}

const ASCII_PIECES: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

export function boardToAsciiDiagram(state: BoardState, flipped = false): string {
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const border = '  +---+---+---+---+---+---+---+---+';
  const lines = [border];
  for (const r of rows) {
    const rankNum = 8 - r;
    const cells = cols.map((c) => {
      const p = state.board[r][c];
      return p ? ` ${ASCII_PIECES[`${p.color}${p.type}`]} ` : ' · ';
    });
    lines.push(`${rankNum} |${cells.join('|')}|`);
    lines.push(border);
  }
  lines.push(`    ${cols.map((c) => ` ${FILE_LETTERS[c]} `).join(' ')}`);
  return lines.join('\n');
}

export function boardToMarkdownDiagram(
  state: BoardState,
  openingName: string,
  fen: string,
  moves: Move[],
  flipped = false
): string {
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const header = `|   | ${cols.map((c) => FILE_LETTERS[c]).join(' | ')} |`;
  const sep = `| :-: | ${cols.map(() => ':-:').join(' | ')} |`;
  const body = rows.map((r) => {
    const cells = cols.map((c) => {
      const p = state.board[r][c];
      return p ? ASCII_PIECES[`${p.color}${p.type}`] : ' ';
    });
    return `| **${8 - r}** | ${cells.join(' | ')} |`;
  });
  const pgnChunks: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const n = Math.floor(i / 2) + 1;
    const w = moves[i]?.san || '';
    const b = moves[i + 1]?.san || '';
    pgnChunks.push(`${n}. ${w}${b ? ` ${b}` : ''}`);
  }
  return [
    `### ${openingName}`,
    '',
    header,
    sep,
    ...body,
    '',
    `**Turn:** ${state.turn === 'w' ? 'White' : 'Black'}  `,
    `**FEN:** \`${fen}\``,
    pgnChunks.length ? `\n**Moves:** ${pgnChunks.join(' ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildPrintableStudySheetHtml(
  state: BoardState,
  openingName: string,
  fen: string,
  moves: Move[],
  report: PositionalReport
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let boardHtml = '';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      const light = (r + c) % 2 === 0;
      const glyph = p ? ASCII_PIECES[`${p.color}${p.type}`] : '';
      boardHtml += `<div class="sq ${light ? 'l' : 'd'}">${glyph}</div>`;
    }
  }
  const pgnChunks: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const n = Math.floor(i / 2) + 1;
    pgnChunks.push(`${n}. ${moves[i]?.san || ''}${moves[i + 1]?.san ? ` ${moves[i + 1].san}` : ''}`);
  }
  const notesHtml = report.summaryNotes.map((n) => `<li>${esc(n)}</li>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Caissa Study Sheet - ${esc(openingName)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:740px;margin:32px auto;padding:0 24px;color:#18181b;line-height:1.5}h1{font-size:22px;margin:0 0 4px}.meta{font-family:monospace;font-size:12px;color:#52525b;margin-bottom:20px;word-break:break-all}.grid{display:grid;grid-template-columns:280px 1fr;gap:24px;align-items:start}.board{display:grid;grid-template-columns:repeat(8,1fr);border:2px solid #27272a;aspect-ratio:1}.sq{display:flex;align-items:center;justify-content:center;font-size:24px}.l{background:#f0ece1}.d{background:#8fa382}.box{border:1px solid #d4d4d8;border-radius:8px;padding:14px;margin-bottom:14px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:#52525b;margin:0 0 8px}table{width:100%;border-collapse:collapse;font-size:12px;font-family:monospace}td,th{padding:5px 6px;border-bottom:1px solid #e4e4e7;text-align:left}ul{margin:0;padding-left:18px;font-size:13px}.moves{font-family:monospace;font-size:12px;background:#f4f4f5;padding:12px;border-radius:8px}@media print{button{display:none}}</style></head><body><h1>${esc(openingName)}</h1><div class="meta">FEN: ${esc(fen)} · Turn: ${state.turn === 'w' ? 'White' : 'Black'}</div><div class="grid"><div class="board">${boardHtml}</div><div><div class="box"><h2>Positional Summary</h2><ul>${notesHtml}</ul></div><div class="box"><h2>Pawn Structure</h2><table><tr><th>Metric</th><th>White</th><th>Black</th></tr><tr><td>Pawns / Islands</td><td>${report.white.total} / ${report.white.islands}</td><td>${report.black.total} / ${report.black.islands}</td></tr><tr><td>Passed</td><td>${report.white.passed.join(', ') || '—'}</td><td>${report.black.passed.join(', ') || '—'}</td></tr><tr><td>Isolated</td><td>${report.white.isolated.join(', ') || '—'}</td><td>${report.black.isolated.join(', ') || '—'}</td></tr><tr><td>Doubled</td><td>${report.white.doubled.join(', ') || '—'}</td><td>${report.black.doubled.join(', ') || '—'}</td></tr><tr><td>King Shelter</td><td>${report.white.kingShelter}%</td><td>${report.black.kingShelter}%</td></tr></table></div></div></div><div style="margin-top:20px"><h2>Move List</h2><div class="moves">${esc(pgnChunks.join(' ') || 'Starting position')}</div></div><p style="margin-top:20px"><button onclick="window.print()" style="padding:8px 16px;font-size:13px;cursor:pointer">Print Study Sheet</button></p></body></html>`;
}
