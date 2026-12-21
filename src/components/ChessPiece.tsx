import React from 'react';
import { PieceColor, PieceSetId, PieceType } from '../types/chess';

interface ChessPieceProps {
  color: PieceColor;
  type: PieceType;
  pieceSet?: PieceSetId;
  className?: string;
}

export const ChessPiece: React.FC<ChessPieceProps> = ({
  color,
  type,
  pieceSet = 'imperial',
  className = 'w-full h-full',
}) => {
  const isWhite = color === 'w';

  if (pieceSet === 'imperial' || pieceSet === 'nature') {
    const pieceNames: Record<PieceType, string> = {
      p: 'Pawn',
      r: 'Rook',
      n: 'Knight',
      b: 'Bishop',
      q: 'Queen',
      k: 'King',
    };
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const isImperial = pieceSet === 'imperial';
    return (
      <img
        src={`${normalizedBase}pieces/${pieceSet}/${color}${type}.png`}
        alt={`${isWhite ? 'White' : 'Black'} ${pieceNames[type]}`}
        draggable={false}
        className={
          isImperial
            ? `${className} select-none pointer-events-none object-contain scale-[1.16] drop-shadow-[0_3px_3px_rgba(0,0,0,0.40)]`
            : `${className} select-none pointer-events-none object-contain scale-[1.14] drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.22)]`
        }
      />
    );
  }

  // Palette per piece set
  const palette = {
    classic: {
      fill: isWhite ? '#faf8f2' : '#262421',
      stroke: isWhite ? '#1c1917' : '#0f0e0d',
      innerStroke: isWhite ? '#44403c' : '#d6d3d1',
      accent: isWhite ? '#e7e5e4' : '#3f3f46',
    },
    neo: {
      fill: isWhite ? '#ffffff' : '#1e293b',
      stroke: isWhite ? '#334155' : '#020617',
      innerStroke: isWhite ? '#64748b' : '#94a3b8',
      accent: isWhite ? '#e2e8f0' : '#334155',
    },
    alpha: {
      fill: isWhite ? '#fef3c7' : '#3b2f2f',
      stroke: isWhite ? '#451a03' : '#1c1010',
      innerStroke: isWhite ? '#78350f' : '#d6b89c',
      accent: isWhite ? '#fde68a' : '#574242',
    },
    minimal: {
      fill: isWhite ? '#f8fafc' : '#18181b',
      stroke: isWhite ? '#0f172a' : '#09090b',
      innerStroke: isWhite ? '#94a3b8' : '#e4e4e7',
      accent: isWhite ? '#cbd5e1' : '#3f3f46',
    },
    neon: {
      fill: isWhite ? '#082f49' : '#2e1065',
      stroke: isWhite ? '#22d3ee' : '#e879f9',
      innerStroke: isWhite ? '#67e8f9' : '#f0abfc',
      accent: isWhite ? '#06b6d4' : '#d946ef',
    },
    pixel: {
      fill: isWhite ? '#f8fafc' : '#27272a',
      stroke: isWhite ? '#0f172a' : '#09090b',
      innerStroke: isWhite ? '#64748b' : '#a1a1aa',
      accent: isWhite ? '#cbd5e1' : '#3f3f46',
    },
    marble: {
      fill: isWhite ? '#f5f0e6' : '#334155',
      stroke: isWhite ? '#78716c' : '#0f172a',
      innerStroke: isWhite ? '#a8a29e' : '#94a3b8',
      accent: isWhite ? '#e7e0d2' : '#475569',
    },
    obsidian: {
      fill: isWhite ? '#fef3c7' : '#09090b',
      stroke: isWhite ? '#b45309' : '#f59e0b',
      innerStroke: isWhite ? '#d97706' : '#fbbf24',
      accent: isWhite ? '#fde68a' : '#18181b',
    },
  }[pieceSet];

  const sw = pieceSet === 'minimal' ? 1.8 : 2.1;

  if (pieceSet === 'pixel') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}>
        {type === 'p' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="6" y="3" width="4" height="4" />
            <rect x="5" y="7" width="6" height="4" />
            <rect x="3" y="11" width="10" height="3" />
          </g>
        )}
        {type === 'r' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="3" y="2" width="2" height="2" />
            <rect x="7" y="2" width="2" height="2" />
            <rect x="11" y="2" width="2" height="2" />
            <rect x="3" y="4" width="10" height="2" />
            <rect x="5" y="6" width="6" height="5" />
            <rect x="3" y="11" width="10" height="3" />
          </g>
        )}
        {type === 'n' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="6" y="2" width="5" height="3" />
            <rect x="3" y="4" width="4" height="3" />
            <rect x="6" y="5" width="5" height="6" />
            <rect x="3" y="11" width="10" height="3" />
            <rect x="5" y="4" width="1" height="1" fill={palette.innerStroke} stroke="none" />
          </g>
        )}
        {type === 'b' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="7" y="1" width="2" height="2" />
            <rect x="5" y="3" width="6" height="4" />
            <rect x="6" y="7" width="4" height="4" />
            <rect x="3" y="11" width="10" height="3" />
          </g>
        )}
        {type === 'q' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="2" y="3" width="2" height="2" />
            <rect x="7" y="2" width="2" height="2" />
            <rect x="12" y="3" width="2" height="2" />
            <rect x="4" y="5" width="8" height="6" />
            <rect x="3" y="11" width="10" height="3" />
          </g>
        )}
        {type === 'k' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth="0.6">
            <rect x="7" y="1" width="2" height="4" />
            <rect x="6" y="2" width="4" height="1.5" />
            <rect x="4" y="5" width="8" height="6" />
            <rect x="3" y="11" width="10" height="3" />
          </g>
        )}
      </svg>
    );
  }

  if (pieceSet === 'minimal') {
    // Clean geometric Bauhaus-inspired silhouette set
    return (
      <svg viewBox="0 0 45 45" className={className} aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}>
        {type === 'p' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <circle cx="22.5" cy="14" r="6" />
            <path d="M13 37h19l-5-15h-9z" />
          </g>
        )}
        {type === 'r' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <path d="M12 10h5v4h3v-4h5v4h3v-4h5v8l-3 3v12l3 4H12l3-4V21l-3-3z" />
          </g>
        )}
        {type === 'n' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <path d="M13 37h20l-2-14-4-12-10 3-5 8 7 2-6 13z" />
            <circle cx="19" cy="17" r="1.4" fill={palette.innerStroke} stroke="none" />
          </g>
        )}
        {type === 'b' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <circle cx="22.5" cy="9" r="2.8" />
            <path d="M22.5 12c-6 4-8 11-5 19h11c3-8 1-15-6-19z" />
            <path d="M13 37h19l-2-5H15z" />
            <line x1="19" y1="21" x2="26" y2="21" stroke={palette.innerStroke} />
          </g>
        )}
        {type === 'q' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <circle cx="10" cy="14" r="2.2" />
            <circle cx="22.5" cy="9" r="2.5" />
            <circle cx="35" cy="14" r="2.2" />
            <path d="M11 17l5 15h13l5-15-7 7-4.5-11-4.5 11z" />
            <rect x="13" y="33" width="19" height="4" rx="1" />
          </g>
        )}
        {type === 'k' && (
          <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="round">
            <path d="M22.5 7v8M18.5 11h8" stroke={palette.stroke} strokeWidth={2.5} strokeLinecap="round" />
            <path d="M12 20c3-4 8-5 10.5-2 2.5-3 7.5-2 10.5 2l-4 13H16z" />
            <rect x="13" y="34" width="19" height="4" rx="1" />
          </g>
        )}
      </svg>
    );
  }

  // Classic / Neo / Alpha refined Staunton SVG artwork
  return (
    <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.28)]`} aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}>
      {type === 'p' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
        </g>
      )}

      {type === 'r' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M11 14h23" fill="none" stroke={palette.innerStroke} strokeWidth={1.3} />
          <path d="M14 17h17M14 29.5h17" fill="none" stroke={palette.innerStroke} strokeWidth={1.2} />
        </g>
      )}

      {type === 'n' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="1" fill={palette.innerStroke} stroke="none" />
          <path d="M9.5 25.5a0.5 0.5 0 1 1-1 0 0.5 0.5 0 1 1 1 0z" fill={palette.innerStroke} stroke="none" />
        </g>
      )}

      {type === 'b' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke={palette.innerStroke} strokeWidth={1.4} />
        </g>
      )}

      {type === 'q' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="14" cy="9" r="2.2" />
          <circle cx="22.5" cy="8" r="2.2" />
          <circle cx="31" cy="9" r="2.2" />
          <circle cx="39" cy="12" r="2.2" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke={palette.innerStroke} strokeWidth={1.3} />
        </g>
      )}

      {type === 'k' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={palette.stroke} strokeWidth={2.2} />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke={palette.innerStroke} strokeWidth={1.3} />
        </g>
      )}
    </svg>
  );
};
