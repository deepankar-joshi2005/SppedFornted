import { createContext, useContext } from 'react';
import { ImageStyle, StyleSheet, TextStyle, ViewStyle } from 'react-native';

/**
 * Light / dark theming for the student panel.
 *
 * Screens are written with their light colors. In dark mode each color is
 * translated according to the ROLE it plays — the same '#FFFFFF' is a card when
 * used as a background but must stay white when used as button text:
 *
 *   themedStyles({...})  drop-in for StyleSheet.create, handles every key
 *   bg(c) / fg(c) / bd(c)  same translation for inline colors in JSX
 *
 * The active mode is set by App.tsx, which re-renders the whole tree on toggle.
 * The admin panel and the login screens always stay light.
 */
export type ThemeMode = 'light' | 'dark';

export const DARK = {
  page: '#0B1220',
  card: '#151F32',
  raised: '#1F2B42',
  track: '#33425E',
  border: '#2A3850',
  text: '#E6ECF6',
  textMuted: '#A3B1C6',
  textFaint: '#8494AD',
  navyFill: '#2F5597',
} as const;

let activeMode: ThemeMode = 'light';
export const setActiveMode = (mode: ThemeMode) => {
  activeMode = mode;
};

type Rgba = { r: number; g: number; b: number; a: number };

function parse(color: string): Rgba | null {
  const c = color.trim();
  if (c === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (c === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  if (c[0] === '#') {
    let hex = c.slice(1);
    if (hex.length === 3) hex = hex.split('').map((x) => x + x).join('');
    if (hex.length !== 6 && hex.length !== 8) return null;
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: hex.length === 8 ? n(6) / 255 : 1 };
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(',').map(Number);
  return { r, g, b, a };
}

function toHsl({ r, g, b }: Rgba) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l, chroma: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l, chroma: d };
}

function fromHsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

// Colors whose job can't be inferred from lightness alone.
const BG_MAP: Record<string, string> = {
  '#16315C': DARK.navyFill,
  '#101F42': DARK.navyFill,
  '#142C66': DARK.navyFill,
  '#1E1E1E': DARK.navyFill, // primary buttons on the test / e-book screens
  '#F5F4EF': DARK.page,
  '#FAF6F0': DARK.page,
  '#F5F6FA': DARK.page,
  '#F8FAFC': DARK.page,
  '#F7F8FA': DARK.page,
  '#FDFBF6': DARK.page,
  '#FFFDF6': DARK.card,
  '#F1F5F9': DARK.raised,
  '#E2E8F0': DARK.track,
  '#E5E7EB': DARK.track,
  '#CBD5E1': DARK.track,
  '#D1D5DB': DARK.track,
  '#B0BEC5': '#4A5A78',
};

function mapBg(key: string, c: Rgba): string | null {
  if (BG_MAP[key]) return BG_MAP[key];
  const { h, s, l, chroma } = toHsl(c);
  if (c.a < 1) {
    // Faint dark tints would vanish on a dark surface; overlays stay as they are.
    return c.a <= 0.2 && l < 0.35 ? `rgba(255,255,255,${c.a})` : null;
  }
  if (l < 0.8) return null; // solid buttons, badges and hero cards
  if (key === '#FFFFFF') return DARK.card;
  if (chroma <= 0.042) return l >= 0.965 ? DARK.page : l >= 0.9 ? DARK.raised : DARK.track;
  return fromHsl(h, Math.min(s * 0.5, 0.42), 0.19); // pastel → deep tint, same hue
}

function mapFg(_key: string, c: Rgba): string | null {
  const { h, s, l, chroma } = toHsl(c);
  if (c.a < 1 || l >= 0.66) return null;
  if (chroma <= 0.13 || (l < 0.3 && h > 205 && h < 240)) {
    if (l < 0.3) return DARK.text;
    return l < 0.5 ? DARK.textMuted : DARK.textFaint;
  }
  return fromHsl(h, Math.min(Math.max(s, 0.5), 0.85), 0.68);
}

function mapBorder(_key: string, c: Rgba): string | null {
  if (c.a < 1) return null;
  const { h, s, l, chroma } = toHsl(c);
  if (l >= 0.7) return chroma <= 0.13 ? DARK.border : fromHsl(h, Math.min(s * 0.5, 0.45), 0.32);
  return l < 0.3 ? '#5F83BF' : null;
}

function makeRole(map: (key: string, c: Rgba) => string | null) {
  const cache = new Map<string, string>();
  return (color: string): string => {
    const hit = cache.get(color);
    if (hit) return hit;
    const parsed = parse(color);
    let out = color;
    if (parsed) {
      let key = color.trim().toUpperCase();
      if (key === 'WHITE') key = '#FFFFFF';
      if (/^#[0-9A-F]{3}$/.test(key)) key = '#' + key.slice(1).split('').map((x) => x + x).join('');
      out = map(key, parsed) ?? color;
    }
    cache.set(color, out);
    return out;
  };
}

const darkBg = makeRole(mapBg);
const darkFg = makeRole(mapFg);
const darkBorder = makeRole(mapBorder);

const inline =
  (role: (c: string) => string) =>
  <T,>(color: T): T => {
    if (activeMode === 'light') return color;
    if (typeof color === 'string') return role(color) as T;
    if (Array.isArray(color)) return color.map((c) => (typeof c === 'string' ? role(c) : c)) as T;
    return color;
  };

/** Background / fill. Also accepts a gradient's color array. */
export const bg = inline(darkBg);
/** Text, icons and chart strokes. */
export const fg = inline(darkFg);
/** Borders, dividers and ring tracks. */
export const bd = inline(darkBorder);

export const isDark = () => activeMode === 'dark';

type AnyStyle = ViewStyle | TextStyle | ImageStyle;
type Styles<T> = { [P in keyof T]: AnyStyle };

function toDark(style: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [prop, value] of Object.entries(style)) {
    if (typeof value !== 'string') out[prop] = value;
    else if (prop === 'backgroundColor') out[prop] = darkBg(value);
    else if (prop === 'color' || prop === 'tintColor') out[prop] = darkFg(value);
    else if (/^border.*Color$/.test(prop)) out[prop] = darkBorder(value);
    else if (prop === 'shadowColor') out[prop] = '#000000';
    else out[prop] = value;
  }
  return out;
}

/**
 * Drop-in replacement for StyleSheet.create. `darkOverrides` wins over the
 * automatic translation, for the few spots that need a hand-picked dark color.
 */
export function themedStyles<T extends Styles<T>>(
  light: T & Styles<any>,
  darkOverrides: { [P in keyof T]?: AnyStyle } = {}
): T {
  const lightSheet = StyleSheet.create(light as any) as Record<string, unknown>;
  let darkSheet: Record<string, unknown> | null = null;
  const result = {};
  for (const name of Object.keys(light)) {
    Object.defineProperty(result, name, {
      enumerable: true,
      get: () => {
        if (activeMode === 'light') return lightSheet[name];
        if (!darkSheet) {
          const built: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(light)) {
            const dark = toDark(v as any);
            // A screen's own backdrop is always the page color, even if it was white.
            if (k === 'root' && 'backgroundColor' in dark) dark.backgroundColor = DARK.page;
            built[k] = { ...dark, ...(darkOverrides as any)[k] };
          }
          darkSheet = StyleSheet.create(built as any) as Record<string, unknown>;
        }
        return darkSheet[name];
      },
    });
  }
  return result as T;
}

export const ThemeContext = createContext<{ mode: ThemeMode; toggleTheme: () => void }>({
  mode: 'light',
  toggleTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);
