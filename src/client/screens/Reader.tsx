import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ClientStoryView, Passage } from '../../shared/types';
import { ApiError, newIdempotencyKey } from '../api';
import { chapterArt } from '../art';
import { Compass, Flourish, IconBag, IconChevron, IconChevronLeft, IconHome, IconJournal, IconMap, IconPeople, IconQuill, IconUnfold } from '../icons';
import { SPEED_CPS, useSettings } from '../settings';
import type { StoryHandle } from '../useStory';
import { Panel, type PanelKind } from './Panels';

const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
const chapterWord = (n: number) => NUMBER_WORDS[n] ?? String(n);

function useMedia(q: string) {
  const [m, setM] = useState(() => (typeof matchMedia !== 'undefined' ? matchMedia(q).matches : true));
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

interface Anim {
  id: string; // passage id or `live:<jobId>`
  revealed: number;
}

export function Reader({ handle, token, onHome, onSwitchNovel }: { handle: StoryHandle; token: string; onHome: () => void; onSwitchNovel: (characterId: string) => void }) {
  const { view, live, runError, retryJob, api, connection, setView, refresh } = handle;
  const { settings, update } = useSettings();
  const wideQuery = useMedia('(min-width: 900px) and (min-aspect-ratio: 11/10)');
  const twoPage = wideQuery && settings.layout !== 'single';
  const perSpread = twoPage ? 2 : 1;

  const [panel, setPanel] = useState<PanelKind | null>(null);
  const lastTabRef = useRef<HTMLButtonElement | null>(null);

  // ── Live writing animation ──
  const [anim, setAnim] = useState<Anim | null>(null);
  const seenRef = useRef<Set<string> | null>(null);
  const cps = settings.reducedMotion ? Infinity : SPEED_CPS[settings.writingSpeed];

  const passages = view?.passages ?? [];
  const liveActive = !!live?.active && !!live.text;

  useEffect(() => {
    if (!view) return;
    const ids = new Set(view.passages.map((p) => p.id));
    if (!seenRef.current) {
      seenRef.current = ids; // first load: completed text is shown at once, never re-animated
      return;
    }
    const fresh = view.passages.filter((p) => p.kind === 'narration' && !seenRef.current!.has(p.id));
    seenRef.current = ids;
    if (!fresh.length || cps === Infinity) return;
    const newest = fresh[fresh.length - 1];
    setAnim((a) => (a && a.id.startsWith('live:') ? { id: newest.id, revealed: a.revealed } : { id: newest.id, revealed: 0 }));
  }, [view?.revision]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (liveActive && cps !== Infinity) setAnim((a) => (a && a.id === `live:${live!.jobId}` ? a : { id: `live:${live!.jobId}`, revealed: 0 }));
  }, [liveActive, live?.jobId, cps]); // eslint-disable-line react-hooks/exhaustive-deps

  const animTarget = useMemo(() => {
    if (!anim) return '';
    if (anim.id.startsWith('live:')) return live?.text ?? '';
    return passages.find((p) => p.id === anim.id)?.text ?? '';
  }, [anim?.id, live?.text, passages]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!anim) return;
    if (cps === Infinity) {
      setAnim(null);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      // Never turn the page for the reader: when the ink reaches the edge of the visible page(s),
      // it waits there until the reader turns the page themselves.
      const caret = flowRef.current?.querySelector('.quill-caret');
      const vr = vpRef.current?.getBoundingClientRect();
      if (caret && vr) {
        const x = caret.getBoundingClientRect().left;
        const ahead = x > vr.right - 4;
        const offscreen = ahead || x < vr.left - 4;
        if (ahead !== waitingRef.current) {
          waitingRef.current = ahead;
          setWaitingTurn(ahead);
        }
        if (offscreen) {
          raf = requestAnimationFrame(step);
          return;
        }
      }
      setAnim((a) => {
        if (!a) return a;
        const target = a.id.startsWith('live:') ? live?.text.length ?? 0 : animTarget.length;
        const next = Math.min(target, a.revealed + Math.max(1, cps * dt));
        if (next >= target && !a.id.startsWith('live:')) return null;
        return next === a.revealed ? a : { ...a, revealed: next };
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [anim?.id, animTarget, cps]); // eslint-disable-line react-hooks/exhaustive-deps

  const skipWriting = () => setAnim(null);
  const waitingRef = useRef(false);
  const [waitingTurn, setWaitingTurn] = useState(false);
  useEffect(() => {
    if (!anim && waitingRef.current) {
      waitingRef.current = false;
      setWaitingTurn(false);
    }
  }, [anim]);

  // ── Pagination ──
  const vpRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [spread, setSpread] = useState(0);
  const [totalCols, setTotalCols] = useState(1);
  const anchorRef = useRef<string | null>(null);
  const restoredRef = useRef(false);
  const layoutSig = useRef('');

  useLayoutEffect(() => {
    const el = vpRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDims({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setDims({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [view?.id]);

  const gap = twoPage ? Math.round(dims.w * 0.11) : 48;
  const colW = perSpread === 2 ? (dims.w - gap) / 2 : dims.w;
  const stride = colW + gap;
  const totalSpreads = Math.max(1, Math.ceil(totalCols / perSpread));

  const measure = useCallback(() => {
    const flow = flowRef.current;
    if (!flow || !stride) return 1;
    const cols = Math.max(1, Math.round((flow.scrollWidth + gap) / stride));
    setTotalCols(cols);
    return cols;
  }, [stride, gap]);

  const spreadOfAnchor = useCallback(
    (anchor: string) => {
      const flow = flowRef.current;
      if (!flow || !stride) return null;
      const el = flow.querySelector(`[data-anchor="${CSS.escape(anchor)}"]`);
      if (!el) return null;
      const r = el.getClientRects()[0];
      if (!r) return null;
      const col = Math.floor((r.left - flow.getBoundingClientRect().left + 2) / stride);
      return Math.floor(col / perSpread);
    },
    [stride, perSpread],
  );

  const firstVisibleAnchor = useCallback(() => {
    const flow = flowRef.current;
    const vp = vpRef.current;
    if (!flow || !vp) return null;
    const vr = vp.getBoundingClientRect();
    for (const el of flow.querySelectorAll<HTMLElement>('[data-anchor]')) {
      for (const r of el.getClientRects()) if (r.left >= vr.left - 3 && r.left < vr.right - 3 && r.width > 0) return el.dataset.anchor!;
    }
    return null;
  }, []);

  const revealBucket = anim ? Math.floor(anim.revealed / 30) : -1;
  // Re-measure when content, size or type changes; keep the reader's place.
  useLayoutEffect(() => {
    if (!dims.w || !view) return;
    const cols = measure();
    const spreads = Math.max(1, Math.ceil(cols / perSpread));
    if (!restoredRef.current) {
      restoredRef.current = true;
      layoutSig.current = `${dims.w}x${dims.h}:${perSpread}:${settings.fontScale}`;
      const p = view.readingProgress;
      const target = p?.passageId ? spreadOfAnchor(`${p.passageId}:${p.paragraph}`) : null;
      const s = target ?? (view.status === 'completed' ? 0 : 0);
      setSpread(Math.min(s, spreads - 1));
      return;
    }
    // New text never moves the reader. Only a resize or text-size change re-finds their place.
    const sig = `${dims.w}x${dims.h}:${perSpread}:${settings.fontScale}`;
    const relaid = layoutSig.current !== sig;
    layoutSig.current = sig;
    if (relaid && anchorRef.current) {
      const s = spreadOfAnchor(anchorRef.current);
      if (s !== null) setSpread(Math.min(s, spreads - 1));
    } else setSpread((s) => Math.min(s, spreads - 1));
  }, [dims.w, dims.h, perSpread, settings.fontScale, passages.length, view?.revision, revealBucket, liveActive, measure, spreadOfAnchor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track the first visible paragraph; save reading position (debounced).
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastSaved = useRef<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const a = firstVisibleAnchor();
      if (a) anchorRef.current = a;
    }, 520);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const a = anchorRef.current;
      if (!a || !api || !view || a === lastSaved.current || a.startsWith('live')) return;
      const [pid, para] = a.split(':');
      lastSaved.current = a;
      api.progress(view.id, token, pid, Number(para)).catch(() => (lastSaved.current = null));
    }, 2500);
    return () => clearTimeout(t);
  }, [spread, totalCols]); // eslint-disable-line react-hooks/exhaustive-deps

  // Slide only for page turns the reader makes; following new ink jumps without animation.
  const [sliding, setSliding] = useState(false);
  const slideTimer = useRef<ReturnType<typeof setTimeout>>();
  const turn = useCallback(() => {
    setSliding(true);
    clearTimeout(slideTimer.current);
    slideTimer.current = setTimeout(() => setSliding(false), 650);
  }, []);

  const go = useCallback(
    (delta: number) => {
      turn();
      setSpread((s) => Math.max(0, Math.min(totalSpreads - 1, s + delta)));
    },
    [totalSpreads, turn],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || panel) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') (go(1), e.preventDefault());
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') (go(-1), e.preventDefault());
      if (e.key === 'Home') setSpread(0);
      if (e.key === 'End') {
        setSpread(totalSpreads - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, panel, totalSpreads]);

  // Swipe
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.3) go(dx < 0 ? 1 : -1);
  };

  const closePanel = useCallback(() => {
    setPanel(null);
    requestAnimationFrame(() => lastTabRef.current?.focus());
  }, []);

  if (!view) return null;

  const me = view.characters.find((c) => c.claimedByMe);
  const translate = -spread * perSpread * stride;
  const pageFrom = spread * perSpread + 1;
  const pageTo = Math.min(totalCols, pageFrom + perSpread - 1);
  const atEnd = spread >= totalSpreads - 1;
  const writing = liveActive || (anim !== null && !settings.reducedMotion);

  const renderText = (p: Passage, text: string, partial: boolean) => {
    const paras = text.split(/\n{2,}/);
    return paras.map((t, i) => {
      const last = partial && i === paras.length - 1;
      const cut = last ? Math.max(0, t.length - 18) : t.length;
      return (
        <p key={i} data-anchor={`${p.id}:${i}`} className={i === 0 && p.kind === 'narration' && isFirstAfterOpener(p) ? 'dropcap' : undefined}>
          {t.slice(0, cut)}
          {last && (
            <>
              <span className="ink-fresh">{t.slice(cut)}</span>
              <span className="quill-caret" aria-hidden />
            </>
          )}
        </p>
      );
    });
  };
  const firstAfterOpener = new Set<string>();
  passages.forEach((p, i) => {
    if (p.kind !== 'chapter-opener' && passages[i - 1]?.kind === 'chapter-opener') firstAfterOpener.add(p.id);
  });
  const isFirstAfterOpener = (p: Passage) => firstAfterOpener.has(p.id);
  const authorName = (id: string | null) => view.characters.find((c) => c.id === id)?.name ?? '';

  const content = passages.map((p) => {
    if (p.kind === 'chapter-opener') {
      const art = chapterArt(p.opener?.art);
      return (
        <section key={p.id} className="opener" data-anchor={`${p.id}:0`} aria-label={`Chapter ${p.chapter}: ${p.opener?.title}`}>
          <div className="opener__label">Chapter {chapterWord(p.chapter)}</div>
          <h2 className="opener__title">{p.opener?.title}</h2>
          <Flourish className="opener__flourish" />
          <div className="opener__ribbon">{p.opener?.subtitle}</div>
          {art && <img className="opener__art" src={art} alt="" />}
        </section>
      );
    }
    if (p.kind === 'contribution') {
      // A reader's own passage is part of their novel: same type, a faint ink-mark in the margin.
      return (
        <div key={p.id} className="reader-prose" title={p.source ? `Your words: \u201c${p.source}\u201d` : `Written by ${authorName(p.authorCharacterId)}`}>
          {p.text.split(/\n{2,}/).map((t, i) => (
            <p key={i} data-anchor={`${p.id}:${i}`}>
              {t}
            </p>
          ))}
        </div>
      );
    }
    const animating = anim?.id === p.id;
    return (
      <div key={p.id} className="narration">
        {renderText(p, animating ? p.text.slice(0, Math.floor(anim!.revealed)) : p.text, animating)}
      </div>
    );
  });

  const liveBlock =
    live && live.active && live.text ? (
      <div className="narration narration--live" aria-live="off">
        {renderText(
          { id: 'live', kind: 'narration' } as Passage,
          anim?.id === `live:${live.jobId}` ? live.text.slice(0, Math.floor(anim.revealed)) : cps === Infinity ? live.text : '',
          true,
        )}
      </div>
    ) : null;

  return (
    <div className={`reader${twoPage ? ' reader--two' : ' reader--one'}`}>
      <header className="reader__top">
        <button type="button" className="iconbtn" onClick={onHome} aria-label="Return to the main menu">
          <IconHome />
        </button>
        <div className="reader__brand">
          <span className="reader__logo">Audio Odessy</span>
          {view.status === 'completed' && view.novels.length > 1 ? (
            <div className="novelswitch" role="tablist" aria-label="Choose a novel">
              {view.novels.map((n) => (
                <button
                  type="button"
                  role="tab"
                  key={n.characterId}
                  aria-selected={view.novel?.characterId === n.characterId}
                  className={`novelswitch__btn${view.novel?.characterId === n.characterId ? ' is-on' : ''}`}
                  onClick={() => onSwitchNovel(n.characterId)}
                >
                  {n.name}&rsquo;s Novel
                </button>
              ))}
            </div>
          ) : (
            <span className="reader__plate">{view.novel ? `${view.novel.name}\u2019s Novel` : 'Story Mode'}</span>
          )}
        </div>
        <div className="reader__tools">
          <ul className="presence presence--inline" aria-label="Readers">
            {view.participants.map((p) => (
              <li key={p.id} title={`${p.displayName}${p.online ? ' (here)' : ' (away)'}`}>
                <span className={`presence__dot${p.online ? ' is-on' : ''}`} />
                <span className="sr-only">{`${p.displayName} ${p.online ? 'online' : 'away'}`}</span>
                <span aria-hidden>{p.displayName}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="iconbtn iconbtn--text" onClick={() => update({ fontScale: Math.max(0.85, +(settings.fontScale - 0.05).toFixed(2)) })} aria-label="Smaller text">
            A&minus;
          </button>
          <button type="button" className="iconbtn iconbtn--text" onClick={() => update({ fontScale: Math.min(1.4, +(settings.fontScale + 0.05).toFixed(2)) })} aria-label="Larger text">
            A+
          </button>
        </div>
      </header>

      {connection === 'reconnecting' && (
        <div className="toast" role="status">
          Reconnecting to the library&hellip;
        </div>
      )}

      <main className="reader__stage">
        <div className="book">
          <div className="book__cover" aria-hidden />
          <div className="book__block">
            <div className="book__page book__page--l" aria-hidden />
            {twoPage && <div className="book__page book__page--r" aria-hidden />}
            {twoPage && <div className="book__gutter" aria-hidden />}
            {twoPage && <div className="book__ribbon" aria-hidden />}
            <div className="book__text" ref={vpRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp} aria-label={`Pages ${pageFrom}${pageTo > pageFrom ? `–${pageTo}` : ''} of ${totalCols}`} role="region">
              <div
                ref={flowRef}
                className="flow"
                style={{
                  width: dims.w || undefined,
                  height: dims.h || undefined,
                  columnCount: perSpread,
                  columnGap: gap,
                  transform: `translateX(${translate}px)`,
                  transition: sliding ? undefined : 'none',
                }}
              >
                {content}
                {liveBlock}
                {view.status === 'completed' && (
                  <div className="finis">
                    <Compass size={36} />
                    <span>Finis</span>
                  </div>
                )}
              </div>
            </div>
            <div className="book__folio book__folio--l" aria-hidden>
              {pageFrom}
            </div>
            {twoPage && pageTo > pageFrom && (
              <div className="book__folio book__folio--r" aria-hidden>
                {pageTo}
              </div>
            )}
          </div>

          <nav className="tabs" aria-label="Book tabs">
            {(
              [
                ['inventory', 'Inventory', <IconBag key="b" />],
                ['map', 'Map', <IconMap key="m" />],
                ['journal', 'Journal', <IconJournal key="j" />],
                ['people', 'People', <IconPeople key="p" />],
              ] as const
            ).map(([k, label, icon]) => (
              <button
                type="button"
                key={k}
                className={`tab${panel === k ? ' is-open' : ''}`}
                aria-expanded={panel === k}
                onClick={(e) => {
                  lastTabRef.current = e.currentTarget;
                  setPanel(panel === k ? null : k);
                }}
              >
                {icon}
                <span>{label}</span>
              </button>
            ))}
          </nav>
          {panel && (
            <Panel
              kind={panel}
              view={view}
              onClose={closePanel}
              onSaveHeading={
                view.status === 'active' && api
                  ? async (h) => {
                      setView(await api.setHeading(view.id, token, h));
                    }
                  : undefined
              }
            />
          )}
        </div>

        <div className="pager">
          <button type="button" className="pager__btn" onClick={() => go(-1)} disabled={spread === 0} aria-label="Previous page">
            <IconChevronLeft />
          </button>
          <span className="pager__count" aria-live="polite">
            {pageFrom}
            {pageTo > pageFrom ? `–${pageTo}` : ''} / {totalCols}
          </span>
          <button type="button" className={`pager__btn${waitingTurn && !atEnd ? ' is-pulse' : ''}`} onClick={() => go(1)} disabled={atEnd} aria-label="Next page">
            <IconChevron />
          </button>
          {waitingTurn && !atEnd && (
            <span className="pager__hint" role="status">
              Continued on the next page
            </span>
          )}
          {writing && (
            <button type="button" className="linkbtn pager__skip" onClick={skipWriting}>
              Show all text
            </button>
          )}
          {!atEnd && view.status === 'active' && (view.scene?.awaitingMe || writing) && (
            <button
              type="button"
              className="linkbtn pager__skip"
              onClick={() => {
                        setSpread(totalSpreads - 1);
              }}
            >
              Go to the latest page
            </button>
          )}
        </div>

        <StoryFooter view={view} token={token} handle={{ api, setView, refresh, retryJob, runError }} writing={!!live?.active} me={me?.name ?? ''} />
      </main>
    </div>
  );
}

function StoryFooter({
  view,
  token,
  handle,
  writing,
  me,
}: {
  view: ClientStoryView;
  token: string;
  handle: Pick<StoryHandle, 'api' | 'setView' | 'refresh' | 'retryJob' | 'runError'>;
  writing: boolean;
  me: string;
}) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endErr, setEndErr] = useState<string | null>(null);
  if (view.status === 'completed') return <p className="status">This novel is complete. It can be reread from the Library at any time.</p>;
  const scene = view.scene;
  const job = view.job;
  let status: React.ReactNode = null;
  const carrying = !!scene && scene.awaitingOthers.length === 0 && !scene.submittedThisBeat;
  if (writing || job?.status === 'running' || job?.status === 'queued')
    status = (
      <p className="status status--writing">
        <IconQuill width={18} height={18} /> {carrying ? 'The Story Master is carrying your story forward\u2026' : 'The Story Master is writing\u2026'}
      </p>
    );
  else if (job?.status === 'failed' || handle.runError)
    status = (
      <p className="status status--error" role="alert">
        The ink ran dry: {handle.runError ?? job?.error ?? 'the page could not be finished.'} Your words are safe.{' '}
        <button type="button" className="linkbtn" onClick={handle.retryJob}>
          Try again
        </button>
      </p>
    );
  else if (scene?.submittedThisBeat && scene.awaitingOthers.length) status = <p className="status">Your words are set. Waiting for {scene.awaitingOthers.join(' and ')}&hellip;</p>;
  else if (!scene) status = <p className="status">Your road has reached a turning. The next pages are waiting on the other readers&rsquo; stories&hellip;</p>;

  return (
    <div className="footer">
      {status}
      {scene?.awaitingMe && !writing && !job && handle.api && <Ribbon view={view} token={token} handle={handle} me={me} />}
      {view.me.isHost && (
        <div className="hostbar">
          {!confirmEnd ? (
            <button type="button" className="linkbtn linkbtn--quiet" onClick={() => setConfirmEnd(true)}>
              Finish the novel&hellip;
            </button>
          ) : (
            <span>
              Close the book for everyone? It becomes read-only.{' '}
              <button
                type="button"
                className="linkbtn"
                onClick={() =>
                  handle.api!
                    .complete(view.id, token)
                    .then(handle.setView)
                    .catch((e) => setEndErr(e instanceof ApiError ? e.message : 'Could not finish.'))
                }
              >
                Yes, write &ldquo;The End&rdquo;
              </button>{' '}
              <button type="button" className="linkbtn linkbtn--quiet" onClick={() => setConfirmEnd(false)}>
                Not yet
              </button>
              {endErr && <span className="form__error"> {endErr}</span>}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface Draft {
  text: string;
  key: string | null;
}

const MOMENT_LABEL: Record<string, string> = { 'free-time': 'Free Time', task: 'Task', 'turning-point': 'Turning Point' };

function Ribbon({ view, token, handle, me }: { view: ClientStoryView; token: string; handle: Pick<StoryHandle, 'api' | 'setView' | 'refresh'>; me: string }) {
  const storageKey = `ao.draft.${view.id}.${view.scene?.id}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '') as Draft;
    } catch {
      return { text: '', key: null };
    }
  });
  const moment = view.scene?.moment ?? null;
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  // Phones: a compact dock pinned to the bottom of the screen (above the keyboard); the textarea opens on demand.
  const compact = useMedia('(max-width: 899px), (max-aspect-ratio: 11/10)');
  const [composing, setComposing] = useState(() => !!draft.text);
  const dockRef = useRef<HTMLFormElement | null>(null);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const el = dockRef.current;
    if (!compact || !el) {
      root.style.removeProperty('--dock-h');
      return;
    }
    const ro = new ResizeObserver(() => root.style.setProperty('--dock-h', `${el.offsetHeight}px`));
    ro.observe(el);
    root.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    // Keep the dock above the on-screen keyboard (iOS shrinks the visual viewport, not the layout one).
    const vv = window.visualViewport;
    const onVV = () => {
      const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      root.style.setProperty('--kb', `${Math.round(kb)}px`);
    };
    vv?.addEventListener('resize', onVV);
    vv?.addEventListener('scroll', onVV);
    onVV();
    return () => {
      ro.disconnect();
      vv?.removeEventListener('resize', onVV);
      vv?.removeEventListener('scroll', onVV);
      root.style.removeProperty('--dock-h');
      root.style.removeProperty('--kb');
    };
  }, [compact, open, composing]);
  const pending = useRef<{ what: string; key: string } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  }, [draft, storageKey]);

  const send = async (what: string, body: { text?: string; pass?: boolean }) => {
    // Retrying the same action reuses its idempotency key, so a flaky network never doubles a passage.
    const key = pending.current?.what === what ? pending.current.key : newIdempotencyKey();
    pending.current = { what, key };
    setBusy(what);
    setErr(null);
    try {
      const r = await handle.api!.contribute(view.id, token, { idempotencyKey: key, expectedSceneId: view.scene!.id, ...body });
      pending.current = null;
      localStorage.removeItem(storageKey);
      setDraft({ text: '', key: null });
      setComposing(false);
      handle.setView(r.view);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'stale') await handle.refresh();
      setErr(e instanceof ApiError ? e.message : 'Could not add your passage.');
    } finally {
      setBusy(null);
    }
  };

  if (!open)
    return (
      <div className="ribbon ribbon--closed">
        <button type="button" className="linkbtn" onClick={() => setOpen(true)}>
          Continue {me ? `${me}’s` : 'your'} story
        </button>
      </div>
    );

  const continueLabel = busy === 'pass' ? 'Unfolding…' : 'Let the Story Master continue';
  const continueBtn = (
    <button
      type="button"
      className="leather leather--small leather--quiet ribbon__continue"
      disabled={!!busy}
      onClick={() => send('pass', { pass: true })}
      title={view.scene?.shared ? 'Let this moment pass and let the Story Master carry the scene on' : 'Leave this moment to the Story Master'}
    >
      <span className="leather__icon">
        <IconUnfold />
      </span>
      <span className="leather__label">{continueLabel}</span>
    </button>
  );
  const showText = !compact || composing;

  if (!open)
    return (
      <div className={`ribbon ribbon--closed${compact ? ' ribbon--dock' : ''}`} ref={dockRef as never}>
        <button type="button" className="linkbtn" onClick={() => setOpen(true)}>
          Continue {me ? `${me}’s` : 'your'} story
        </button>
      </div>
    );

  return (
    <form
      ref={dockRef}
      className={`ribbon ribbon--${moment?.kind ?? 'task'}${compact ? ' ribbon--dock' : ''}${showText ? ' is-composing' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.text.trim()) return setErr('Write what happens next — a few lines is enough.');
        send('text', { text: draft.text });
      }}
    >
      <button type="button" className="ribbon__fold linkbtn linkbtn--quiet" onClick={() => setOpen(false)}>
        Fold away
      </button>
      <div className="ribbon__head">
        <span className="moment-chip">{MOMENT_LABEL[moment?.kind ?? 'task']}</span>
        <label htmlFor="ribbon-text" id="ribbon-prompt" className="ribbon__prompt">
          Continue {me ? `${me}’s` : 'the'} story
        </label>
      </div>
      {moment?.framing && <p className="ribbon__framing">{moment.framing}</p>}
      {showText ? (
        <div className="ribbon__row">
          <textarea
            id="ribbon-text"
            className="ribbon__text"
            value={draft.text}
            onChange={(e) => setDraft({ text: e.target.value, key: null })}
            placeholder={`What does ${me || 'your character'} do? Write it any way you like — “I go outside to get some air” works. The Story Master writes it into the story.`}
            rows={compact ? 2 : 3}
            maxLength={4000}
            disabled={!!busy}
            autoFocus={compact}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit();
            }}
          />
          <div className="ribbon__buttons">
            <button type="submit" className="leather leather--small" disabled={!!busy}>
              <span className="leather__icon">
                <IconQuill />
              </span>
              <span className="leather__label">{busy === 'text' ? 'Inking…' : 'Add to the story'}</span>
            </button>
            {compact ? (
              <button type="button" className="linkbtn ribbon__cancel" disabled={!!busy} onClick={() => setComposing(false)}>
                Not now
              </button>
            ) : (
              continueBtn
            )}
          </div>
        </div>
      ) : (
        <div className="ribbon__buttons ribbon__buttons--dock">
          <button type="button" className="leather leather--small" disabled={!!busy} onClick={() => setComposing(true)}>
            <span className="leather__icon">
              <IconQuill />
            </span>
            <span className="leather__label">Write your own</span>
          </button>
          {continueBtn}
        </div>
      )}
      {err && (
        <p className="form__error" role="alert">
          {err}
        </p>
      )}
    </form>
  );
}
