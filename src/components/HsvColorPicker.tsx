import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';

type ColorFormat = 'hex' | 'rgb' | 'hsl';

interface HsvColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

interface HsvColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  ariaLabelPrefix?: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const expanded = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  return null;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHex(hex) || '#000000';
  const num = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6;
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const c = vn * sn;
  const hh = ((h % 360) + 360) % 360;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vn - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hh < 60) {
    r1 = c;
    g1 = x;
  } else if (hh < 120) {
    r1 = x;
    g1 = c;
  } else if (hh < 180) {
    g1 = c;
    b1 = x;
  } else if (hh < 240) {
    g1 = x;
    b1 = c;
  } else if (hh < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const val = Math.round(ln * 255);
    return { r: val, g: val, b: val };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

function formatColorText(hex: string, format: ColorFormat): string {
  const normalized = normalizeHex(hex) || '#000000';
  if (format === 'hex') return normalized.slice(1);
  const { r, g, b } = hexToRgb(normalized);
  if (format === 'rgb') return `${r}, ${g}, ${b}`;
  const hsl = rgbToHsl(r, g, b);
  return `${hsl.h}°, ${hsl.s}%, ${hsl.l}%`;
}

export const HsvColorPicker: React.FC<HsvColorPickerProps> = ({
  value,
  onChange,
  ariaLabelPrefix = 'Board square',
}) => {
  const safeHex = normalizeHex(value) || '#769656';

  const [hsv, setHsv] = useState<HsvColor>(() => {
    const rgb = hexToRgb(safeHex);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [format, setFormat] = useState<ColorFormat>('hex');
  const [textDraft, setTextDraft] = useState<string>(() => formatColorText(safeHex, 'hex'));
  const [copied, setCopied] = useState(false);

  const svCanvasRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);

  // Sync external color changes while preserving hue when achromatic (#000000 / #ffffff)
  useEffect(() => {
    const rgb = hexToRgb(safeHex);
    const next = rgbToHsv(rgb.r, rgb.g, rgb.b);
    setHsv((prev) => ({
      h: next.s === 0 || next.v === 0 ? prev.h : next.h,
      s: next.s,
      v: next.v,
    }));
    setTextDraft(formatColorText(safeHex, format));
  }, [safeHex, format]);

  const commitHsv = useCallback(
    (next: HsvColor) => {
      setHsv(next);
      const { r, g, b } = hsvToRgb(next.h, next.s, next.v);
      const nextHex = rgbToHex(r, g, b);
      onChange(nextHex);
    },
    [onChange]
  );

  const updateSvFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = svCanvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
      const v = clamp((1 - (clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100);
      commitHsv({ h: hsv.h, s, v });
    },
    [commitHsv, hsv.h]
  );

  const updateHueFromPointer = useCallback(
    (clientX: number) => {
      const el = hueBarRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const h = ratio * 360;
      commitHsv({ h, s: hsv.s, v: hsv.v });
    },
    [commitHsv, hsv.s, hsv.v]
  );

  const handleSvPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    updateSvFromPointer(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => updateSvFromPointer(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    updateHueFromPointer(e.clientX);
    const onMove = (ev: PointerEvent) => updateHueFromPointer(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTextChange = (raw: string) => {
    setTextDraft(raw);
    if (format === 'hex') {
      const parsed = normalizeHex(raw);
      if (parsed) onChange(parsed);
    } else if (format === 'rgb') {
      const parts = raw.match(/\d+/g);
      if (parts && parts.length === 3) {
        const [r, g, b] = parts.map((p) => clamp(Number(p), 0, 255));
        onChange(rgbToHex(r, g, b));
      }
    } else {
      const parts = raw.match(/\d+/g);
      if (parts && parts.length === 3) {
        const [h, s, l] = parts.map(Number);
        const { r, g, b } = hslToRgb(h, s, l);
        onChange(rgbToHex(r, g, b));
      }
    }
  };

  const handleCopy = () => {
    const out = format === 'hex' ? safeHex : format === 'rgb' ? `rgb(${textDraft})` : `hsl(${textDraft})`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(out).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const pureHueCss = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;

  return (
    <div className="space-y-3.5 select-none">
      {/* 2D Saturation / Brightness Gradient Spectrum Box */}
      <div
        ref={svCanvasRef}
        onPointerDown={handleSvPointerDown}
        role="slider"
        aria-label={`${ariaLabelPrefix} saturation and brightness`}
        aria-valuetext={safeHex}
        tabIndex={0}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 8 : 2;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            commitHsv({ ...hsv, s: clamp(hsv.s + step, 0, 100) });
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            commitHsv({ ...hsv, s: clamp(hsv.s - step, 0, 100) });
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            commitHsv({ ...hsv, v: clamp(hsv.v + step, 0, 100) });
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            commitHsv({ ...hsv, v: clamp(hsv.v - step, 0, 100) });
          }
        }}
        className="relative w-full h-48 sm:h-52 rounded-xl overflow-hidden cursor-crosshair border border-stone-200 dark:border-[#3d3a36] shadow-inner touch-none"
        style={{ backgroundColor: pureHueCss }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0), #000000)' }}
        />
        <div
          className="absolute w-5 h-5 rounded-full border-[2.5px] border-white shadow-[0_1px_4px_rgba(0,0,0,0.55)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`,
            backgroundColor: safeHex,
          }}
        />
      </div>

      {/* Rainbow Hue Bar */}
      <div className="py-1">
        <div
          ref={hueBarRef}
          onPointerDown={handleHuePointerDown}
          role="slider"
          aria-label={`${ariaLabelPrefix} hue`}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          tabIndex={0}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 15 : 4;
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              commitHsv({ ...hsv, h: (hsv.h + step) % 360 });
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              commitHsv({ ...hsv, h: (hsv.h - step + 360) % 360 });
            }
          }}
          className="relative w-full h-3 rounded-full cursor-pointer touch-none shadow-inner"
          style={{
            background:
              'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
          }}
        >
          <div
            className="absolute top-1/2 w-5 h-5 rounded-full border-[2.5px] border-white shadow-[0_1px_4px_rgba(0,0,0,0.5)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{
              left: `${(hsv.h / 360) * 100}%`,
              backgroundColor: pureHueCss,
            }}
          />
        </div>
      </div>

      {/* Color Swatch + Editable Value + Copy + Format Dropdown */}
      <div className="flex items-center gap-2.5 rounded-xl border border-stone-200 dark:border-[#3d3a36] bg-white dark:bg-[#1e1c1a] px-3 py-2 shadow-xs">
        <span
          className="w-7 h-7 rounded-full border border-stone-300 dark:border-zinc-600 shrink-0 shadow-xs"
          style={{ backgroundColor: safeHex }}
        />
        <div className="flex items-center flex-1 min-w-0 font-mono text-sm">
          {format === 'hex' && (
            <span className="text-stone-400 dark:text-zinc-500 mr-1 select-none">#</span>
          )}
          <input
            type="text"
            value={textDraft}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={() => setTextDraft(formatColorText(safeHex, format))}
            aria-label={`${ariaLabelPrefix} ${format.toUpperCase()} color value`}
            className="w-full min-w-0 bg-transparent text-stone-900 dark:text-zinc-100 focus:outline-none text-sm font-mono tracking-wide"
          />
        </div>
        <button
          type="button"
          onClick={handleCopy}
          title={copied ? 'Copied!' : 'Copy color code'}
          aria-label="Copy color code"
          className="p-1.5 rounded-lg text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-[#302e2b] transition-colors cursor-pointer shrink-0"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-[#81b64c]" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </button>
        <div className="relative shrink-0">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ColorFormat)}
            aria-label="Color value format"
            className="appearance-none pl-2.5 pr-7 py-1 rounded-lg bg-stone-100 dark:bg-[#302e2b] text-stone-800 dark:text-zinc-200 text-xs font-semibold cursor-pointer focus:outline-none border border-stone-200 dark:border-[#3d3a36]"
          >
            <option value="hex">Hex</option>
            <option value="rgb">RGB</option>
            <option value="hsl">HSL</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
        </div>
      </div>
    </div>
  );
};
