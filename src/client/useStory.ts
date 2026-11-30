import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientStoryView } from '../shared/types';
import { ApiError, getApi, touchSeat, type Api } from './api';

export interface LiveWriting {
  jobId: string;
  text: string;
  active: boolean;
}

export interface StoryHandle {
  view: ClientStoryView | null;
  error: string | null;
  connection: 'ok' | 'reconnecting';
  live: LiveWriting | null;
  runError: string | null;
  refresh: () => Promise<void>;
  setView: (v: ClientStoryView) => void;
  retryJob: () => void;
  api: Api | null;
}

/**
 * Keeps a reader's view of one story in sync: polls the server (resubscribing automatically after
 * network loss), and when a writing job for this reader's scene is queued — or a previous writer's
 * lease has expired — runs it and streams provisional prose into `live`.
 */
export function useStory(storyId: string | null, token: string | null, novel?: string): StoryHandle {
  const [view, setViewState] = useState<ClientStoryView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<'ok' | 'reconnecting'>('ok');
  const [live, setLive] = useState<LiveWriting | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [api, setApi] = useState<Api | null>(null);
  const viewRef = useRef<ClientStoryView | null>(null);
  const runningRef = useRef<string | null>(null);
  const failures = useRef(0);
  const manualRetry = useRef<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const setView = useCallback((v: ClientStoryView) => {
    // Never step backwards if an older response lands after a newer one.
    if (viewRef.current && viewRef.current.id === v.id && v.revision < viewRef.current.revision) return;
    viewRef.current = v;
    setViewState(v);
  }, []);

  useEffect(() => {
    getApi().then(setApi);
  }, []);

  const refresh = useCallback(async () => {
    if (!api || !storyId || !token) return;
    try {
      const r = await api.view(storyId, token, viewRef.current?.novel?.characterId === novel || !novel ? viewRef.current?.revision : undefined, novel);
      failures.current = 0;
      setConnection('ok');
      if (!('unchanged' in r)) setView(r);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 404)) {
        setError(e.message);
        return;
      }
      failures.current += 1;
      if (failures.current >= 2) setConnection('reconnecting');
    }
  }, [api, storyId, token, novel, setView]);

  // Reset when switching stories.
  useEffect(() => {
    viewRef.current = null;
    setViewState(null);
    setLive(null);
    setRunError(null);
    setError(null);
  }, [storyId]);

  // Poll loop with adaptive cadence and backoff.
  useEffect(() => {
    if (!api || !storyId || !token) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      await refresh();
      if (stop) return;
      const v = viewRef.current;
      const waiting = !v || v.status === 'lobby' || !!v.job || (v.scene && !v.scene.awaitingMe);
      let delay = waiting ? 2000 : 6000;
      if (document.hidden) delay = 15000;
      if (failures.current) delay = Math.min(30000, 1500 * 2 ** failures.current);
      timer = setTimeout(tick, delay);
    };
    tick();
    const onVis = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        tick();
      }
    };
    const onOnline = () => {
      clearTimeout(timer);
      failures.current = 0;
      tick();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onOnline);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onOnline);
    };
  }, [api, storyId, token, refresh]);

  useEffect(() => {
    if (view) touchSeat(view.id, view.title);
  }, [view?.id, view?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Job runner.
  useEffect(() => {
    if (!api || !storyId || !token || !view?.job || view.status !== 'active') return;
    const job = view.job;
    const expired = job.status === 'running' && job.leaseUntil < Date.now();
    const retrying = job.status === 'failed' && manualRetry.current === job.id;
    if (!(job.status === 'queued' || expired || retrying)) return;
    if (runningRef.current === job.id) return;
    runningRef.current = job.id;
    manualRetry.current = null;
    setRunError(null);
    setLive({ jobId: job.id, text: '', active: true });
    api
      .run(storyId, token, job.id, (t) => setLive((l) => (l && l.jobId === job.id ? { ...l, text: l.text + t } : l)))
      .then((res) => {
        setView(res.view);
        setLive((l) => (l ? { ...l, active: false } : l));
      })
      .catch((e: ApiError) => {
        setLive(null);
        // Someone else is already writing this page — just keep polling.
        if (e.code === 'running' || e.code === 'done') return;
        if (e.code !== 'stream_cut') setRunError(e.message);
      })
      .finally(() => {
        runningRef.current = null;
        refresh();
      });
  }, [api, storyId, token, view?.job?.id, view?.job?.status, view?.job?.leaseUntil, view?.status, retryTick, refresh, setView]); // eslint-disable-line react-hooks/exhaustive-deps

  const retryJob = useCallback(() => {
    const j = viewRef.current?.job;
    if (!j) return;
    manualRetry.current = j.id;
    setRunError(null);
    setRetryTick((n) => n + 1);
  }, []);

  return { view, error, connection, live, runError, refresh, setView, retryJob, api };
}
