export interface IntroRibbonBar {
  id: string;
  offsetPercent: number;
  widthPx: number;
  color: string;
  delaySec: number;
}

export const INTRO_TOTAL_DURATION_MS = 2900;

export const INTRO_RIBBON_BARS: IntroRibbonBar[] = [
  { id: 'bar-1', offsetPercent: -44, widthPx: 4, color: '#7C2D12', delaySec: 0.30 },
  { id: 'bar-2', offsetPercent: -35, widthPx: 7, color: '#9A3412', delaySec: 0.34 },
  { id: 'bar-3', offsetPercent: -26, widthPx: 6, color: '#C2410C', delaySec: 0.28 },
  { id: 'bar-4', offsetPercent: -17, widthPx: 10, color: '#EA580C', delaySec: 0.32 },
  { id: 'bar-5', offsetPercent: -9, widthPx: 7, color: '#FB923C', delaySec: 0.36 },
  { id: 'bar-6', offsetPercent: -1, widthPx: 11, color: '#FDBA74', delaySec: 0.33 },
  { id: 'bar-7', offsetPercent: 7, widthPx: 9, color: '#EA580C', delaySec: 0.31 },
  { id: 'bar-8', offsetPercent: 15, widthPx: 6, color: '#DC2626', delaySec: 0.29 },
  { id: 'bar-9', offsetPercent: 23, widthPx: 10, color: '#F97316', delaySec: 0.35 },
  { id: 'bar-10', offsetPercent: 32, widthPx: 6, color: '#9A3412', delaySec: 0.37 },
  { id: 'bar-11', offsetPercent: 41, widthPx: 5, color: '#FB923C', delaySec: 0.32 },
];

export function shouldSkipIntroOnLoad(search: string, prefersReducedMotion: boolean): boolean {
  if (prefersReducedMotion) return true;
  if (!search) return false;
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1';
}

export function resolveIntroTiming(prefersReducedMotion: boolean): {
  totalMs: number;
  fadeOutMs: number;
} {
  if (prefersReducedMotion) {
    return { totalMs: 650, fadeOutMs: 220 };
  }
  return { totalMs: INTRO_TOTAL_DURATION_MS, fadeOutMs: 380 };
}
