// Generated with Higgsfield (GPT Image 2.6) from the approved concept-4 direction; decorative only.
// No functional text is baked into any image — every label is real, accessible HTML.
import library from '../assets/art/library.webp';
import cover from '../assets/art/cover.webp';
import endpaper from '../assets/art/endpaper.webp';
import bunker499 from '../assets/art/bunker-499.webp';
import bunker412 from '../assets/art/bunker-412.webp';
import road from '../assets/art/road.webp';
import convergence from '../assets/art/convergence.webp';
import settlement from '../assets/art/settlement.webp';
import ashfallCover from '../assets/art/ashfall-cover.webp';
import ashfallRoad from '../assets/art/ashfall-road.webp';
import ashfallAcademy from '../assets/art/ashfall-academy.webp';
import ashfallChamber from '../assets/art/ashfall-chamber.webp';
import ashfallGate from '../assets/art/ashfall-gate.webp';
import ashfallValley from '../assets/art/ashfall-valley.webp';

export const ART = { library, cover, endpaper };

const CHAPTER_ART: Record<string, string> = {
  'bunker-499': bunker499,
  'bunker-412': bunker412,
  road,
  convergence,
  settlement,
  'ashfall-road': ashfallRoad,
  'ashfall-academy': ashfallAcademy,
  'ashfall-chamber': ashfallChamber,
  'ashfall-gate': ashfallGate,
  'ashfall-valley': ashfallValley,
};

const COVERS: Record<string, string> = { cover, 'ashfall-cover': ashfallCover };

/** Library cover art for a catalog cover key. */
export function coverArt(key: string | undefined): string {
  return (key && COVERS[key]) || cover;
}

export function chapterArt(key: string | undefined): string | null {
  return (key && CHAPTER_ART[key]) || null;
}
