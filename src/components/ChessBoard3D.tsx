import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BoardState, Move, PieceColor, PieceType } from '../types/chess';
import { findKing, getLegalMoves, isSquareAttacked } from '../engine/chessEngine';

export type CameraPreset3D = 'classic' | 'low' | 'top' | 'angle';

export interface LastMoveHighlight3D {
  from: [number, number] | null;
  to: [number, number];
}

interface ChessBoard3DProps {
  state: BoardState;
  flipped?: boolean;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both';
  autoQueen?: boolean;
  lastMove?: Move | LastMoveHighlight3D | null;
  moves?: Move[];
  cameraPreset?: CameraPreset3D;
  cameraResetNonce?: number;
  onMove?: (move: Move) => void;
}

const SQ = 1.0;
const HALF = 3.5; // centers of squares range from -3.5 to +3.5
const BOARD_TOP_Y = 0;
const TABLE_TOP_Y = -0.54;

function getCapturedSlotWorld(color: PieceColor, type: PieceType, pawnIdx: number, pieceIdx: number): [number, number] {
  // White pieces captured by Black sit on the right mahogany table (+X)
  // Black pieces captured by White sit on the left mahogany table (-X)
  const isPawn = type === 'p';
  const sideSign = color === 'w' ? 1 : -1;
  const x = sideSign * (isPawn ? 6.55 : 7.48);
  const idx = isPawn ? pawnIdx : pieceIdx;
  const clamped = Math.min(7, idx);
  const zStep = 0.96;
  const zBase = color === 'w' ? -3.36 : 3.36;
  const z = zBase + (color === 'w' ? clamped * zStep : -clamped * zStep);
  return [x, z];
}

function sqToWorld(r: number, c: number): [number, number] {
  // r=0 is rank 8 (-Z), r=7 is rank 1 (+Z); c=0 is file a (-X), c=7 is file h (+X)
  return [c - HALF, r - HALF];
}

// Reusable module-scope math helpers (zero GC inside animation loop)
const _mouse = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3(0, 0.2, 0);
const _jumpAxis = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _qSlant = new THREE.Quaternion();
const _qBase = new THREE.Quaternion();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWoodTexture(
  baseHex: string,
  grainHex: string,
  accentHex: string,
  maxAnisotropy: number,
  seed: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * 512;
    ctx.strokeStyle = i % 3 === 0 ? accentHex : grainHex;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.lineWidth = 1.5 + rand() * 3.5;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wave =
        Math.sin((x / 512) * Math.PI * 2 + seed + i * 0.35) * (4 + rand() * 6) +
        Math.sin((x / 128) * Math.PI + i) * 1.5;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCoordinateStripTexture(
  labels: string[],
  maxAnisotropy: number,
  vertical: boolean,
  invertLabels = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 128 : 1024;
  canvas.height = vertical ? 1024 : 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#bcb597';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // subtle brushed wood lines matching coordinate rail
  ctx.strokeStyle = '#8f8465';
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    if (vertical) {
      const x = (i / 28) * 128;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.sin(i) * 3.5, 1024);
    } else {
      const y = (i / 28) * 128;
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y + Math.sin(i) * 3.5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#231b10';
  ctx.font = 'bold 56px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 8; i++) {
    const pos = ((i + 0.5) / 8) * 1024;
    ctx.save();
    if (vertical) {
      ctx.translate(64, pos);
      if (invertLabels) ctx.rotate(Math.PI);
      ctx.fillText(labels[i], 0, 0);
    } else {
      ctx.translate(pos, 66);
      if (invertLabels) ctx.rotate(Math.PI);
      ctx.fillText(labels[i], 0, 0);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createChessboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const sq = size / 8;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  let s = 424242;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      const x0 = c * sq;
      const y0 = r * sq;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, sq, sq);
      ctx.clip();

      // Subtle unique per-square base tone variance matching 3D Chess Game palette
      const jitter = (rand() - 0.5) * 14;
      if (isLight) {
        const cr = Math.round(189 + jitter);
        const cg = Math.round(183 + jitter);
        const cb = Math.round(152 + jitter * 0.85);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      } else {
        const cr = Math.round(123 + jitter);
        const cg = Math.round(81 + jitter * 0.72);
        const cb = Math.round(35 + jitter * 0.45);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      }
      ctx.fillRect(x0, y0, sq, sq);

      // Unique horizontal organic woodgrain streaks inside each individual square
      const grainOffset = rand() * Math.PI * 2;
      const grainCount = 26;
      for (let i = 0; i < grainCount; i++) {
        const gy = y0 + (i / grainCount) * sq + (rand() - 0.5) * 3;
        ctx.strokeStyle = isLight
          ? i % 3 === 0 ? '#d2ccb0' : '#9d9575'
          : i % 3 === 0 ? '#976933' : '#573514';
        ctx.globalAlpha = 0.08 + rand() * 0.14;
        ctx.lineWidth = 1 + rand() * 2.8;
        ctx.beginPath();
        for (let px = 0; px <= sq; px += 8) {
          const wave =
            Math.sin((px / sq) * Math.PI * 2 + grainOffset + i * 0.4) * (2.2 + rand() * 2.6) +
            Math.sin((px / 32) * Math.PI + i * 0.9) * 0.9;
          if (px === 0) ctx.moveTo(x0 + px, gy + wave);
          else ctx.lineTo(x0 + px, gy + wave);
        }
        ctx.stroke();
      }

      // Micro-bevel seam shading on square borders
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = isLight ? '#6e6448' : '#2d1a07';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 1, y0 + 1, sq - 2, sq - 2);
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createBrushedBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let s = 1337;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 0; y < 256; y++) {
    const shade = Math.round(108 + rand() * 40);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const KEY_LIGHT_POS = new THREE.Vector3(10.8, 7.6, 6.2);
const SHADOW_DIR_XZ_MAG = Math.hypot(KEY_LIGHT_POS.x, KEY_LIGHT_POS.z);
const SHADOW_DIR_X = -KEY_LIGHT_POS.x / SHADOW_DIR_XZ_MAG;
const SHADOW_DIR_Z = -KEY_LIGHT_POS.z / SHADOW_DIR_XZ_MAG;
const SHADOW_YAW = Math.atan2(-KEY_LIGHT_POS.z, KEY_LIGHT_POS.x);
const SHADOW_DRIFT_RATIO = SHADOW_DIR_XZ_MAG / (KEY_LIGHT_POS.y + 0.2);

function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Base sits at (384, 128); directional tail stretches along -X matching keyLight vector
  const bx = 384;
  const by = 128;

  // Elongated soft directional cast shadow silhouette (feathered from base toward tip)
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(2.85, 0.72);
  const tailGrad = ctx.createRadialGradient(-44, 0, 10, -48, 0, 88);
  tailGrad.addColorStop(0.0, 'rgba(6, 2, 0, 0.62)');
  tailGrad.addColorStop(0.32, 'rgba(8, 3, 0, 0.46)');
  tailGrad.addColorStop(0.68, 'rgba(10, 4, 1, 0.19)');
  tailGrad.addColorStop(1.0, 'rgba(10, 4, 1, 0.0)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.arc(-44, 0, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Secondary softer wide penumbra around the piece base
  const halo = ctx.createRadialGradient(bx, by, 18, bx, by, 98);
  halo.addColorStop(0.0, 'rgba(8, 3, 0, 0.48)');
  halo.addColorStop(0.45, 'rgba(10, 4, 1, 0.25)');
  halo.addColorStop(0.78, 'rgba(12, 5, 1, 0.07)');
  halo.addColorStop(1.0, 'rgba(12, 5, 1, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Tight dark crevice contact shadow hugging right under the piece base rim
  const core = ctx.createRadialGradient(bx, by, 10, bx, by, 62);
  core.addColorStop(0.0, 'rgba(4, 1, 0, 0.86)');
  core.addColorStop(0.58, 'rgba(6, 2, 0, 0.66)');
  core.addColorStop(0.84, 'rgba(8, 3, 1, 0.22)');
  core.addColorStop(1.0, 'rgba(8, 3, 1, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createCabinetShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawSoftRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    spread: number,
    color: string,
    maxAlpha: number
  ) => {
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const pad = spread * (1 - t);
      const rx = x - pad;
      const ry = y - pad;
      const rw = w + pad * 2;
      const rh = h + pad * 2;
      const r = Math.min(pad * 0.85 + 8, rw / 2, rh / 2);
      ctx.save();
      ctx.globalAlpha = maxAlpha * (0.045 + t * t * 0.14);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.lineTo(rx + rw - r, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
      ctx.lineTo(rx + rw, ry + rh - r);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
      ctx.lineTo(rx + r, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
      ctx.lineTo(rx, ry + r);
      ctx.quadraticCurveTo(rx, ry, rx + r, ry);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };

  // Outer soft ambient occlusion pool under the heavy wooden cabinet
  drawSoftRect(92, 92, size - 184, size - 184, 58, '#050200', 0.65);

  // Offset directional bounce darkening toward -X / -Z matching the raking key light
  drawSoftRect(62, 66, size - 168, size - 168, 62, '#040100', 0.58);

  // Crisp crevice AO hugging directly beneath the cabinet perimeter
  drawSoftRect(98, 98, size - 196, size - 196, 18, '#030100', 0.88);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createBoardInnerAOTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const edge = 26;
  const drawEdge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(12, 6, 2, 0.34)');
    g.addColorStop(0.45, 'rgba(12, 6, 2, 0.12)');
    g.addColorStop(1, 'rgba(12, 6, 2, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  drawEdge(0, 0, 0, edge, 0, 0, size, edge);
  drawEdge(0, size, 0, size - edge, 0, size - edge, size, edge);
  drawEdge(0, 0, edge, 0, 0, 0, edge, size);
  drawEdge(size, 0, size - edge, 0, size - edge, 0, edge, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createMiteredPlankGeometry(outerSpan: number, innerSpan: number, height: number): THREE.ExtrudeGeometry {
  const hwO = outerSpan / 2;
  const hwI = innerSpan / 2;
  const depth = hwO - hwI;
  // Trapezoid in XY meeting neighbor planks at exact 45-degree miter seams
  const shape = new THREE.Shape();
  shape.moveTo(-hwO, 0);
  shape.lineTo(hwO, 0);
  shape.lineTo(hwI, depth);
  shape.lineTo(-hwI, depth);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  // Lay flat on XZ plane so top sits near y = 0
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildLatheProfile(points: Array<[number, number]>, segments = 32): THREE.LatheGeometry {
  const vecs = points.map(([x, y]) => new THREE.Vector2(Math.max(0.002, x), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function createPieceGeometries(): Record<string, THREE.BufferGeometry> {
  // Authentic glossy turned Staunton profiles (pivot at y = 0)
  const pawnBody = buildLatheProfile([
    [0.0, 0.0],
    [0.34, 0.0],
    [0.34, 0.065],
    [0.31, 0.11],
    [0.265, 0.155],
    [0.19, 0.26],
    [0.135, 0.43],
    [0.12, 0.56],
    [0.215, 0.605],
    [0.20, 0.64],
    [0.105, 0.665],
    [0.0, 0.665],
  ]);
  const pawnHead = new THREE.SphereGeometry(0.18, 28, 20);

  const rookBase = buildLatheProfile([
    [0.0, 0.0],
    [0.38, 0.0],
    [0.38, 0.075],
    [0.345, 0.125],
    [0.295, 0.18],
    [0.24, 0.30],
    [0.215, 0.57],
    [0.23, 0.72],
    [0.31, 0.79],
    [0.315, 0.875],
    [0.21, 0.875],
    [0.21, 0.74],
    [0.0, 0.74],
  ]);
  const rookMerlon = new THREE.BoxGeometry(0.125, 0.135, 0.105);
  const rookWell = new THREE.CylinderGeometry(0.205, 0.205, 0.02, 24);

  // Heavy rounded double-stepped Staunton pedestal matched directly to 3D Chess Game knight
  const knightBase = buildLatheProfile([
    [0.0, 0.0],
    [0.39, 0.0],
    [0.39, 0.045],
    [0.37, 0.075],
    [0.395, 0.125],
    [0.378, 0.185],
    [0.32, 0.24],
    [0.258, 0.275],
    [0.285, 0.305],
    [0.248, 0.335],
    [0.0, 0.335],
  ]);

  // Helper to build an outward-facing watertight lofted BufferGeometry from ring vertices
  const buildLoftedGeo = (rings: Array<Array<[number, number, number]>>) => {
    const numRings = rings.length;
    const segs = rings[0].length;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < numRings; i++) {
      for (let j = 0; j < segs; j++) {
        const [vx, vy, vz] = rings[i][j];
        positions.push(vx, vy, vz);
      }
    }
    for (let i = 0; i < numRings - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const jNext = (j + 1) % segs;
        const a = i * segs + j;
        const b = (i + 1) * segs + j;
        const c = (i + 1) * segs + jNext;
        const d = i * segs + jNext;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Smooth sample helper for piecewise control profiles
  const sampleProfile = (
    pts: Array<number[]>,
    t: number
  ): number[] => {
    const clamped = Math.max(0, Math.min(1, t));
    if (clamped <= pts[0][0]) return pts[0].slice(1);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (clamped <= b[0]) {
        const u = (clamped - a[0]) / (b[0] - a[0] || 1);
        const s = u * u * (3 - 2 * u); // smoothstep interpolation
        return a.slice(1).map((av, idx) => av + (b[idx + 1] - av) * s);
      }
    }
    return pts[pts.length - 1].slice(1);
  };

  // 1) Sculpted lofted muscular chest & arched horse neck (+X forward, +Y up, Z side)
  const neckProfile = [
    // [t, cx, cy, rxFront, rxBack, rz]
    [0.00, 0.00, 0.28, 0.242, 0.235, 0.238],
    [0.10, 0.02, 0.34, 0.252, 0.242, 0.238],
    [0.24, 0.055, 0.45, 0.258, 0.246, 0.228],
    [0.42, 0.025, 0.60, 0.205, 0.222, 0.198],
    [0.60, -0.028, 0.75, 0.155, 0.202, 0.172],
    [0.78, -0.062, 0.91, 0.140, 0.168, 0.146],
    [0.91, -0.058, 1.03, 0.118, 0.128, 0.118],
    [0.97, -0.048, 1.085, 0.068, 0.072, 0.068],
    [1.00, -0.042, 1.105, 0.003, 0.003, 0.003],
  ];
  const neckRings: Array<Array<[number, number, number]>> = [];
  const neckRows = 28;
  const neckSegs = 32;
  for (let i = 0; i <= neckRows; i++) {
    const t = i / neckRows;
    const [cx, cy, rxF, rxB, rz] = sampleProfile(neckProfile, t);
    const ring: Array<[number, number, number]> = [];
    // Broad sculpted pectoral swells on the front chest (t = 0.08..0.48)
    const chestBand = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.05) / 0.46)) * Math.PI));
    for (let j = 0; j < neckSegs; j++) {
      const th = (j / neckSegs) * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      let rx = cosT >= 0 ? rxF : rxB;
      // Muscular front chest lobes + subtle center breast dip
      if (cosT > 0.05) {
        const lobes = Math.sin(Math.abs(sinT) * Math.PI * 1.15);
        rx += chestBand * (0.026 * lobes - 0.010 * Math.pow(cosT, 3));
      }
      // Slight spine ridge sharpening along rear mane attachment
      const rzLocal = cosT < -0.45 ? rz * (1 - 0.16 * (-cosT - 0.45)) : rz;
      ring.push([cx + cosT * rx, cy, sinT * rzLocal]);
    }
    neckRings.push(ring);
  }
  const knightNeck = buildLoftedGeo(neckRings);

  // 2) Sculpted lofted horse head, deep jawbone, flat chamfered nose bridge & muzzle
  const headProfile = [
    // [s, hx, hy, rUp, rDown, rZ]
    [0.00, -0.145, 1.035, 0.004, 0.004, 0.004],
    [0.08, -0.105, 1.022, 0.092, 0.125, 0.112],
    [0.22, -0.025, 0.992, 0.128, 0.172, 0.146],
    [0.36, 0.062, 0.935, 0.122, 0.178, 0.142],
    [0.52, 0.155, 0.855, 0.094, 0.122, 0.106],
    [0.70, 0.252, 0.768, 0.078, 0.096, 0.088],
    [0.85, 0.326, 0.702, 0.075, 0.088, 0.088],
    [0.93, 0.362, 0.672, 0.068, 0.082, 0.086],
    [0.98, 0.382, 0.654, 0.042, 0.048, 0.052],
    [1.00, 0.389, 0.648, 0.003, 0.003, 0.003],
  ];
  const headRings: Array<Array<[number, number, number]>> = [];
  const headRows = 26;
  const headSegs = 32;
  const spinePos = (s: number): [number, number] => {
    const p = sampleProfile(headProfile, s);
    return [p[0], p[1]];
  };
  for (let i = 0; i <= headRows; i++) {
    const s = i / headRows;
    const [hx, hy, rUp, rDown, rZ] = sampleProfile(headProfile, s);
    const [p0x, p0y] = spinePos(Math.max(0, s - 0.02));
    const [p1x, p1y] = spinePos(Math.min(1, s + 0.02));
    let tx = p1x - p0x;
    let ty = p1y - p0y;
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;
    // Perpendicular local Up vector (+Y bias): cross(R=+Z, T) -> (-ty, tx)
    const ux = -ty;
    const uy = tx;

    const ring: Array<[number, number, number]> = [];
    // Slight mouth notch carved underneath upper lip near muzzle tip (s = 0.74..0.94)
    const mouthBand = Math.max(0, Math.sin(Math.min(1, Math.max(0, (s - 0.72) / 0.22)) * Math.PI));
    // Crisp flat sculpted forehead/nose bridge plane along top of snout
    const bridgeFlat = Math.max(0, Math.min(1, (s - 0.28) / 0.55));
    // Cheekbone swell around eye/masseter region
    const cheekBand = Math.max(0, Math.sin(Math.min(1, Math.max(0, (s - 0.14) / 0.34)) * Math.PI));

    for (let j = 0; j < headSegs; j++) {
      const th = (j / headSegs) * Math.PI * 2;
      const cosT = Math.cos(th); // +Z side
      const sinT = Math.sin(th); // +U up / -U down
      let uDist = sinT >= 0 ? sinT * rUp : sinT * rDown;
      let zDist = cosT * rZ;

      // Flatten upper bridge slightly into the signature chiseled Staunton horse face
      if (sinT > 0.45) {
        uDist -= bridgeFlat * (sinT - 0.45) * 0.024;
        zDist *= 1.0 - bridgeFlat * (sinT - 0.45) * 0.28;
      }
      // Round muscular cheeks/jowls subtly on lower sides
      if (sinT < 0.2 && sinT > -0.75) {
        zDist += Math.sign(cosT) * cheekBand * Math.abs(cosT) * 0.018;
      }
      // Carve clean upper-lip vs lower-chin mouth groove near underside of muzzle
      if (sinT < -0.45 && sinT > -0.82) {
        const notch = mouthBand * Math.sin(((sinT + 0.82) / 0.37) * Math.PI);
        uDist += notch * 0.018;
        zDist *= 1.0 - notch * 0.18;
      }
      // Squared-off gentle flare at nostrils near muzzle tip
      if (s > 0.82 && s < 0.96 && sinT > -0.35 && sinT < 0.35) {
        zDist += Math.sign(cosT) * Math.pow(Math.abs(cosT), 2) * 0.014;
      }

      ring.push([hx + ux * uDist, hy + uy * uDist, zDist]);
    }
    headRings.push(ring);
  }
  const knightHead = buildLoftedGeo(headRings);

  // 3) Continuous carved curved mohawk MANE fin hugging the entire arched back of the neck
  const maneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.225, 0.39, 0),
    new THREE.Vector3(-0.268, 0.56, 0),
    new THREE.Vector3(-0.262, 0.75, 0),
    new THREE.Vector3(-0.228, 0.93, 0),
    new THREE.Vector3(-0.155, 1.07, 0),
    new THREE.Vector3(-0.052, 1.135, 0),
  ]);
  const maneShape = new THREE.Shape();
  const maneSamples = 24;
  for (let i = 0; i <= maneSamples; i++) {
    const t = i / maneSamples;
    const p = maneCurve.getPoint(t);
    const tang = maneCurve.getTangent(t);
    const nx = -tang.y; // outward backward normal along (-X, +Y)
    const ny = tang.x;
    const depth = 0.012 + Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.068;
    const ox = p.x + nx * depth;
    const oy = p.y + ny * depth;
    if (i === 0) maneShape.moveTo(ox, oy);
    else maneShape.lineTo(ox, oy);
  }
  for (let i = maneSamples; i >= 0; i--) {
    const t = i / maneSamples;
    const p = maneCurve.getPoint(t);
    const tang = maneCurve.getTangent(t);
    const nx = -tang.y;
    const ny = tang.x;
    maneShape.lineTo(p.x - nx * 0.025, p.y - ny * 0.025);
  }
  maneShape.closePath();

  const knightManeFin = new THREE.ExtrudeGeometry(maneShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  knightManeFin.translate(0, 0, -0.026);
  knightManeFin.computeVertexNormals();

  // Sharp parallel comb-tooth notches carved along both sides of the mane fin
  const knightManeRib = new THREE.BoxGeometry(0.088, 0.017, 0.082);

  // 4) Cupped leaf-shaped Staunton horse ear (not a plain cone!)
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.042, 0.0);
  earShape.quadraticCurveTo(-0.052, 0.08, -0.008, 0.165);
  earShape.quadraticCurveTo(0.006, 0.175, 0.016, 0.160);
  earShape.quadraticCurveTo(0.048, 0.082, 0.036, 0.0);
  earShape.closePath();
  const knightEar = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  knightEar.translate(0, 0, -0.011);
  // Subtle cupped hollowing on forward face
  const ePos = knightEar.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < ePos.count; i++) {
    const ey = ePos.getY(i);
    const ez = ePos.getZ(i);
    const taper = Math.max(0.28, 1 - (ey / 0.18) * 0.68);
    ePos.setZ(i, ez * taper);
  }
  ePos.needsUpdate = true;
  knightEar.computeVertexNormals();

  // Secondary sculpted knight facial features
  const knightEye = new THREE.SphereGeometry(0.024, 12, 10);
  knightEye.scale(1.35, 0.72, 0.62);
  const knightBrow = new THREE.SphereGeometry(0.036, 12, 10);
  knightBrow.scale(1.45, 0.68, 0.76);
  const knightNostril = new THREE.SphereGeometry(0.019, 10, 8);
  knightNostril.scale(1.2, 0.8, 0.68);
  const knightNostrilPad = new THREE.SphereGeometry(0.032, 12, 10);
  knightNostrilPad.scale(1.15, 0.82, 0.8);
  const knightCollarRing = new THREE.TorusGeometry(0.242, 0.016, 10, 32);
  knightCollarRing.rotateX(Math.PI / 2);

  const bishopBody = buildLatheProfile([
    [0.0, 0.0],
    [0.35, 0.0],
    [0.35, 0.07],
    [0.31, 0.12],
    [0.26, 0.18],
    [0.19, 0.32],
    [0.14, 0.58],
    [0.125, 0.74],
    [0.225, 0.79],
    [0.22, 0.83],
    [0.13, 0.86],
    [0.19, 0.98],
    [0.205, 1.09],
    [0.15, 1.24],
    [0.06, 1.34],
    [0.0, 1.35],
  ]);
  const bishopFinial = new THREE.SphereGeometry(0.065, 16, 12);
  const bishopCut = new THREE.BoxGeometry(0.045, 0.20, 0.42);

  const queenBody = buildLatheProfile([
    [0.0, 0.0],
    [0.38, 0.0],
    [0.38, 0.08],
    [0.34, 0.14],
    [0.28, 0.21],
    [0.205, 0.38],
    [0.155, 0.68],
    [0.14, 0.90],
    [0.245, 0.95],
    [0.24, 1.00],
    [0.15, 1.03],
    [0.255, 1.24],
    [0.27, 1.32],
    [0.19, 1.30],
    [0.11, 1.37],
    [0.0, 1.38],
  ]);
  const queenPearl = new THREE.SphereGeometry(0.048, 12, 10);
  const queenTopOrb = new THREE.SphereGeometry(0.075, 18, 14);

  const kingBody = buildLatheProfile([
    [0.0, 0.0],
    [0.40, 0.0],
    [0.40, 0.09],
    [0.36, 0.15],
    [0.30, 0.23],
    [0.215, 0.42],
    [0.165, 0.76],
    [0.15, 1.00],
    [0.265, 1.06],
    [0.26, 1.11],
    [0.165, 1.15],
    [0.265, 1.39],
    [0.255, 1.46],
    [0.14, 1.50],
    [0.0, 1.51],
  ]);
  const crossVert = new THREE.BoxGeometry(0.10, 0.32, 0.09);
  const crossHorz = new THREE.BoxGeometry(0.27, 0.095, 0.09);
  const crossCap = new THREE.BoxGeometry(0.135, 0.055, 0.10);
  const crossSideCap = new THREE.BoxGeometry(0.055, 0.135, 0.10);

  const baseRing = new THREE.TorusGeometry(0.34, 0.019, 8, 32);
  baseRing.rotateX(Math.PI / 2);

  const aoShadowGeo = new THREE.PlaneGeometry(2.6, 1.3);
  aoShadowGeo.translate(-0.65, 0, 0);
  aoShadowGeo.rotateX(-Math.PI / 2);

  return {
    pawnBody,
    pawnHead,
    rookBase,
    rookMerlon,
    rookWell,
    knightBase,
    knightNeck,
    knightHead,
    knightManeFin,
    knightManeRib,
    knightEar,
    knightEye,
    knightBrow,
    knightNostril,
    knightNostrilPad,
    knightCollarRing,
    bishopBody,
    bishopFinial,
    bishopCut,
    queenBody,
    queenPearl,
    queenTopOrb,
    kingBody,
    crossVert,
    crossHorz,
    crossCap,
    crossSideCap,
    baseRing,
    aoShadowGeo,
  };
}

function getPieceAoScale(type: PieceType): number {
  switch (type) {
    case 'p':
      return 0.88;
    case 'r':
      return 1.05;
    case 'n':
      return 1.15;
    case 'b':
      return 1.18;
    case 'q':
      return 1.32;
    case 'k':
      return 1.44;
    default:
      return 1.05;
  }
}

function buildPieceGroup(
  type: PieceType,
  color: PieceColor,
  geos: Record<string, THREE.BufferGeometry>,
  mainMat: THREE.Material,
  accentMat: THREE.Material,
  cutMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  g.userData.aoBaseScale = getPieceAoScale(type);

  if (type === 'p') {
    addMesh(geos.pawnBody, mainMat);
    addMesh(geos.pawnHead, mainMat, 0, 0.80, 0);
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(0.96, 1, 0.96);
  } else if (type === 'r') {
    addMesh(geos.rookBase, mainMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = addMesh(geos.rookMerlon, mainMat, Math.cos(a) * 0.26, 0.935, Math.sin(a) * 0.26);
      m.rotation.y = -a + Math.PI / 2;
    }
    const well = new THREE.Mesh(geos.rookWell, cutMat);
    well.position.set(0, 0.755, 0);
    g.add(well);
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(1.06, 1, 1.06);
  } else if (type === 'n') {
    addMesh(geos.knightBase, mainMat);
    addMesh(geos.knightCollarRing, accentMat, 0, 0.33, 0);

    const bust = new THREE.Group();

    // Seamless lofted muscular chest & arched neck
    const neck = new THREE.Mesh(geos.knightNeck, mainMat);
    neck.castShadow = true;
    neck.receiveShadow = true;
    bust.add(neck);

    // Seamless lofted downward-angled horse head, deep jawbone & chamfered muzzle
    const head = new THREE.Mesh(geos.knightHead, mainMat);
    head.castShadow = true;
    head.receiveShadow = true;
    bust.add(head);

    // Continuous carved comb-fin mane hugging the arched back of the neck
    const maneFin = new THREE.Mesh(geos.knightManeFin, mainMat);
    maneFin.castShadow = true;
    maneFin.receiveShadow = true;
    bust.add(maneFin);

    // 18 parallel carved comb-tooth notches along the curved mane spine (matches 3D Chess Game!)
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.225, 0.39, 0),
      new THREE.Vector3(-0.268, 0.56, 0),
      new THREE.Vector3(-0.262, 0.75, 0),
      new THREE.Vector3(-0.228, 0.93, 0),
      new THREE.Vector3(-0.155, 1.07, 0),
      new THREE.Vector3(-0.052, 1.135, 0),
    ]);
    const ribCount = 18;
    for (let i = 0; i < ribCount; i++) {
      const t = 0.04 + (i / (ribCount - 1)) * 0.92;
      const p = ribCurve.getPoint(t);
      const tang = ribCurve.getTangent(t);
      const angle = Math.atan2(tang.y, tang.x) - Math.PI / 2;
      const nx = -tang.y;
      const ny = tang.x;
      const depth = 0.008 + Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.036;
      const rib = new THREE.Mesh(geos.knightManeRib, accentMat);
      rib.position.set(p.x + nx * depth, p.y + ny * depth, 0);
      rib.rotation.z = angle + 0.08;
      rib.scale.set(0.55 + Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.52, 1, 1);
      rib.castShadow = true;
      rib.receiveShadow = true;
      bust.add(rib);
    }

    // Twin cupped leaf-shaped ears, sculpted brow ridges, almond eyes & flared nostrils
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(geos.knightEar, mainMat);
      ear.position.set(-0.068, 1.075, side * 0.072);
      ear.rotation.y = Math.PI / 2 + side * 0.24; // face outward-forward
      ear.rotation.x = side * 0.14;
      ear.rotation.z = -0.18;
      ear.castShadow = true;
      ear.receiveShadow = true;
      bust.add(ear);

      const brow = new THREE.Mesh(geos.knightBrow, mainMat);
      brow.position.set(0.085, 0.978, side * 0.106);
      brow.rotation.z = -0.58;
      brow.rotation.y = side * 0.26;
      brow.castShadow = true;
      bust.add(brow);

      const eye = new THREE.Mesh(geos.knightEye, accentMat);
      eye.position.set(0.095, 0.942, side * 0.114);
      eye.rotation.z = -0.52;
      eye.rotation.y = side * 0.28;
      bust.add(eye);

      const nostrilPad = new THREE.Mesh(geos.knightNostrilPad, mainMat);
      nostrilPad.position.set(0.322, 0.706, side * 0.056);
      nostrilPad.rotation.z = -0.62;
      nostrilPad.castShadow = true;
      bust.add(nostrilPad);

      const nostril = new THREE.Mesh(geos.knightNostril, accentMat);
      nostril.position.set(0.344, 0.692, side * 0.060);
      nostril.rotation.z = -0.62;
      bust.add(nostril);
    }

    // Rotate +X forward snout to face -Z (opponent side for White)
    bust.rotation.y = Math.PI / 2;
    g.add(bust);
    if (color === 'b') {
      g.rotation.y = Math.PI;
    }
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(1.13, 1, 1.13);
  } else if (type === 'b') {
    addMesh(geos.bishopBody, mainMat);
    addMesh(geos.bishopFinial, mainMat, 0, 1.38, 0);
    const cut = addMesh(geos.bishopCut, cutMat, 0.08, 1.12, 0);
    cut.rotation.z = -0.58;
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(1.03, 1, 1.03);
  } else if (type === 'q') {
    addMesh(geos.queenBody, mainMat);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addMesh(geos.queenPearl, mainMat, Math.cos(a) * 0.26, 1.35, Math.sin(a) * 0.26);
    }
    addMesh(geos.queenTopOrb, mainMat, 0, 1.44, 0);
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(1.12, 1, 1.12);
  } else {
    addMesh(geos.kingBody, mainMat);
    addMesh(geos.crossVert, mainMat, 0, 1.66, 0);
    addMesh(geos.crossHorz, mainMat, 0, 1.70, 0);
    addMesh(geos.crossCap, mainMat, 0, 1.815, 0);
    addMesh(geos.crossSideCap, mainMat, -0.135, 1.70, 0);
    addMesh(geos.crossSideCap, mainMat, 0.135, 1.70, 0);
    const ring = addMesh(geos.baseRing, accentMat, 0, 0.02, 0);
    ring.scale.set(1.18, 1, 1.18);
  }

  return g;
}

function getCameraCoords(preset: CameraPreset3D, flipped: boolean): THREE.Vector3 {
  const side = flipped ? -1 : 1;
  switch (preset) {
    case 'top':
      return new THREE.Vector3(0, 13.8, 0.5 * side);
    case 'low':
      return new THREE.Vector3(0, 4.3, 9.6 * side);
    case 'angle':
      return new THREE.Vector3(7.4 * side, 8.0, 9.2 * side);
    case 'classic':
    default:
      // Heroic 3/4 isometric framing showing the entire wooden cabinet + captured pieces on the table
      return new THREE.Vector3(1.65 * side, 10.1, 9.5 * side);
  }
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = ({
  state,
  flipped = false,
  interactive = true,
  allowedColor = 'both',
  autoQueen = false,
  lastMove = null,
  moves = [],
  cameraPreset = 'classic',
  cameraResetNonce = 0,
  onMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedSq, setSelectedSq] = useState<[number, number] | null>(null);
  const [pendingPromo, setPendingPromo] = useState<Move[] | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const legalMoves = useMemo(() => {
    if (!interactive) return [];
    return getLegalMoves(state);
  }, [state, interactive]);

  const selectedLegalMoves = useMemo(() => {
    if (!selectedSq) return [];
    return legalMoves.filter(
      (m) => m.from && m.from[0] === selectedSq[0] && m.from[1] === selectedSq[1]
    );
  }, [legalMoves, selectedSq]);

  const checkedKingSq = useMemo<[number, number] | null>(() => {
    const k = findKing(state.board, state.turn);
    if (k && isSquareAttacked(state.board, k[0], k[1], state.turn === 'w' ? 'b' : 'w')) {
      return k;
    }
    return null;
  }, [state]);

  // Mutable refs so React state updates never rebuild the WebGL context
  const stateRef = useRef(state);
  stateRef.current = state;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const allowedColorRef = useRef(allowedColor);
  allowedColorRef.current = allowedColor;
  const autoQueenRef = useRef(autoQueen);
  autoQueenRef.current = autoQueen;
  const selectedSqRef = useRef(selectedSq);
  selectedSqRef.current = selectedSq;
  const legalMovesRef = useRef(legalMoves);
  legalMovesRef.current = legalMoves;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const sceneSyncRef = useRef<{
    syncBoard: () => void;
    syncHighlights: () => void;
    flyToPreset: (preset: CameraPreset3D, flipped: boolean) => void;
  } | null>(null);

  const lastMoveRef = useRef(lastMove);
  lastMoveRef.current = lastMove;
  const movesRef = useRef(moves);
  movesRef.current = moves;
  const checkedKingRef = useRef(checkedKingSq);
  checkedKingRef.current = checkedKingSq;

  // Clear selection if board turn/position changes externally
  useEffect(() => {
    setSelectedSq(null);
    setPendingPromo(null);
  }, [state.turn, state.halfmoveClock, state.fullmoveNumber]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = true;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#281004');
    scene.fog = new THREE.Fog('#281004', 24, 52);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.1,
      80
    );
    camera.position.copy(getCameraCoords(cameraPreset, flipped));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.25, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 5.2;
    controls.maxDistance = 24;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = 1.32;
    controls.update();

    // Dramatic golden-hour 3-point lighting rig for long, unmistakable shadows across the board and table
    const hemiLight = new THREE.HemisphereLight(0xf6efe0, 0x2a180c, 0.28);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 4.4);
    keyLight.position.copy(KEY_LIGHT_POS);
    keyLight.target.position.set(0, -0.2, 0);
    keyLight.castShadow = true;
    const shadowRes = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1.5;
    keyLight.shadow.camera.far = 38;
    const d = 11.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.00015;
    keyLight.shadow.normalBias = 0.012;
    keyLight.shadow.radius = 2.2;
    keyLight.shadow.autoUpdate = true;
    scene.add(keyLight);
    scene.add(keyLight.target);
    keyLight.updateMatrixWorld();
    keyLight.target.updateMatrixWorld();

    const rimLight = new THREE.DirectionalLight(0xdce8f8, 0.20);
    rimLight.position.set(-8.4, 6.8, -7.8);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Procedural Wood, Per-Square Board, Brushed Bump & Multi-Layer Contact AO Textures
    const boardTex = createChessboardTexture(maxAniso);
    const frameTex = createWoodTexture('#7c5a2d', '#4d3515', '#9c7440', maxAniso, 73);
    frameTex.repeat.set(0.28, 0.28);
    const tableTex = createWoodTexture('#733b1d', '#4a200a', '#8c4b24', maxAniso, 99);
    const brushedBumpTex = createBrushedBumpTexture();
    const aoShadowTex = createContactShadowTexture();
    const cabinetAoTex = createCabinetShadowTexture();
    const boardInnerAoTex = createBoardInnerAOTexture();

    const filesTexBottom = createCoordinateStripTexture(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], maxAniso, false, false);
    const filesTexTop = createCoordinateStripTexture(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], maxAniso, false, true);
    const ranksTexLeft = createCoordinateStripTexture(['8', '7', '6', '5', '4', '3', '2', '1'], maxAniso, true, false);
    const ranksTexRight = createCoordinateStripTexture(['8', '7', '6', '5', '4', '3', '2', '1'], maxAniso, true, true);

    const boardTopMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.36,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameTex,
      roughness: 0.48,
      metalness: 0.03,
      envMapIntensity: 0.18,
    });
    const grooveMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a14,
      roughness: 0.85,
      metalness: 0.03,
      envMapIntensity: 0.10,
    });
    const tableMat = new THREE.MeshStandardMaterial({
      map: tableTex,
      roughness: 0.74,
      metalness: 0.02,
      envMapIntensity: 0.10,
    });
    const coordFilesMat = new THREE.MeshStandardMaterial({
      map: filesTexBottom,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });
    const coordFilesTopMat = new THREE.MeshStandardMaterial({
      map: filesTexTop,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });
    const coordRanksMat = new THREE.MeshStandardMaterial({
      map: ranksTexLeft,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });
    const coordRanksRightMat = new THREE.MeshStandardMaterial({
      map: ranksTexRight,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });
    const cabinetAoMat = new THREE.MeshBasicMaterial({
      map: cabinetAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const boardInnerAoMat = new THREE.MeshBasicMaterial({
      map: boardInnerAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    // Piece Materials matched to the 3D Chess Game reference screenshot:
    // White: high-polish luminous gold with crisp mirror-like clearcoat shine
    // Black: deep warm lacquered crimson-red (#7b1506 core / #5b0c00 shadow / #ac4636 glossy highlight)
    const whitePieceMat = new THREE.MeshPhysicalMaterial({
      color: 0xedd06c,
      metalness: 0.88,
      roughness: 0.13,
      clearcoat: 0.85,
      clearcoatRoughness: 0.05,
      emissive: 0x221704,
      envMapIntensity: 1.85,
      bumpMap: brushedBumpTex,
      bumpScale: 0.004,
    });
    const whiteAccentMat = new THREE.MeshStandardMaterial({
      color: 0xb0861c,
      metalness: 0.9,
      roughness: 0.18,
      envMapIntensity: 1.55,
    });
    const blackPieceMat = new THREE.MeshPhysicalMaterial({
      color: 0x6e1205,
      metalness: 0.02,
      roughness: 0.24,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.85,
    });
    const blackAccentMat = new THREE.MeshStandardMaterial({
      color: 0x3b0903,
      metalness: 0.06,
      roughness: 0.34,
      envMapIntensity: 0.70,
    });
    const cutDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1c0706,
      roughness: 0.9,
      metalness: 0.05,
    });

    // Warm dark mahogany tabletop surface grounding the cabinet
    const tableGeo = new THREE.PlaneGeometry(58, 58);
    tableGeo.rotateX(-Math.PI / 2);
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = -0.54;
    table.receiveShadow = true;
    scene.add(table);

    // Rich grounded contact AO + directional cast shadow skirt beneath the wooden chessboard cabinet
    const cabinetAoGeo = new THREE.PlaneGeometry(18.6, 18.6);
    cabinetAoGeo.rotateX(-Math.PI / 2);
    const cabinetAoMesh = new THREE.Mesh(cabinetAoGeo, cabinetAoMat);
    cabinetAoMesh.position.set(-0.92, TABLE_TOP_Y + 0.006, -0.53);
    cabinetAoMesh.renderOrder = 1;
    scene.add(cabinetAoMesh);

    // Authentic 4-piece Mitered 45° Corner Hardwood Cabinet Frame (matching 3D Chess Game!)
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const cabinetUnderGeo = new THREE.BoxGeometry(11.35, 0.46, 11.35);
    const cabinetUnder = new THREE.Mesh(cabinetUnderGeo, grooveMat);
    cabinetUnder.position.y = -0.31;
    cabinetUnder.receiveShadow = true;
    cabinetUnder.castShadow = true;
    boardGroup.add(cabinetUnder);

    const plankGeo = createMiteredPlankGeometry(11.55, 9.18, 0.44);
    for (let i = 0; i < 4; i++) {
      const plank = new THREE.Mesh(plankGeo, frameMat);
      plank.rotation.y = (i * Math.PI) / 2;
      plank.position.set(0, -0.455, 0);
      if (i === 0) plank.position.z = 5.775;
      else if (i === 1) plank.position.x = 5.775;
      else if (i === 2) plank.position.z = -5.775;
      else plank.position.x = -5.775;
      plank.receiveShadow = true;
      plank.castShadow = true;
      boardGroup.add(plank);
    }

    // Coordinate border strips matching reference orientation (top & right aligned to exact squares, letters rotated 180° for Black!)
    const railHGeo = new THREE.BoxGeometry(8.0, 0.09, 0.56);
    const railVGeo = new THREE.BoxGeometry(0.56, 0.09, 8.0);
    const cornerGeo = new THREE.BoxGeometry(0.56, 0.09, 0.56);
    const cornerMat = new THREE.MeshStandardMaterial({
      color: 0xbcb597,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });

    const bottomRail = new THREE.Mesh(railHGeo, coordFilesMat);
    bottomRail.position.set(0, -0.025, 4.28);
    bottomRail.receiveShadow = true;
    bottomRail.castShadow = true;
    boardGroup.add(bottomRail);

    const topRail = new THREE.Mesh(railHGeo, coordFilesTopMat);
    topRail.position.set(0, -0.025, -4.28);
    topRail.receiveShadow = true;
    topRail.castShadow = true;
    boardGroup.add(topRail);

    const leftRail = new THREE.Mesh(railVGeo, coordRanksMat);
    leftRail.position.set(-4.28, -0.025, 0);
    leftRail.receiveShadow = true;
    leftRail.castShadow = true;
    boardGroup.add(leftRail);

    const rightRail = new THREE.Mesh(railVGeo, coordRanksRightMat);
    rightRail.position.set(4.28, -0.025, 0);
    rightRail.receiveShadow = true;
    rightRail.castShadow = true;
    boardGroup.add(rightRail);

    for (const cx of [-4.28, 4.28]) {
      for (const cz of [-4.28, 4.28]) {
        const cm = new THREE.Mesh(cornerGeo, cornerMat);
        cm.position.set(cx, -0.025, cz);
        cm.receiveShadow = true;
        cm.castShadow = true;
        boardGroup.add(cm);
      }
    }

    // Crisp recessed dark inlay grooves around inner 8x8 board and outer coordinate border
    const trimHGeo = new THREE.BoxGeometry(8.08, 0.06, 0.045);
    const trimVGeo = new THREE.BoxGeometry(0.045, 0.06, 8.08);
    const outerGrooveHGeo = new THREE.BoxGeometry(9.20, 0.06, 0.055);
    const outerGrooveVGeo = new THREE.BoxGeometry(0.055, 0.06, 9.20);
    for (const z of [-4.01, 4.01]) {
      const m = new THREE.Mesh(trimHGeo, grooveMat);
      m.position.set(0, -0.008, z);
      boardGroup.add(m);
    }
    for (const x of [-4.01, 4.01]) {
      const m = new THREE.Mesh(trimVGeo, grooveMat);
      m.position.set(x, -0.008, 0);
      boardGroup.add(m);
    }
    for (const z of [-4.575, 4.575]) {
      const m = new THREE.Mesh(outerGrooveHGeo, grooveMat);
      m.position.set(0, -0.006, z);
      boardGroup.add(m);
    }
    for (const x of [-4.575, 4.575]) {
      const m = new THREE.Mesh(outerGrooveVGeo, grooveMat);
      m.position.set(x, -0.006, 0);
      boardGroup.add(m);
    }

    // Unified 8x8 unique woodgrain board top + inner border seam AO + invisible square hit planes
    const boardTopGeo = new THREE.PlaneGeometry(8.0, 8.0);
    boardTopGeo.rotateX(-Math.PI / 2);
    const boardTopMesh = new THREE.Mesh(boardTopGeo, boardTopMat);
    boardTopMesh.position.set(0, 0, 0);
    boardTopMesh.receiveShadow = true;
    boardGroup.add(boardTopMesh);

    const boardInnerAoMesh = new THREE.Mesh(boardTopGeo, boardInnerAoMat);
    boardInnerAoMesh.position.set(0, 0.002, 0);
    boardInnerAoMesh.renderOrder = 1;
    boardGroup.add(boardInnerAoMesh);

    // Dedicated flat world-aligned contact shadow layer so airborne/tilted pieces always project crisp flat shadows below!
    const aoShadowGroup = new THREE.Group();
    scene.add(aoShadowGroup);

    const sqHitGeo = new THREE.PlaneGeometry(SQ, SQ);
    sqHitGeo.rotateX(-Math.PI / 2);
    const sqHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const squareMeshes: THREE.Mesh[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const m = new THREE.Mesh(sqHitGeo, sqHitMat);
        const [x, z] = sqToWorld(r, c);
        m.position.set(x, 0.002, z);
        m.userData = { sq: [r, c] as [number, number] };
        boardGroup.add(m);
        squareMeshes.push(m);
      }
    }

    // Overlay highlight layers (polygonOffset prevents any Z-fighting)
    const highlightGroup = new THREE.Group();
    boardGroup.add(highlightGroup);

    const lastMoveGeo = new THREE.PlaneGeometry(0.96, 0.96);
    lastMoveGeo.rotateX(-Math.PI / 2);
    const lastMoveMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const selMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const checkRingGeo = new THREE.RingGeometry(0.35, 0.46, 32);
    checkRingGeo.rotateX(-Math.PI / 2);
    const checkMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const dotGeo = new THREE.CircleGeometry(0.15, 20);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const capRingGeo = new THREE.RingGeometry(0.33, 0.43, 28);
    capRingGeo.rotateX(-Math.PI / 2);
    const capMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });

    // Composite 3D Staunton Piece Geometries & Active Piece Map
    const pieceGeos = createPieceGeometries();
    const piecesGroup = new THREE.Group();
    boardGroup.add(piecesGroup);

    // Captured pieces rest neatly on the mahogany tabletop beside the wooden cabinet
    const capturedGroup = new THREE.Group();
    scene.add(capturedGroup);

    type PieceEntry = {
      group: THREE.Group;
      key: string;
      r: number;
      c: number;
      targetX: number;
      targetY: number;
      targetZ: number;
      jumpProgress: number; // < 1 while a knight performs slanted leap -> crisp drop -> settle
      jumpStartX: number;
      jumpStartZ: number;
      castleKind: 'none' | 'king' | 'rook';
      castleProgress: number; // < 1 while king slides or rook arcs over king
      castleDelay: number;
      castleStartX: number;
      castleStartZ: number;
      baseRotY: number;
      aoDisc: THREE.Mesh;
      aoMat: THREE.MeshBasicMaterial;
      aoBaseScale: number;
    };
    const pieceEntries = new Map<string, PieceEntry>();

    type CapturedEntry = {
      group: THREE.Group;
      key: string;
      targetX: number;
      targetY: number;
      targetZ: number;
      arcProgress: number; // 0..1 while hopping onto the table
      arcDelay: number; // wait for attacking knight to arrive over the square
      startX: number;
      startZ: number;
      aoDisc: THREE.Mesh;
      aoMat: THREE.MeshBasicMaterial;
      aoBaseScale: number;
    };
    const capturedEntries = new Map<string, CapturedEntry>();
    let hasInitialCapturedSync = false;

    const createPieceAo = (baseScale: number) => {
      const aoMat = new THREE.MeshBasicMaterial({
        map: aoShadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const aoDisc = new THREE.Mesh(pieceGeos.aoShadowGeo, aoMat);
      aoDisc.rotation.y = SHADOW_YAW;
      aoDisc.scale.set(baseScale, 1, Math.max(0.92, baseScale * 0.88));
      aoDisc.castShadow = false;
      aoDisc.receiveShadow = false;
      aoDisc.renderOrder = 2;
      aoShadowGroup.add(aoDisc);
      return { aoDisc, aoMat };
    };

    const syncFlatAoShadow = (
      aoDisc: THREE.Mesh,
      aoMat: THREE.MeshBasicMaterial,
      baseScale: number,
      pieceX: number,
      pieceY: number,
      pieceZ: number,
      groundY: number
    ) => {
      const height = Math.max(0, pieceY - groundY);
      // Drift elongated shadow away from keyLight along exact light ray as piece lifts into the air!
      const driftDist = height * SHADOW_DRIFT_RATIO;
      const driftX = SHADOW_DIR_X * driftDist;
      const driftZ = SHADOW_DIR_Z * driftDist;
      aoDisc.position.set(pieceX + driftX, groundY + 0.005, pieceZ + driftZ);
      aoDisc.rotation.y = SHADOW_YAW;
      aoDisc.scale.set(
        baseScale * (1 + height * 0.22),
        1,
        Math.max(0.92, baseScale * 0.88) * (1 + height * 0.26)
      );
      aoMat.opacity = Math.max(0.18, Math.min(0.96, 0.96 - height * 0.28));
      aoDisc.visible = true;
    };

    // Transition animation tracking
    let flyingCam = false;
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const elapsed = (now - lastTime) / 1000;
        const dt = elapsed > 0.12 ? 0.016 : Math.min(0.05, Math.max(0.001, elapsed));
        lastTime = now;

        let animating = false;

        if (flyingCam) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 7.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 7.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 7.5, dt);
          if (camera.position.distanceTo(_targetCamPos) < 0.04) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            flyingCam = false;
          } else {
            animating = true;
          }
        }

        // Smooth piece gliding + selected piece lift + 3-phase Knight jump (up -> travel -> down)
        pieceEntries.forEach((entry) => {
          const isSel =
            selectedSqRef.current &&
            selectedSqRef.current[0] === entry.r &&
            selectedSqRef.current[1] === entry.c;
          const wantY = isSel ? 0.32 : BOARD_TOP_Y;
          entry.targetY = wantY;

          if (entry.castleKind === 'king' && entry.castleProgress < 1) {
            // 3D Chess Game castling (Step 1): King glides smoothly two squares along the board first
            entry.castleProgress = Math.min(1, entry.castleProgress + dt / 0.46);
            const t = entry.castleProgress;
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const x = THREE.MathUtils.lerp(entry.castleStartX, entry.targetX, ease);
            const z = THREE.MathUtils.lerp(entry.castleStartZ, entry.targetZ, ease);
            entry.group.position.set(x, BOARD_TOP_Y, z);
            syncFlatAoShadow(entry.aoDisc, entry.aoMat, entry.aoBaseScale, x, BOARD_TOP_Y, z, BOARD_TOP_Y);
            if (entry.castleProgress >= 1) {
              entry.castleKind = 'none';
            }
            animating = true;
            return;
          }

          if (entry.castleKind === 'rook' && entry.castleProgress < 1) {
            // 3D Chess Game castling (Step 2): Rook waits briefly for King, then lifts high cleanly over the King's crown and drops beside it
            if (entry.castleDelay > 0) {
              entry.castleDelay = Math.max(0, entry.castleDelay - dt);
              entry.group.position.set(entry.castleStartX, BOARD_TOP_Y, entry.castleStartZ);
              syncFlatAoShadow(
                entry.aoDisc,
                entry.aoMat,
                entry.aoBaseScale,
                entry.castleStartX,
                BOARD_TOP_Y,
                entry.castleStartZ,
                BOARD_TOP_Y
              );
              animating = true;
              return;
            }
            entry.castleProgress = Math.min(1, entry.castleProgress + dt / 0.72);
            const t = entry.castleProgress;
            const peakY = 2.12; // clears King cross crown (~1.86) with crisp daylight

            let x = entry.targetX;
            let y = wantY;
            let z = entry.targetZ;
            if (t < 0.86) {
              const p = t / 0.86;
              const horizEase = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
              x = THREE.MathUtils.lerp(entry.castleStartX, entry.targetX, horizEase);
              z = THREE.MathUtils.lerp(entry.castleStartZ, entry.targetZ, horizEase);
              // Fuller high-clearance plateau right over the King's crown
              y = BOARD_TOP_Y + peakY * Math.pow(Math.sin(p * Math.PI), 0.76);
            } else {
              const p = (t - 0.86) / 0.14;
              // Crisp weighted wood-board landing settle
              y = wantY + Math.sin(p * Math.PI) * 0.038 * (1 - p);
            }

            entry.group.position.set(x, y, z);
            syncFlatAoShadow(entry.aoDisc, entry.aoMat, entry.aoBaseScale, x, y, z, BOARD_TOP_Y);
            if (entry.castleProgress >= 1) {
              entry.castleKind = 'none';
            }
            animating = true;
            return;
          }

          if (entry.jumpProgress < 1) {
            // Smooth 3-phase 3D Chess Game knight jump (C1 continuous, zero mid-air snaps):
            // 0.00..0.54: slanted diagonal climb straight up to directly above the target square
            // 0.54..0.86: crisp gravity-accelerated vertical drop straight down onto the square
            // 0.86..1.00: subtle tactile wood-board landing settle
            entry.jumpProgress = Math.min(1, entry.jumpProgress + dt / 0.78);
            const t = entry.jumpProgress;
            const peakY = 1.70;

            const jdx = entry.targetX - entry.jumpStartX;
            const jdz = entry.targetZ - entry.jumpStartZ;
            const jLen = Math.hypot(jdx, jdz) || 1;
            const ux = jdx / jLen;
            const uz = jdz / jLen;

            let x = entry.targetX;
            let y = wantY;
            let z = entry.targetZ;
            let tiltAngle = 0;

            if (t < 0.54) {
              const p = t / 0.54;
              // Crisp slanted takeoff gliding directly above the destination square
              const horizEase = 1 - Math.pow(1 - p, 1.80);
              const liftEase = 1 - Math.pow(1 - p, 2.35);
              x = THREE.MathUtils.lerp(entry.jumpStartX, entry.targetX, horizEase);
              z = THREE.MathUtils.lerp(entry.jumpStartZ, entry.targetZ, horizEase);
              y = BOARD_TOP_Y + peakY * liftEase;
              // Gentle forward lean (~8° max) that returns smoothly to 0° right over the target
              tiltAngle = Math.sin(p * Math.PI) * 0.14;
            } else if (t < 0.86) {
              const p = (t - 0.54) / 0.32;
              // Seamless vertical gravity drop straight down onto the square
              x = entry.targetX;
              z = entry.targetZ;
              y = BOARD_TOP_Y + (wantY - BOARD_TOP_Y) * p + peakY * (1 - Math.pow(p, 2.2));
              tiltAngle = 0;
            } else {
              const p = (t - 0.86) / 0.14;
              // Subtle weighted landing micro-tap settle
              x = entry.targetX;
              z = entry.targetZ;
              y = wantY + Math.sin(p * Math.PI) * 0.045 * (1 - p);
              tiltAngle = 0;
            }

            entry.group.position.set(x, y, z);
            syncFlatAoShadow(entry.aoDisc, entry.aoMat, entry.aoBaseScale, x, y, z, BOARD_TOP_Y);

            _qBase.setFromAxisAngle(_upAxis, entry.baseRotY);
            if (Math.abs(tiltAngle) > 0.001 && entry.jumpProgress < 1) {
              _jumpAxis.set(uz, 0, -ux).normalize();
              _qSlant.setFromAxisAngle(_jumpAxis, tiltAngle);
              entry.group.quaternion.copy(_qSlant).multiply(_qBase);
            } else {
              entry.group.quaternion.copy(_qBase);
            }

            animating = true;
            return;
          }

          const dx = entry.targetX - entry.group.position.x;
          const dy = entry.targetY - entry.group.position.y;
          const dz = entry.targetZ - entry.group.position.z;
          if (Math.abs(dx) > 0.004 || Math.abs(dy) > 0.004 || Math.abs(dz) > 0.004) {
            entry.group.position.x = THREE.MathUtils.damp(entry.group.position.x, entry.targetX, 14, dt);
            entry.group.position.y = THREE.MathUtils.damp(entry.group.position.y, entry.targetY, 14, dt);
            entry.group.position.z = THREE.MathUtils.damp(entry.group.position.z, entry.targetZ, 14, dt);
            animating = true;
          } else {
            entry.group.position.set(entry.targetX, entry.targetY, entry.targetZ);
          }
          syncFlatAoShadow(
            entry.aoDisc,
            entry.aoMat,
            entry.aoBaseScale,
            entry.group.position.x,
            entry.group.position.y,
            entry.group.position.z,
            BOARD_TOP_Y
          );
        });

        // Smooth parabolic arc animation when a captured piece flies off the board onto the table
        capturedEntries.forEach((entry) => {
          if (entry.arcDelay > 0) {
            entry.arcDelay = Math.max(0, entry.arcDelay - dt);
            entry.group.position.set(entry.startX, BOARD_TOP_Y, entry.startZ);
            syncFlatAoShadow(entry.aoDisc, entry.aoMat, entry.aoBaseScale, entry.startX, BOARD_TOP_Y, entry.startZ, BOARD_TOP_Y);
            animating = true;
            return;
          }
          if (entry.arcProgress < 1) {
            entry.arcProgress = Math.min(1, entry.arcProgress + dt * 2.15);
            const t = entry.arcProgress;
            const ease = 1 - Math.pow(1 - t, 3);
            const x = THREE.MathUtils.lerp(entry.startX, entry.targetX, ease);
            const z = THREE.MathUtils.lerp(entry.startZ, entry.targetZ, ease);
            const baseLinY = THREE.MathUtils.lerp(BOARD_TOP_Y, entry.targetY, ease);
            const hopY = Math.sin(t * Math.PI) * 1.65;
            const y = baseLinY + hopY;
            entry.group.position.set(x, y, z);
            const overBoard = Math.abs(x) < 4.5 && Math.abs(z) < 4.5;
            syncFlatAoShadow(
              entry.aoDisc,
              entry.aoMat,
              entry.aoBaseScale,
              x,
              y,
              z,
              overBoard ? BOARD_TOP_Y : TABLE_TOP_Y
            );
            animating = true;
          } else {
            entry.group.position.set(entry.targetX, entry.targetY, entry.targetZ);
            syncFlatAoShadow(
              entry.aoDisc,
              entry.aoMat,
              entry.aoBaseScale,
              entry.targetX,
              entry.targetY,
              entry.targetZ,
              TABLE_TOP_Y
            );
          }
        });

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || animating) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (st === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(done, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          done();
        }
      });
    }

    function syncBoard() {
      const board = stateRef.current.board;
      const seenKeys = new Set<string>();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const piece = board[r][c];
          if (!piece) continue;
          const key = `${r}-${c}-${piece.color}-${piece.type}`;
          seenKeys.add(key);
          const [x, z] = sqToWorld(r, c);
          const existing = pieceEntries.get(key);
          if (existing) {
            existing.r = r;
            existing.c = c;
            existing.targetX = x;
            existing.targetZ = z;
            existing.group.traverse((obj) => {
              obj.userData.sq = [r, c];
            });
          } else {
            // Detect standard/live castling from King 2-square horizontal move so BOTH King and Rook animate cleanly
            let startX = x;
            let startZ = z;
            let castleKind: 'none' | 'king' | 'rook' = 'none';
            let castleDelay = 0;
            const lm = lastMoveRef.current;
            const isCastlingMove = Boolean(
              lm &&
                lm.from &&
                lm.from[0] === lm.to[0] &&
                Math.abs(lm.to[1] - lm.from[1]) === 2 &&
                board[lm.to[0]][lm.to[1]]?.type === 'k'
            );

            if (isCastlingMove && lm && lm.from) {
              if (piece.type === 'k' && lm.to[0] === r && lm.to[1] === c) {
                const [fx, fz] = sqToWorld(lm.from[0], lm.from[1]);
                startX = fx;
                startZ = fz;
                castleKind = 'king';
              } else if (
                piece.type === 'r' &&
                r === lm.to[0] &&
                ((lm.to[1] === 6 && c === 5) || (lm.to[1] === 2 && c === 3))
              ) {
                const rookFromCol = lm.to[1] === 6 ? 7 : 0;
                const [fx, fz] = sqToWorld(r, rookFromCol);
                startX = fx;
                startZ = fz;
                castleKind = 'rook';
                castleDelay = 0.28;
              }
            } else if (lm && lm.from && lm.to[0] === r && lm.to[1] === c) {
              const [fx, fz] = sqToWorld(lm.from[0], lm.from[1]);
              startX = fx;
              startZ = fz;
            }
            const g = buildPieceGroup(
              piece.type,
              piece.color,
              pieceGeos,
              piece.color === 'w' ? whitePieceMat : blackPieceMat,
              piece.color === 'w' ? whiteAccentMat : blackAccentMat,
              cutDarkMat
            );
            g.position.set(startX, BOARD_TOP_Y, startZ);
            g.traverse((obj) => {
              obj.userData.sq = [r, c];
            });
            piecesGroup.add(g);
            const aoBaseScale = (g.userData.aoBaseScale as number) || 1.0;
            const { aoDisc, aoMat } = createPieceAo(aoBaseScale);
            syncFlatAoShadow(aoDisc, aoMat, aoBaseScale, startX, BOARD_TOP_Y, startZ, BOARD_TOP_Y);
            const isKnightJump =
              castleKind === 'none' && piece.type === 'n' && (startX !== x || startZ !== z);
            pieceEntries.set(key, {
              group: g,
              key,
              r,
              c,
              targetX: x,
              targetY: BOARD_TOP_Y,
              targetZ: z,
              jumpProgress: isKnightJump ? 0 : 1,
              jumpStartX: startX,
              jumpStartZ: startZ,
              castleKind,
              castleProgress: castleKind === 'none' ? 1 : 0,
              castleDelay,
              castleStartX: startX,
              castleStartZ: startZ,
              baseRotY: piece.type === 'n' && piece.color === 'b' ? Math.PI : 0,
              aoDisc,
              aoMat,
              aoBaseScale,
            });
          }
        }
      }
      // Remove captured/moved-away pieces from board
      for (const [key, entry] of pieceEntries.entries()) {
        if (!seenKeys.has(key)) {
          piecesGroup.remove(entry.group);
          aoShadowGroup.remove(entry.aoDisc);
          entry.aoMat.dispose();
          pieceEntries.delete(key);
        }
      }

      // Sync captured pieces onto the mahogany table beside the board
      const moveList = movesRef.current || [];
      const seenCapKeys = new Set<string>();
      const counters = {
        w: { pawn: 0, piece: 0 },
        b: { pawn: 0, piece: 0 },
      };

      for (let i = 0; i < moveList.length; i++) {
        const mv = moveList[i];
        if (!mv.captured) continue;
        const capColor: PieceColor = mv.color === 'w' ? 'b' : 'w';
        const capType: PieceType = mv.captured;
        const key = `cap-${i}-${capColor}-${capType}`;
        seenCapKeys.add(key);
        const pawnIdx = counters[capColor].pawn;
        const pieceIdx = counters[capColor].piece;
        if (capType === 'p') counters[capColor].pawn += 1;
        else counters[capColor].piece += 1;

        const [tx, tz] = getCapturedSlotWorld(capColor, capType, pawnIdx, pieceIdx);
        const existing = capturedEntries.get(key);
        if (existing) {
          existing.targetX = tx;
          existing.targetY = TABLE_TOP_Y;
          existing.targetZ = tz;
        } else {
          const g = buildPieceGroup(
            capType,
            capColor,
            pieceGeos,
            capColor === 'w' ? whitePieceMat : blackPieceMat,
            capColor === 'w' ? whiteAccentMat : blackAccentMat,
            cutDarkMat
          );
          const animateNew = hasInitialCapturedSync && i === moveList.length - 1;
          const [sx, sz] = animateNew ? sqToWorld(mv.to[0], mv.to[1]) : [tx, tz];
          const sy = animateNew ? BOARD_TOP_Y : TABLE_TOP_Y;
          g.position.set(sx, sy, sz);
          capturedGroup.add(g);
          const aoBaseScale = (g.userData.aoBaseScale as number) || 1.0;
          const { aoDisc, aoMat } = createPieceAo(aoBaseScale);
          syncFlatAoShadow(aoDisc, aoMat, aoBaseScale, sx, sy, sz, animateNew ? BOARD_TOP_Y : TABLE_TOP_Y);
          capturedEntries.set(key, {
            group: g,
            key,
            targetX: tx,
            targetY: TABLE_TOP_Y,
            targetZ: tz,
            arcProgress: animateNew ? 0 : 1,
            arcDelay: animateNew && mv.piece === 'n' ? 0.48 : 0,
            startX: sx,
            startZ: sz,
            aoDisc,
            aoMat,
            aoBaseScale,
          });
        }
      }
      hasInitialCapturedSync = true;

      for (const [key, entry] of capturedEntries.entries()) {
        if (!seenCapKeys.has(key)) {
          capturedGroup.remove(entry.group);
          aoShadowGroup.remove(entry.aoDisc);
          entry.aoMat.dispose();
          capturedEntries.delete(key);
        }
      }

      requestRender();
    }

    function syncHighlights() {
      while (highlightGroup.children.length > 0) {
        highlightGroup.remove(highlightGroup.children[0]);
      }
      const addPlane = (geo: THREE.BufferGeometry, mat: THREE.Material, r: number, c: number, y: number) => {
        const m = new THREE.Mesh(geo, mat);
        const [x, z] = sqToWorld(r, c);
        m.position.set(x, y, z);
        highlightGroup.add(m);
      };

      const lm = lastMoveRef.current;
      if (lm) {
        if (lm.from) addPlane(lastMoveGeo, lastMoveMat, lm.from[0], lm.from[1], 0.008);
        addPlane(lastMoveGeo, lastMoveMat, lm.to[0], lm.to[1], 0.008);
      }
      const ck = checkedKingRef.current;
      if (ck) {
        addPlane(checkRingGeo, checkMat, ck[0], ck[1], 0.015);
      }
      const sel = selectedSqRef.current;
      if (sel) {
        addPlane(lastMoveGeo, selMat, sel[0], sel[1], 0.012);
        const moves = legalMovesRef.current.filter(
          (mv) => mv.from && mv.from[0] === sel[0] && mv.from[1] === sel[1]
        );
        const board = stateRef.current.board;
        const drawn = new Set<string>();
        for (const mv of moves) {
          const k = `${mv.to[0]}-${mv.to[1]}`;
          if (drawn.has(k)) continue;
          drawn.add(k);
          const isCap = Boolean(board[mv.to[0]][mv.to[1]] || mv.isEnPassant);
          addPlane(isCap ? capRingGeo : dotGeo, isCap ? capMat : dotMat, mv.to[0], mv.to[1], 0.018);
        }
      }
      requestRender();
    }

    function flyToPreset(preset: CameraPreset3D, isFlipped: boolean) {
      _targetCamPos.copy(getCameraCoords(preset, isFlipped));
      _targetLookAt.set(0, 0.2, 0);
      flyingCam = true;
      requestRender();
    }

    sceneSyncRef.current = { syncBoard, syncHighlights, flyToPreset };

    // Cancel scripted camera fly when user drags manually
    controls.addEventListener('start', () => {
      flyingCam = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycast click picking (distinguish clean taps from camera orbit drags!)
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // orbit drag, not a square click

      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouse, camera);

      const hits = raycaster.intersectObjects([...piecesGroup.children, ...squareMeshes], true);
      if (hits.length === 0) {
        setSelectedSq(null);
        return;
      }
      const sq = hits[0].object.userData?.sq as [number, number] | undefined;
      if (!sq) return;

      const [r, c] = sq;
      const board = stateRef.current.board;
      const clickedPiece = board[r][c];
      const curSel = selectedSqRef.current;

      if (curSel) {
        if (curSel[0] === r && curSel[1] === c) {
          setSelectedSq(null);
          return;
        }
        const candidates = legalMovesRef.current.filter(
          (mv) =>
            mv.from &&
            mv.from[0] === curSel[0] &&
            mv.from[1] === curSel[1] &&
            mv.to[0] === r &&
            mv.to[1] === c
        );
        if (candidates.length > 0) {
          if (candidates.length > 1 && candidates[0].promotion) {
            if (autoQueenRef.current) {
              const qMove = candidates.find((m) => m.promotion === 'q') || candidates[0];
              setSelectedSq(null);
              onMoveRef.current?.(qMove);
            } else {
              setPendingPromo(candidates);
            }
          } else {
            setSelectedSq(null);
            onMoveRef.current?.(candidates[0]);
          }
          return;
        }
      }

      const allow = allowedColorRef.current;
      if (
        clickedPiece &&
        clickedPiece.color === stateRef.current.turn &&
        (allow === 'both' || clickedPiece.color === allow)
      ) {
        setSelectedSq([r, c]);
      } else {
        setSelectedSq(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Initial sync & warm up shaders on GPU
    syncBoard();
    syncHighlights();
    renderer.shadowMap.needsUpdate = true;
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      // Dispose geometries, materials, and textures
      pieceEntries.forEach((e) => e.aoMat.dispose());
      capturedEntries.forEach((e) => e.aoMat.dispose());
      Object.values(pieceGeos).forEach((g) => g.dispose());
      tableGeo.dispose();
      cabinetAoGeo.dispose();
      cabinetUnderGeo.dispose();
      plankGeo.dispose();
      railHGeo.dispose();
      railVGeo.dispose();
      cornerGeo.dispose();
      trimHGeo.dispose();
      trimVGeo.dispose();
      outerGrooveHGeo.dispose();
      outerGrooveVGeo.dispose();
      boardTopGeo.dispose();
      sqHitGeo.dispose();
      lastMoveGeo.dispose();
      checkRingGeo.dispose();
      dotGeo.dispose();
      capRingGeo.dispose();

      [
        boardTopMat,
        frameMat,
        grooveMat,
        tableMat,
        coordFilesMat,
        coordFilesTopMat,
        coordRanksMat,
        coordRanksRightMat,
        cornerMat,
        sqHitMat,
        cabinetAoMat,
        boardInnerAoMat,
        whitePieceMat,
        whiteAccentMat,
        blackPieceMat,
        blackAccentMat,
        cutDarkMat,
        lastMoveMat,
        selMat,
        checkMat,
        dotMat,
        capMat,
      ].forEach((m) => m.dispose());

      [
        boardTex,
        frameTex,
        tableTex,
        brushedBumpTex,
        aoShadowTex,
        cabinetAoTex,
        boardInnerAoTex,
        filesTexBottom,
        filesTexTop,
        ranksTexLeft,
        ranksTexRight,
        envTex,
      ].forEach((t) => t.dispose());

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneSyncRef.current = null;
    };
  }, []);

  // Re-sync 3D pieces when board state or captured moves change
  useEffect(() => {
    sceneSyncRef.current?.syncBoard();
    sceneSyncRef.current?.syncHighlights();
  }, [state, lastMove, moves, checkedKingSq, selectedSq, selectedLegalMoves]);

  // Smooth camera transition when preset or flipped changes
  useEffect(() => {
    sceneSyncRef.current?.flyToPreset(cameraPreset, flipped);
  }, [cameraPreset, flipped, cameraResetNonce]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#231d17] text-zinc-200 text-sm p-6 text-center">
        3D WebGL is unavailable in this browser. Switch to the 2D board using the dock below.
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none overflow-hidden bg-[#231d17]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Promotion Picker (solid opaque surface — no backdrop-filter over WebGL) */}
      {pendingPromo && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55">
          <div className="bg-[#26211c] border border-[#5a4a36] rounded-xl p-4 space-y-3 shadow-2xl">
            <div className="text-xs font-bold text-amber-200 text-center">
              Promote Pawn
            </div>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((pt) => {
                const mv = pendingPromo.find((m) => m.promotion === pt);
                if (!mv) return null;
                const labels: Record<string, string> = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };
                return (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => {
                      setPendingPromo(null);
                      setSelectedSq(null);
                      onMove?.(mv);
                    }}
                    className="px-4 py-2.5 rounded-lg bg-[#3b3126] hover:bg-[#524333] border border-[#7c6648] text-amber-100 text-xs font-semibold cursor-pointer"
                  >
                    {labels[pt]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
