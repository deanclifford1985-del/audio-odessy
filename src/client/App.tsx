import { useEffect, useRef, useState } from 'react';
import { BookOpening } from './screens/BookOpening';
import { Lobby } from './screens/Lobby';
import { JoinStory, Library, LibraryBackdrop, MainMenu, MenuBook, NewStory, SettingsPage, type Nav } from './screens/MenuBook';
import { Reader } from './screens/Reader';
import { useStory } from './useStory';

function initialNav(): Nav {
  const m = location.hash.match(/join=([A-Z0-9-]+)/i);
  if (m) {
    history.replaceState(null, '', location.pathname);
    return { to: 'join', code: m[1].toUpperCase() };
  }
  return { to: 'menu' };
}

export function App() {
  const [nav, setNav] = useState<Nav>(initialNav);
  const mainRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    // Move focus to the new screen for keyboard and screen-reader users.
    mainRef.current?.querySelector<HTMLElement>('h1, h2, [autofocus]')?.focus?.();
  }, [nav.to]);

  return (
    <div ref={mainRef} className="app">
      {nav.to === 'story' ? (
        <StoryRoute key={nav.storyId} storyId={nav.storyId} token={nav.token} intro={!!nav.intro} initialNovel={nav.novel} go={setNav} />
      ) : (
        <LibraryBackdrop>
          <div className="screen" key={nav.to}>
            {nav.to === 'menu' && <MainMenu go={setNav} />}
            {nav.to === 'new' && <NewStory go={setNav} />}
            {nav.to === 'join' && <JoinStory go={setNav} initialCode={nav.code} />}
            {nav.to === 'library' && <Library go={setNav} />}
            {nav.to === 'settings' && <SettingsPage go={setNav} />}
          </div>
        </LibraryBackdrop>
      )}
    </div>
  );
}

function StoryRoute({ storyId, token, intro, initialNovel, go }: { storyId: string; token: string; intro: boolean; initialNovel?: string; go: (n: Nav) => void }) {
  const [novel, setNovel] = useState<string | undefined>(initialNovel);
  const handle = useStory(storyId, token, novel);
  const { view, error, api } = handle;
  const [showIntro, setShowIntro] = useState(intro);
  const prevStatus = useRef<string | null>(null);

  useEffect(() => {
    if (prevStatus.current === 'lobby' && view?.status === 'active') {
      setShowIntro(true);
      window.scrollTo(0, 0);
    }
    prevStatus.current = view?.status ?? null;
  }, [view?.status]);

  if (error)
    return (
      <LibraryBackdrop>
        <div className="screen">
          <MenuBook art={false}>
            <div className="mainmenu">
              <h2 className="pagehead pagehead--center">This book won&rsquo;t open</h2>
              <p className="scenario__text center">{error}</p>
              <button type="button" className="linkbtn" onClick={() => go({ to: 'menu' })}>
                Return to the menu
              </button>
            </div>
          </MenuBook>
        </div>
      </LibraryBackdrop>
    );

  if (!view || !api)
    return (
      <LibraryBackdrop>
        <div className="loading" role="status">
          Fetching the book from the shelf&hellip;
        </div>
      </LibraryBackdrop>
    );

  if (view.status === 'lobby')
    return (
      <LibraryBackdrop>
        <div className="screen">
          <Lobby view={view} token={token} api={api} go={go} onView={handle.setView} />
        </div>
      </LibraryBackdrop>
    );

  const me = view.characters.find((c) => c.claimedByMe);
  return (
    <LibraryBackdrop dim>
      <Reader key={view.novel?.characterId ?? 'none'} handle={handle} token={token} onHome={() => go({ to: 'menu' })} onSwitchNovel={setNovel} />
      {showIntro && (
        <BookOpening
          title={view.title}
          subtitle={view.novel ? `The novel of ${view.novel.name} \u2014 ${view.novel.origin}` : me ? `${me.name} \u2014 ${me.origin}` : view.authors.join(' & ')}
          onDone={() => setShowIntro(false)}
        />
      )}
    </LibraryBackdrop>
  );
}
