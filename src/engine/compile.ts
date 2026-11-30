import type { Passage, Scene } from '../shared/types';

/**
 * Compiles one character's novel: only passages told from that character's perspective (their own
 * scenes, their own words, and their telling of shared scenes), in story order, chapters renumbered
 * 1…n. Every story therefore yields one novel per reader. Source passages are never modified.
 */
export function compileNovel(passages: Passage[], _scenes: Scene[], characterId: string): Passage[] {
  const mine = passages.filter((p) => p.perspective.includes(characterId)).sort((a, b) => a.order - b.order);
  const out: Passage[] = [];
  let n = 0;
  for (const p of mine) {
    if (p.kind === 'chapter-opener') {
      n += 1;
      out.push({ ...p, chapter: n, opener: p.opener ? { ...p.opener } : undefined });
    } else out.push({ ...p, chapter: Math.max(1, n) });
  }
  return out;
}
