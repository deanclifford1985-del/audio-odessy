import { useEffect, useState } from 'react';
import { ART } from '../art';
import { useSettings } from '../settings';

/** Closed hardcover → cover swings open → camera pushes into the blank pages. Skippable. */
export function BookOpening({ title, subtitle, onDone }: { title: string; subtitle: string; onDone: () => void }) {
  const { settings } = useSettings();
  const [phase, setPhase] = useState<'closed' | 'opening' | 'zoom'>('closed');

  useEffect(() => {
    if (settings.reducedMotion) {
      onDone();
      return;
    }
    const t1 = setTimeout(() => setPhase('opening'), 900);
    const t2 = setTimeout(() => setPhase('zoom'), 2500);
    const t3 = setTimeout(onDone, 3300);
    const key = (e: KeyboardEvent) => (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') && onDone();
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('keydown', key);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`opening is-${phase}`} role="dialog" aria-label={`Opening ${title}`}>
      <div className="opening__stage">
        <div className="opening__book">
          <div className="opening__pages" aria-hidden>
            <div className="opening__page opening__page--l" />
            <div className="opening__page opening__page--r" />
          </div>
          <div className="opening__cover">
            <div className="opening__front" style={{ backgroundImage: `url(${ART.cover})` }}>
              <span className="opening__title">{title}</span>
              <span className="opening__subtitle">{subtitle}</span>
            </div>
            <div className="opening__inside" />
          </div>
        </div>
      </div>
      <button type="button" className="opening__skip" onClick={onDone} autoFocus>
        Skip
      </button>
    </div>
  );
}
