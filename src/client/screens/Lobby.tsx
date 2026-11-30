import { useState } from 'react';
import type { ClientStoryView } from '../../shared/types';
import { ApiError, type Api } from '../api';
import { chapterArt } from '../art';
import { Flourish, IconChevronLeft, IconNewStory } from '../icons';
import { MenuBook, type Nav } from './MenuBook';

const CHARACTER_ART: Record<string, string> = { dean: 'bunker-499', tracy: 'bunker-412' };

export function Lobby({ view, token, api, go, onView }: { view: ClientStoryView; token: string; api: Api; go: (n: Nav) => void; onView: (v: ClientStoryView) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const run = async (key: string, fn: () => Promise<ClientStoryView>) => {
    setBusy(key);
    setErr(null);
    try {
      onView(await fn());
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };
  const allReady = view.participants.every((p) => p.characterName);
  const shareUrl = view.joinCode ? `${location.origin}${location.pathname}#join=${view.joinCode}` : '';

  return (
    <MenuBook art={false} wide>
      <div className="spread">
        <div className="spread__page spread__page--left">
          <button type="button" className="backlink" onClick={() => go({ to: 'menu' })}>
            <IconChevronLeft width={16} height={16} /> Return to the menu
          </button>
          <h2 className="pagehead">{view.title}</h2>
          <Flourish className="pagehead__flourish" />
          {view.joinCode ? (
            <div className="accesscode">
              <span className="field__label">Access code</span>
              <strong className="accesscode__code" aria-label={`Access code ${view.joinCode.split('').join(' ')}`}>{view.joinCode}</strong>
              <button
                type="button"
                className="linkbtn"
                onClick={() =>
                  navigator.clipboard?.writeText(shareUrl).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  )
                }
              >
                {copied ? 'Invitation link copied' : 'Copy invitation link'}
              </button>
              <p className="field__hint">Share the code with the other readers. Only people with it can join, and it expires in seven days.</p>
            </div>
          ) : (
            <p className="scenario__text">Waiting for the host to open the book.</p>
          )}
          <h3 className="subhead">At the table</h3>
          <ul className="presence">
            {view.participants.map((p) => (
              <li key={p.id}>
                <span className={`presence__dot${p.online ? ' is-on' : ''}`} aria-label={p.online ? 'online' : 'away'} />
                <span className="presence__name">
                  {p.displayName}
                  {p.isHost ? ' (host)' : ''}
                  {p.id === view.me.participantId ? ' — you' : ''}
                </span>
                <span className="presence__char">{p.characterName ?? 'choosing…'}</span>
              </li>
            ))}
            {Array.from({ length: Math.max(0, view.seats - view.participants.length) }).map((_, i) => (
              <li key={`empty${i}`} className="presence--empty">
                <span className="presence__dot" /> <span className="presence__name">An empty chair</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="spread__page spread__page--right">
          <h3 className="subhead">Choose who you will be</h3>
          <div className="charcards" role="radiogroup" aria-label="Characters">
            {view.characters.map((c) => {
              const art = chapterArt(CHARACTER_ART[c.id] ?? 'road');
              const takenByOther = c.claimed && !c.claimedByMe;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={c.claimedByMe}
                  key={c.id}
                  className={`charcard${c.claimedByMe ? ' is-mine' : ''}${takenByOther ? ' is-taken' : ''}`}
                  disabled={takenByOther || busy !== null}
                  onClick={() => run('claim', () => api.claim(view.id, token, c.id))}
                >
                  {art && <span className="charcard__art" style={{ backgroundImage: `url(${art})` }} aria-hidden />}
                  <span className="charcard__name">{c.name}</span>
                  <span className="charcard__origin">{c.origin}</span>
                  <span className="charcard__blurb">{c.blurb}</span>
                  <span className="charcard__state">{c.claimedByMe ? 'Your character' : takenByOther ? 'Taken' : 'Available'}</span>
                </button>
              );
            })}
          </div>
          {err && <p className="form__error" role="alert">{err}</p>}
          {view.me.isHost ? (
            <button type="button" className="leather leather--cta" disabled={!allReady || busy !== null} onClick={() => run('start', () => api.start(view.id, token))}>
              <span className="leather__icon">
                <IconNewStory />
              </span>
              <span className="leather__label">{busy === 'start' ? 'Opening…' : 'Open the Book'}</span>
            </button>
          ) : (
            <p className="field__hint center">The host will open the book when everyone has chosen.</p>
          )}
          {view.me.isHost && !allReady && <p className="field__hint center">Everyone at the table needs a character first. Empty chairs are left out when the book opens.</p>}
        </div>
      </div>
    </MenuBook>
  );
}
