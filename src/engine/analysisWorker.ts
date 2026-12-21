import { ChessVariant, EngineSearchMode, Move } from '../types/chess';
import { parseFen } from './chessEngine';
import {
  analyzeGameMoves,
  analyzePositionMultiPv,
  EngineLine,
  evaluatePositionBatch,
  findThreatLine,
  type PositionEvalSnapshot,
} from './aiSearch';

export type AnalysisWorkerRequest =
  | {
      id: number;
      type: 'multiPv';
      fen: string;
      variant: ChessVariant;
      depth: number;
      numLines: number;
      includeThreat: boolean;
      progressive?: boolean;
      rootMoveUcis?: string[];
      elo?: number;
      searchMode?: EngineSearchMode;
    }
  | {
      id: number;
      type: 'gameReview';
      fens: string[];
      moves: Move[];
      variant: ChessVariant;
    }
  | {
      id: number;
      type: 'evalBatch';
      items: { index: number; fen: string }[];
      variant: ChessVariant;
      depth: number;
    };

export type AnalysisWorkerResponse =
  | {
      id: number;
      type: 'multiPvProgress';
      lines: EngineLine[];
      threat: EngineLine | null;
      depthReached: number;
    }
  | {
      id: number;
      type: 'multiPvResult';
      lines: EngineLine[];
      threat: EngineLine | null;
    }
  | {
      id: number;
      type: 'reviewProgress';
      done: number;
      total: number;
    }
  | {
      id: number;
      type: 'reviewResult';
      analyzed: ReturnType<typeof analyzeGameMoves>['analyzed'];
      accuracy: ReturnType<typeof analyzeGameMoves>['accuracy'];
      acpl: ReturnType<typeof analyzeGameMoves>['acpl'];
      extractedPuzzles: ReturnType<typeof analyzeGameMoves>['extractedPuzzles'];
    }
  | {
      id: number;
      type: 'evalBatchProgress';
      done: number;
      total: number;
    }
  | {
      id: number;
      type: 'evalBatchResult';
      snapshots: PositionEvalSnapshot[];
    };

const MAX_CACHE_ENTRIES = 400;
const positionCache = new Map<string, { lines: EngineLine[]; threat: EngineLine | null }>();

function setCache(key: string, value: { lines: EngineLine[]; threat: EngineLine | null }) {
  if (positionCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = positionCache.keys().next().value;
    if (firstKey !== undefined) {
      positionCache.delete(firstKey);
    }
  }
  positionCache.set(key, value);
}

self.onmessage = (event: MessageEvent<AnalysisWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'multiPv') {
    const targetElo = typeof msg.elo === 'number' ? msg.elo : 2600;
    const searchMode: EngineSearchMode = msg.searchMode === 'grandmaster' ? 'grandmaster' : 'standard';
    const isSubset = Array.isArray(msg.rootMoveUcis) && msg.rootMoveUcis.length > 0;
    const cacheKey = `${msg.fen}|${msg.variant}|${msg.depth}|${msg.numLines}|${msg.includeThreat ? 1 : 0}|${targetElo}|${searchMode}`;

    if (!isSubset) {
      const cached = positionCache.get(cacheKey);
      if (cached) {
        const response: AnalysisWorkerResponse = {
          id: msg.id,
          type: 'multiPvResult',
          lines: cached.lines,
          threat: cached.threat,
        };
        self.postMessage(response);
        return;
      }
    }

    const state = parseFen(msg.fen, msg.variant);

    // Emit a fast preview before deeper search (depth 3 at >=1400 Elo so Mate in 2 shows accurately immediately)
    let previewThreat: EngineLine | null = null;
    if (!isSubset && msg.progressive !== false && msg.depth >= 4 && targetElo >= 1000) {
      const previewDepth = targetElo >= 1400 ? 3 : 2;
      const fastLines = analyzePositionMultiPv(state, msg.numLines, previewDepth, undefined, undefined, targetElo, searchMode);
      previewThreat = msg.includeThreat ? findThreatLine(state, previewDepth) : null;
      const progressMsg: AnalysisWorkerResponse = {
        id: msg.id,
        type: 'multiPvProgress',
        lines: fastLines,
        threat: previewThreat,
        depthReached: previewDepth,
      };
      self.postMessage(progressMsg);
    }

    const lines = analyzePositionMultiPv(
      state,
      msg.numLines,
      msg.depth,
      undefined,
      msg.rootMoveUcis,
      targetElo,
      searchMode
    );
    const threat = msg.includeThreat
      ? previewThreat ?? findThreatLine(state, msg.depth)
      : null;

    if (!isSubset) {
      setCache(cacheKey, { lines, threat });
    }

    const response: AnalysisWorkerResponse = {
      id: msg.id,
      type: 'multiPvResult',
      lines,
      threat,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === 'evalBatch') {
    const snapshots = evaluatePositionBatch(
      msg.items,
      msg.variant,
      msg.depth,
      (done, total) => {
        const progressMsg: AnalysisWorkerResponse = {
          id: msg.id,
          type: 'evalBatchProgress',
          done,
          total,
        };
        self.postMessage(progressMsg);
      }
    );
    const resultMsg: AnalysisWorkerResponse = {
      id: msg.id,
      type: 'evalBatchResult',
      snapshots,
    };
    self.postMessage(resultMsg);
    return;
  }

  if (msg.type === 'gameReview') {
    const result = analyzeGameMoves(msg.fens, msg.moves, msg.variant, (done, total) => {
      const progressMsg: AnalysisWorkerResponse = {
        id: msg.id,
        type: 'reviewProgress',
        done,
        total,
      };
      self.postMessage(progressMsg);
    });

    const response: AnalysisWorkerResponse = {
      id: msg.id,
      type: 'reviewResult',
      analyzed: result.analyzed,
      accuracy: result.accuracy,
      acpl: result.acpl,
      extractedPuzzles: result.extractedPuzzles,
    };
    self.postMessage(response);
  }
};
