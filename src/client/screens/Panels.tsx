import { useEffect, useRef, useState } from 'react';
import type { ClientStoryView, ItemCategory } from '../../shared/types';
import { Flourish, IconClose } from '../icons';

export type PanelKind = 'inventory' | 'map' | 'journal' | 'people';

const CATEGORY_LABEL: Record<ItemCategory, string> = {
  food: 'Food',
  water: 'Water',
  currency: 'Currency',
  key: 'Keys',
  equipment: 'Equipment',
  weapon: 'Weapons',
  ammunition: 'Ammunition',
  medical: 'Medical',
  misc: 'Other',
};

export function Panel({ kind, view, onClose, onSaveHeading }: { kind: PanelKind; view: ClientStoryView; onClose: () => void; onSaveHeading?: (h: string) => Promise<void> }) {
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const title = { inventory: 'Inventory', map: 'Map', journal: 'Journal', people: 'People' }[kind];
  return (
    <div className="panel" role="dialog" aria-modal="false" aria-labelledby="panel-title">
      <div className="panel__head">
        <h2 id="panel-title" ref={headRef} tabIndex={-1}>
          {title}
        </h2>
        <button type="button" className="panel__close" onClick={onClose} aria-label={`Close ${title}`}>
          <IconClose />
        </button>
      </div>
      <Flourish className="panel__flourish" />
      <div className="panel__body">
        {kind === 'inventory' && <Inventory view={view} />}
        {kind === 'map' && <MapPanel view={view} />}
        {kind === 'journal' && <Journal view={view} onSaveHeading={onSaveHeading} />}
        {kind === 'people' && <People view={view} />}
      </div>
    </div>
  );
}

function Inventory({ view }: { view: ClientStoryView }) {
  if (!view.inventory.length) return <p className="muted">Your pack is empty.</p>;
  const groups = new Map<ItemCategory, typeof view.inventory>();
  for (const i of view.inventory) groups.set(i.category, [...(groups.get(i.category) ?? []), i]);
  return (
    <div className="inv">
      {[...groups.entries()].map(([cat, items]) => (
        <section key={cat}>
          <h3 className="inv__cat">{CATEGORY_LABEL[cat]}</h3>
          <ul>
            {items.map((i) => (
              <li key={i.id} className="inv__item">
                <span className="inv__name">
                  {i.name}
                  {i.condition && <em className="inv__cond"> &middot; {i.condition}</em>}
                </span>
                <span className="inv__qty">
                  {i.quantity}
                  {i.unit ? ` ${i.unit}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Heading({ view, onSave }: { view: ClientStoryView; onSave?: (h: string) => Promise<void> }) {
  const [text, setText] = useState(view.heading);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  useEffect(() => setText(view.heading), [view.heading]);
  if (!onSave) return view.heading ? <p className="heading__text">{view.heading}</p> : null;
  return (
    <form
      className="heading"
      onSubmit={async (e) => {
        e.preventDefault();
        setState('saving');
        try {
          await onSave(text);
          setState('saved');
        } catch {
          setState('error');
        }
      }}
    >
      <label htmlFor="heading-text" className="field__hint">
        Where is {view.novel?.name ?? 'your character'} heading? Between your decisions, the Story Master carries the story forward in this direction.
      </label>
      <textarea id="heading-text" className="heading__input" rows={2} maxLength={300} value={text} onChange={(e) => (setText(e.target.value), setState('idle'))} />
      <div className="heading__row">
        <button type="submit" className="linkbtn" disabled={state === 'saving' || !text.trim() || text === view.heading}>
          {state === 'saving' ? 'Saving\u2026' : 'Set heading'}
        </button>
        <span className="field__hint" role="status">
          {state === 'saved' ? 'Heading set.' : state === 'error' ? 'Couldn\u2019t save. Try again.' : ''}
        </span>
      </div>
    </form>
  );
}

function Balance({ view }: { view: ClientStoryView }) {
  const { storyMasterWords: sm, readerWords: rd, storyMasterPassages: sp, readerPassages: rp } = view.balance;
  if (!(sp + rp)) return null;
  const pct = Math.round((sp / (sp + rp)) * 100);
  const wpct = sm + rd ? Math.round((sm / (sm + rd)) * 100) : 100;
  const who = view.novel?.name ?? 'You';
  return (
    <div className="balance" aria-label={`Story Master wrote ${pct} percent of the passages in this novel and ${wpct} percent of the words; ${who} wrote the rest.`}>
      <div className="balance__bar" aria-hidden>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="balance__legend" aria-hidden>
        <span>Story Master {pct}%</span>
        <span>
          {who} {100 - pct}%
        </span>
      </div>
      <p className="field__hint balance__words">
        By passages. By words: Story Master {wpct}%, {who} {100 - wpct}%.
      </p>
    </div>
  );
}

function Journal({ view, onSaveHeading }: { view: ClientStoryView; onSaveHeading?: (h: string) => Promise<void> }) {
  const objectives = view.knowledge.filter((k) => k.kind === 'objective');
  const rest = view.knowledge.filter((k) => k.kind !== 'objective').slice().reverse();
  const label: Record<string, string> = { clue: 'Clue', discovery: 'Discovery', event: 'Event', fact: 'Known' };
  return (
    <div className="journal">
      <p className="journal__act">
        Act {['I', 'II', 'III', 'IV', 'V'].at(view.act.number - 1)} · {view.act.title}
      </p>
      <h3 className="inv__cat">Heading</h3>
      <Heading view={view} onSave={onSaveHeading} />
      <h3 className="inv__cat">Who wrote this novel</h3>
      <Balance view={view} />
      <h3 className="inv__cat">Objectives</h3>
      <ul className="journal__objectives">
        {objectives.map((o) => (
          <li key={o.id} className={o.done ? 'is-done' : ''}>
            <span aria-hidden>{o.done ? '✓' : '◇'}</span> {o.text}
            {o.done && <span className="sr-only"> (complete)</span>}
          </li>
        ))}
      </ul>
      <h3 className="inv__cat">Entries</h3>
      {rest.length === 0 && <p className="muted">Nothing recorded yet.</p>}
      <ol className="journal__entries">
        {rest.map((k) => (
          <li key={k.id}>
            <span className={`tag tag--${k.kind}`}>{label[k.kind] ?? k.kind}</span> {k.text}
          </li>
        ))}
      </ol>
    </div>
  );
}

function People({ view }: { view: ClientStoryView }) {
  if (!view.people.length) return <p className="muted">You haven&rsquo;t met anyone yet. The road is long.</p>;
  const group = view.people.filter((p) => p.inGroup);
  const others = view.people.filter((p) => !p.inGroup);
  const list = (ps: typeof view.people) => (
    <ul className="people">
      {ps.map((p) => (
        <li key={p.id}>
          <span className="people__initial" aria-hidden>
            {p.name.charAt(0)}
          </span>
          <div>
            <strong>{p.name}</strong>
            {p.relationship && <span className="people__rel"> &middot; {p.relationship}</span>}
            <p>{p.description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <div>
      {group.length > 0 && (
        <>
          <h3 className="inv__cat">With you</h3>
          {list(group)}
        </>
      )}
      {others.length > 0 && (
        <>
          <h3 className="inv__cat">Met along the way</h3>
          {list(others)}
        </>
      )}
    </div>
  );
}

const KIND_GLYPH: Record<string, string> = { bunker: '▣', ruin: '⌂', settlement: '❖', landmark: '▲', road: '═', wild: '♣' };

function MapPanel({ view }: { view: ClientStoryView }) {
  const locs = view.locations;
  const current = locs.find((l) => l.current);
  const target = view.journey ? locs.find((l) => l.name === view.journey!.label) : null;
  const visited = locs.filter((l) => l.visited);
  return (
    <div className="map">
      <svg viewBox="0 0 100 100" className="map__svg" role="img" aria-label={`Schematic map. ${current ? `You are at ${current.name}.` : ''} ${locs.length} known places.`}>
        <defs>
          <radialGradient id="fogHole">
            <stop offset="0" stopColor="#000" stopOpacity="1" />
            <stop offset=".6" stopColor="#000" stopOpacity=".85" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <mask id="fog">
            <rect width="100" height="100" fill="#fff" />
            {visited.map((l) => (
              <circle key={l.id} cx={l.x} cy={l.y} r="22" fill="url(#fogHole)" />
            ))}
          </mask>
          <pattern id="hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="3" stroke="#6b4a26" strokeWidth=".35" opacity=".45" />
          </pattern>
        </defs>
        {[10, 30, 50, 70, 90].map((v) => (
          <g key={v} stroke="#8b6a3e" strokeWidth=".15" opacity=".5">
            <line x1={v} y1="0" x2={v} y2="100" />
            <line x1="0" y1={v} x2="100" y2={v} />
          </g>
        ))}
        <rect width="100" height="100" fill="#b99a66" mask="url(#fog)" opacity=".55" />
        <rect width="100" height="100" fill="url(#hatch)" mask="url(#fog)" />
        {current && target && (
          <line x1={current.x} y1={current.y} x2={target.x} y2={target.y} stroke="#8a2b1d" strokeWidth=".6" strokeDasharray="1.6 1.4" opacity=".75" />
        )}
        {locs.map((l) => (
          <g key={l.id} opacity={l.rumoured ? 0.55 : 1}>
            <text x={l.x} y={l.y + 1.3} textAnchor="middle" fontSize="5.2" fill={l.current ? '#8a2b1d' : '#3b2613'}>
              {KIND_GLYPH[l.kind] ?? '●'}
            </text>
            <text x={l.x} y={l.y + 7.4} textAnchor="middle" fontSize="3.6" fontWeight="600" stroke="#f3e2bb" strokeWidth=".9" paintOrder="stroke" fill="#3b2613" fontStyle={l.rumoured ? 'italic' : 'normal'}>
              {l.name}
              {l.rumoured ? ' (?)' : ''}
            </text>
          </g>
        ))}
        {current && (
          <g>
            <circle cx={current.x} cy={current.y} r="4.2" fill="none" stroke="#8a2b1d" strokeWidth=".5" className="map__pulse" />
          </g>
        )}
        <g transform="translate(91 9)" opacity=".8">
          <path d="M0-6 1.4 0 0 6-1.4 0z" fill="#6b4a26" />
          <text y="-7" textAnchor="middle" fontSize="2.6" fill="#3b2613">N</text>
        </g>
      </svg>
      <div className="map__legend">
        {current && (
          <p>
            <strong>You are at:</strong> {current.name}. {current.description}
          </p>
        )}
        {view.journey && (
          <p>
            <strong>{view.journey.label}:</strong> roughly {view.journey.milesRemaining} miles away.
          </p>
        )}
        <p className="muted">Unexplored country stays in shadow. Places you&rsquo;ve only heard of are marked (?).</p>
      </div>
    </div>
  );
}
