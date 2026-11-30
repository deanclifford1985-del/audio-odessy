import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ART, coverArt } from '../art';
import { CATALOG, catalogEntry } from '../../shared/catalog';
import { ApiError, decodeSeatKey, encodeSeatKey, getApi, loadSeats, saveSeat, type SeatRecord } from '../api';
import { Compass, Flourish, IconChevron, IconChevronLeft, IconBookmark, IconJoin, IconLibrary, IconNewStory, IconSettings } from '../icons';
import { useSettings, type WritingSpeed } from '../settings';
import type { StorySummary } from '../../shared/types';

export type Nav =
  | { to: 'menu' }
  | { to: 'new' }
  | { to: 'join'; code?: string }
  | { to: 'library' }
  | { to: 'settings' }
  | { to: 'story'; storyId: string; token: string; intro?: boolean; novel?: string };

export function LibraryBackdrop({ children, dim = false }: { children: ReactNode; dim?: boolean }) {
  return (
    <div className={`backdrop${dim ? ' backdrop--dim' : ''}`}>
      <div className="backdrop__img" style={{ backgroundImage: `url(${ART.library})` }} aria-hidden />
      <div className="backdrop__glow" aria-hidden />
      <div className="backdrop__motes" aria-hidden />
      {children}
    </div>
  );
}

/** The open grimoire used by the menu and its sub-pages. */
export function MenuBook({ children, art = true, wide = false }: { children: ReactNode; art?: boolean; wide?: boolean }) {
  return (
    <div className={`menubook${wide ? ' menubook--wide' : ''}`}>
      <div className="menubook__cover" aria-hidden />
      <div className="menubook__stack" aria-hidden />
      <div className="menubook__pages">
        {art && <div className="menubook__endpaper" style={{ backgroundImage: `url(${ART.endpaper})` }} aria-hidden />}
        <div className="menubook__spine" aria-hidden />
        <div className="menubook__frame" aria-hidden>
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
        </div>
        <Compass size={46} className="menubook__crest" />
        <div className="menubook__content">{children}</div>
        <Compass size={34} className="menubook__clasp" />
      </div>
    </div>
  );
}

function Title({ small = false }: { small?: boolean }) {
  return (
    <header className={`brand${small ? ' brand--small' : ''}`}>
      <h1 className="brand__title">
        <span className="brand__cap">A</span>udio <span className="brand__cap">O</span>dessy
      </h1>
      {!small && <p className="brand__tagline">Every story begins with an unwritten page.</p>}
      <Flourish className="brand__flourish" />
    </header>
  );
}

function LeatherButton({ icon, children, onClick, disabled, type = 'button' }: { icon?: ReactNode; children: ReactNode; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit' }) {
  return (
    <button type={type} className="leather" onClick={onClick} disabled={disabled}>
      <span className="leather__icon">{icon}</span>
      <span className="leather__label">{children}</span>
      <span className="leather__chev">
        <IconChevron width={18} height={18} />
      </span>
    </button>
  );
}

function BackLink({ go }: { go: (n: Nav) => void }) {
  return (
    <button type="button" className="backlink" onClick={() => go({ to: 'menu' })}>
      <IconChevronLeft width={16} height={16} /> Return to the menu
    </button>
  );
}

export function MainMenu({ go }: { go: (n: Nav) => void }) {
  const [note, setNote] = useState<string | null>(null);
  const cont = () => {
    const seats = loadSeats().sort((a, b) => b.lastOpened - a.lastOpened);
    if (!seats.length) {
      setNote('No story is in progress on this device yet. Begin a new one, or join with an access code.');
      return;
    }
    go({ to: 'story', storyId: seats[0].storyId, token: seats[0].token, intro: true });
  };
  return (
    <MenuBook>
      <div className="mainmenu">
        <Title />
        <nav className="mainmenu__list" aria-label="Main menu">
          <LeatherButton icon={<IconNewStory />} onClick={() => go({ to: 'new' })}>Begin a New Story</LeatherButton>
          <LeatherButton icon={<IconJoin />} onClick={() => go({ to: 'join' })}>Join a Story</LeatherButton>
          <LeatherButton icon={<IconBookmark />} onClick={cont}>Continue Your Story</LeatherButton>
          <LeatherButton icon={<IconLibrary />} onClick={() => go({ to: 'library' })}>The Library</LeatherButton>
          <LeatherButton icon={<IconSettings />} onClick={() => go({ to: 'settings' })}>Settings</LeatherButton>
        </nav>
        <p className="mainmenu__note" role="status" aria-live="polite">{note}</p>
      </div>
    </MenuBook>
  );
}

function Spread({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="spread">
      <div className="spread__page spread__page--left">{left}</div>
      <div className="spread__page spread__page--right">{right}</div>
    </div>
  );
}

export function NewStory({ go }: { go: (n: Nav) => void }) {
  const { settings, update } = useSettings();
  const [storyId, setStoryId] = useState(CATALOG[0].id);
  const story = catalogEntry(storyId);
  const [title, setTitle] = useState(story.title);
  const [seats, setSeats] = useState(2);
  const [name, setName] = useState(settings.displayName);
  const [checkpoint, setCheckpoint] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const devMode = typeof location !== 'undefined' && new URLSearchParams(location.search).has('dev');
  const choose = (id: string) => {
    const next = catalogEntry(id);
    // Keep a title the host typed; otherwise follow the chosen story.
    if (!title.trim() || CATALOG.some((c) => c.title === title)) setTitle(next.title);
    if (!next.seatOptions.includes(seats)) setSeats(next.seatOptions[0]);
    setCheckpoint('');
    setStoryId(id);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Please tell the book your name.');
    setBusy(true);
    setErr(null);
    try {
      const api = await getApi();
      const r = await api.create({ title, scenarioId: story.id, seats, name, ...(checkpoint ? { checkpointId: checkpoint } : {}) });
      update({ displayName: name.trim() });
      saveSeat({ storyId: r.storyId, token: r.token, title: r.view.title, lastOpened: Date.now() });
      go({ to: 'story', storyId: r.storyId, token: r.token });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  };
  return (
    <MenuBook art={false} wide>
      <Spread
        left={
          <>
            <BackLink go={go} />
            <h2 className="pagehead">Begin a New Story</h2>
            <Flourish className="pagehead__flourish" />
            <div className="storypick" role="radiogroup" aria-label="Choose a story">
              {CATALOG.map((c) => (
                <button type="button" role="radio" aria-checked={c.id === story.id} key={c.id} className={`storypick__btn${c.id === story.id ? ' is-on' : ''}`} onClick={() => choose(c.id)}>
                  <span className="storypick__cover" style={{ backgroundImage: `url(${coverArt(c.cover)})` }} aria-hidden />
                  <span className="storypick__title">{c.title}</span>
                </button>
              ))}
            </div>
            <h3 className="scenario__title">{story.subtitle}</h3>
            {story.blurb.map((p) => (
              <p className="scenario__text" key={p.slice(0, 24)}>{p}</p>
            ))}
          </>
        }
        right={
          <form className="form" onSubmit={submit}>
            <label className="field">
              <span className="field__label">Title of your book</span>
              <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <fieldset className="field">
              <legend className="field__label">Readers at the table</legend>
              <div className="seg" role="radiogroup" aria-label="Number of readers">
                {story.seatOptions.map((n) => (
                  <button type="button" role="radio" aria-checked={seats === n} key={n} className={`seg__btn${seats === n ? ' is-on' : ''}`} onClick={() => setSeats(n)}>
                    {n}
                  </button>
                ))}
              </div>
              <span className="field__hint">{story.seatHint[seats]}</span>
            </fieldset>
            <label className="field">
              <span className="field__label">Your name</span>
              <input value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)} placeholder="How the others will know you" />
            </label>
            {devMode && story.checkpoints?.length ? (
              <label className="field">
                <span className="field__label">Start from (developers only)</span>
                <select value={checkpoint} onChange={(e) => setCheckpoint(e.target.value)}>
                  <option value="">The beginning</option>
                  {story.checkpoints.map((c) => (
                    <option value={c.id} key={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
            ) : null}
            {err && <p className="form__error" role="alert">{err}</p>}
            <LeatherButton type="submit" icon={<IconNewStory />} disabled={busy}>{busy ? 'Binding the pages…' : 'Create the Book'}</LeatherButton>
          </form>
        }
      />
    </MenuBook>
  );
}

export function JoinStory({ go, initialCode }: { go: (n: Nav) => void; initialCode?: string }) {
  const { settings, update } = useSettings();
  const [code, setCode] = useState(initialCode ?? '');
  const [name, setName] = useState(settings.displayName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Please tell the book your name.');
    setBusy(true);
    setErr(null);
    try {
      const api = await getApi();
      const r = await api.join({ code, name });
      update({ displayName: name.trim() });
      saveSeat({ storyId: r.storyId, token: r.token, title: r.view.title, lastOpened: Date.now() });
      go({ to: 'story', storyId: r.storyId, token: r.token });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  };
  return (
    <MenuBook art={false} wide>
      <Spread
        left={
          <>
            <BackLink go={go} />
            <h2 className="pagehead">Join a Story</h2>
            <Flourish className="pagehead__flourish" />
            <p className="scenario__text">Someone has opened a book and saved you a seat. Enter the access code they shared with you.</p>
            <p className="scenario__text scenario__text--muted">Codes look like <span className="code-sample">K7QXM-4TRWN</span> and expire after seven days.</p>
          </>
        }
        right={
          <form className="form" onSubmit={submit}>
            <label className="field">
              <span className="field__label">Access code</span>
              <input className="input--code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXXX-XXXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={14} />
            </label>
            <label className="field">
              <span className="field__label">Your name</span>
              <input value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
            </label>
            {err && <p className="form__error" role="alert">{err}</p>}
            <LeatherButton type="submit" icon={<IconJoin />} disabled={busy}>{busy ? 'Finding your seat…' : 'Take My Seat'}</LeatherButton>
          </form>
        }
      />
    </MenuBook>
  );
}

const fmtAgo = (t: number) => {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'moments ago';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};

export function Library({ go }: { go: (n: Nav) => void }) {
  const [items, setItems] = useState<{ seat: SeatRecord; summary: StorySummary }[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const seats = loadSeats();
    getApi()
      .then((api) => api.summaries(seats.map((s) => ({ storyId: s.storyId, token: s.token }))))
      .then((res) => setItems(seats.map((seat, i) => ({ seat, summary: res[i]! })).filter((x) => x.summary).sort((a, b) => b.summary.updatedAt - a.summary.updatedAt)))
      .catch(() => setErr('Couldn’t reach the library shelves.'));
  }, []);
  return (
    <MenuBook art={false} wide>
      <div className="shelf">
        <BackLink go={go} />
        <h2 className="pagehead pagehead--center">The Library</h2>
        <Flourish className="pagehead__flourish" />
        {err && <p className="form__error">{err}</p>}
        {!items && !err && <p className="muted center">Dusting the shelves&hellip;</p>}
        {items && items.length === 0 && <p className="muted center">Your shelf is empty. Every story begins with an unwritten page.</p>}
        <ul className="shelf__grid">
          {items?.flatMap(({ seat, summary }) => {
            // A finished story is two (or more) novels — one per reader. In progress, you see your own.
            const novels = summary.status === 'completed' ? summary.novels : summary.novels.filter((n) => n.characterId === summary.myCharacterId);
            const entries = novels.length ? novels : [null];
            return entries.map((n) => (
              <li key={`${seat.storyId}:${n?.characterId ?? 'lobby'}`}>
                <button
                  className="bookcover"
                  onClick={() => go({ to: 'story', storyId: seat.storyId, token: seat.token, intro: true, novel: n?.characterId })}
                  aria-label={`${summary.title}${n ? `, the novel of ${n.name}` : ''}, ${summary.status === 'completed' ? 'completed' : summary.status === 'lobby' ? 'gathering readers' : 'in progress'}. Open.`}
                >
                  <span className="bookcover__art" style={{ backgroundImage: `url(${coverArt(catalogEntry(summary.scenarioId).cover)})` }} aria-hidden />
                  <span className="bookcover__title">{summary.title}</span>
                  {n && <span className="bookcover__novel">{n.name}</span>}
                  <span className={`bookcover__status is-${summary.status}`}>{summary.status === 'completed' ? 'Completed' : summary.status === 'lobby' ? 'Gathering' : 'In progress'}</span>
                </button>
                <div className="bookcover__meta">
                  <span>{n ? `${n.name} \u2014 ${n.origin}` : summary.authors.join(' & ')}</span>
                  <span>
                    {n ? n.chapters : summary.chapterCount} {(n ? n.chapters : summary.chapterCount) === 1 ? 'chapter' : 'chapters'} &middot; {fmtAgo(summary.updatedAt)}
                  </span>
                </div>
              </li>
            ));
          })}
        </ul>
      </div>
    </MenuBook>
  );
}

export function SettingsPage({ go }: { go: (n: Nav) => void }) {
  const { settings, update } = useSettings();
  const [seats, setSeats] = useState(loadSeats);
  const [restore, setRestore] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const copied = useRef<number>(0);
  const speeds: [WritingSpeed, string][] = [
    ['gentle', 'Gentle'],
    ['steady', 'Steady'],
    ['swift', 'Swift'],
    ['instant', 'Instant'],
  ];
  const doRestore = () => {
    const k = decodeSeatKey(restore);
    if (!k) return setMsg('That seat key isn’t valid.');
    saveSeat({ ...k, title: 'Restored story', lastOpened: Date.now() });
    setSeats(loadSeats());
    setRestore('');
    setMsg('Seat restored. Find it in the Library.');
  };
  return (
    <MenuBook art={false} wide>
      <Spread
        left={
          <>
            <BackLink go={go} />
            <h2 className="pagehead">Settings</h2>
            <Flourish className="pagehead__flourish" />
            <div className="form">
              <label className="field">
                <span className="field__label">Text size &mdash; {Math.round(settings.fontScale * 100)}%</span>
                <input type="range" min={0.85} max={1.4} step={0.05} value={settings.fontScale} onChange={(e) => update({ fontScale: Number(e.target.value) })} />
              </label>
              <fieldset className="field">
                <legend className="field__label">Writing speed</legend>
                <div className="seg" role="radiogroup" aria-label="Writing speed">
                  {speeds.map(([k, l]) => (
                    <button type="button" key={k} role="radio" aria-checked={settings.writingSpeed === k} className={`seg__btn${settings.writingSpeed === k ? ' is-on' : ''}`} onClick={() => update({ writingSpeed: k })}>
                      {l}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="check">
                <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => update({ reducedMotion: e.target.checked })} />
                <span>Reduce motion (no page-turn or ink animations)</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={settings.layout === 'single'} onChange={(e) => update({ layout: e.target.checked ? 'single' : 'auto' })} />
                <span>Always show a single page</span>
              </label>
              <label className="field">
                <span className="field__label">Default name</span>
                <input value={settings.displayName} maxLength={40} onChange={(e) => update({ displayName: e.target.value })} />
              </label>
            </div>
          </>
        }
        right={
          <div className="form">
            <h3 className="subhead">Seat keys</h3>
            <p className="field__hint">A seat key carries your place in a story to another device. Keep it private &mdash; anyone with it can read and write as you.</p>
            <ul className="seatkeys">
              {seats.length === 0 && <li className="muted">No seats on this device yet.</li>}
              {seats.map((s) => (
                <li key={s.storyId}>
                  <span>{s.title}</span>
                  <button
                    type="button"
                    className="linkbtn"
                    onClick={() => {
                      navigator.clipboard?.writeText(encodeSeatKey(s)).then(
                        () => {
                          copied.current = Date.now();
                          setMsg(`Seat key for “${s.title}” copied.`);
                        },
                        () => setMsg(encodeSeatKey(s)),
                      );
                    }}
                  >
                    Copy key
                  </button>
                </li>
              ))}
            </ul>
            <label className="field">
              <span className="field__label">Restore a seat</span>
              <input value={restore} onChange={(e) => setRestore(e.target.value)} placeholder="AO1.sto_…" spellCheck={false} autoComplete="off" />
            </label>
            <button type="button" className="linkbtn" onClick={doRestore}>
              Restore
            </button>
            <p className="field__hint" role="status" aria-live="polite">{msg}</p>
          </div>
        }
      />
    </MenuBook>
  );
}
