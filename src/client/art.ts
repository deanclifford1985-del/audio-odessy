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

export const ART = { library, cover, endpaper };

const CHAPTER_ART: Record<string, string> = {
  'bunker-499': bunker499,
  'bunker-412': bunker412,
  road,
  convergence,
  settlement,
};

export function chapterArt(key: string | undefined): string | null {
  return (key && CHAPTER_ART[key]) || null;
}
