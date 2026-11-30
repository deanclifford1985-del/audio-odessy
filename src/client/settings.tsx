import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type WritingSpeed = 'gentle' | 'steady' | 'swift' | 'instant';
export interface Settings {
  fontScale: number; // 0.85 – 1.4
  writingSpeed: WritingSpeed;
  reducedMotion: boolean;
  displayName: string;
  layout: 'auto' | 'single';
}

export const SPEED_CPS: Record<WritingSpeed, number> = { gentle: 38, steady: 75, swift: 160, instant: Infinity };

const KEY = 'ao.settings.v1';
const prefersReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function load(): Settings {
  const d: Settings = { fontScale: 1, writingSpeed: 'steady', reducedMotion: prefersReduced(), displayName: '', layout: 'auto' };
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return d;
  }
}

const Ctx = createContext<{ settings: Settings; update: (p: Partial<Settings>) => void } | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale));
    document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  }, [settings]);
  const value = useMemo(() => ({ settings, update: (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })) }), [settings]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings() {
  const c = useContext(Ctx);
  if (!c) throw new Error('SettingsProvider missing');
  return c;
}
