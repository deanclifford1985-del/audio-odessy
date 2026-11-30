import type { SVGProps } from 'react';

const base = (p: SVGProps<SVGSVGElement>) => ({
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  ...p,
});

export const IconNewStory = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M2 5.5C4.5 4 7.5 4 11 5.5v14C7.5 18 4.5 18 2 19.5z" />
    <path d="M11 5.5c2-1 4-1.3 6-1.1M11 19.5c2.5-1.1 5-1.4 7.5-.8" />
    <path d="M19 6v6M16 9h6" />
  </svg>
);
export const IconJoin = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <circle cx="12" cy="7" r="2.6" />
    <circle cx="5.5" cy="9" r="2.1" />
    <circle cx="18.5" cy="9" r="2.1" />
    <path d="M7.5 19c0-3 2-5 4.5-5s4.5 2 4.5 5zM1.5 18.5c0-2.4 1.6-4 4-4 1 0 1.8.3 2.4.7M22.5 18.5c0-2.4-1.6-4-4-4-1 0-1.8.3-2.4.7" />
  </svg>
);
export const IconBookmark = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M6.5 3h11v18l-5.5-4.5L6.5 21z" />
  </svg>
);
export const IconLibrary = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M3 20V5h3v15M7.5 20V7h3v13M12 20V4h3v16" />
    <path d="M16.2 6.3l2.8-.8 3.5 13.9-2.8.7z" />
    <path d="M2 20.5h20" />
  </svg>
);
export const IconSettings = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 2.5v2.6M12 18.9v2.6M21.5 12h-2.6M5.1 12H2.5M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1 5.3 5.3" />
    <circle cx="12" cy="12" r="6.4" />
  </svg>
);
export const IconChevron = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="m9 5 7 7-7 7" />
  </svg>
);
export const IconChevronLeft = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);
export const IconBag = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M5 8h14l-1 12.5H6z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2M9.5 12.5h5" />
  </svg>
);
export const IconMap = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5z" />
    <path d="M9 3.5V18M15 6v14.5" />
  </svg>
);
export const IconJournal = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M2.5 5.5C5 4 8 4 12 6c4-2 7-2 9.5-.5V19c-2.5-1.5-5.5-1.5-9.5.5-4-2-7-2-9.5-.5z" />
    <path d="M12 6v13.5M5.5 9h3.5M5.5 12h3.5M15 9h3.5M15 12h3.5" />
  </svg>
);
export const IconPeople = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <circle cx="8.5" cy="8" r="3" />
    <circle cx="16.5" cy="9" r="2.5" />
    <path d="M2.5 19.5c0-3.5 2.7-6 6-6s6 2.5 6 6zM15 13.6c.5-.1 1-.1 1.5-.1 2.8 0 5 2 5 5.5h-5" />
  </svg>
);
export const IconClose = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const IconQuill = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M20 3C12 4 7 10 5.5 17.5L4 21" />
    <path d="M20 3c-1 6-5 10.5-12 12.5M9 12l3.5.5M12 8.5l3 .5" />
  </svg>
);
/** Pages turning on their own: the Story Master carries on. */
export const IconUnfold = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8z" />
    <path d="M12 6.3v13.5M15 10.5l2.5 2-2.5 2" />
  </svg>
);
export const IconHome = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M3 11 12 3.5 21 11M5.5 9v11.5h13V9" />
    <path d="M10 20.5v-6h4v6" />
  </svg>
);

/** Decorative compass-rose ornament used on page heads and the spine. */
export const Compass = ({ size = 40, className }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden focusable={false}>
    <defs>
      <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f7df9b" />
        <stop offset=".5" stopColor="#c8932f" />
        <stop offset="1" stopColor="#7d5314" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="20" fill="none" stroke="url(#g-gold)" strokeWidth="1.5" />
    <circle cx="32" cy="32" r="14" fill="none" stroke="url(#g-gold)" strokeWidth=".8" />
    <path d="M32 2 36 28 32 32 28 28zM32 62 28 36 32 32 36 36zM2 32 28 28 32 32 28 36zM62 32 36 36 32 32 36 28z" fill="url(#g-gold)" />
    <path d="M32 14 34 30 32 32 30 30zM32 50 30 34 32 32 34 34zM14 32 30 30 32 32 30 34zM50 32 34 34 32 32 34 30z" fill="url(#g-gold)" opacity=".75" transform="rotate(45 32 32)" />
    <circle cx="32" cy="32" r="2.5" fill="#fff4cf" />
  </svg>
);

/** A thin gold flourish divider. */
export const Flourish = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 240 16" className={className} aria-hidden focusable={false} preserveAspectRatio="xMidYMid meet">
    <path d="M4 8h88M148 8h88" stroke="currentColor" strokeWidth="1" />
    <path d="M92 8c8-7 18-7 22 0-4 7-14 7-22 0zM148 8c-8-7-18-7-22 0 4 7 14 7 22 0z" fill="none" stroke="currentColor" strokeWidth="1" />
    <path d="M120 2l4 6-4 6-4-6z" fill="currentColor" />
  </svg>
);
