import type { LegMode } from '../domain/types';

type P = { size?: number; className?: string };
const S = ({ size = 18, className, children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {children}
  </svg>
);

export const IconPlane = (p: P) => (
  <S {...p}>
    <path d="M10.5 13.5 3 11l1.5-1.5 7.5 1 4-4.5c1-1 2.6-1.3 3.3-.6.7.7.4 2.3-.6 3.3L14.2 13l1 7.5L13.7 22l-2.5-7.5L8 17.5V20l-1.5 1.5L5 18l-3.5-1.5L3 15h2.5z" />
  </S>
);
export const IconTrain = (p: P) => (
  <S {...p}>
    <rect x="5" y="3" width="14" height="14" rx="4" />
    <path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4" />
    <circle cx="9" cy="14" r=".8" fill="currentColor" />
    <circle cx="15" cy="14" r=".8" fill="currentColor" />
  </S>
);
export const IconBus = (p: P) => (
  <S {...p}>
    <rect x="4" y="3" width="16" height="15" rx="3" />
    <path d="M4 11h16M7 18v3M17 18v3" />
  </S>
);
export const IconCar = (p: P) => (
  <S {...p}>
    <path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3z" />
    <circle cx="7.5" cy="16" r="1.5" />
    <circle cx="16.5" cy="16" r="1.5" />
  </S>
);
export const IconBoat = (p: P) => (
  <S {...p}>
    <path d="M3 17l2 4h14l2-4H3zM6 17V9h12v8M12 3v6" />
  </S>
);
export const MODE_ICON: Record<LegMode, (p: P) => React.ReactElement> = {
  flight: IconPlane,
  train: IconTrain,
  bus: IconBus,
  car: IconCar,
  boat: IconBoat,
};

export const IconGlobe = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
  </S>
);
export const IconMap = (p: P) => (
  <S {...p}>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
  </S>
);
export const IconStreet = (p: P) => (
  <S {...p}>
    <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </S>
);
export const IconChart = (p: P) => (
  <S {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </S>
);
export const IconList = (p: P) => (
  <S {...p}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </S>
);
export const IconPlus = (p: P) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
);
export const IconMinus = (p: P) => (
  <S {...p}>
    <path d="M5 12h14" />
  </S>
);
export const IconTrash = (p: P) => (
  <S {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </S>
);
export const IconGrip = (p: P) => (
  <S {...p}>
    <circle cx="9" cy="6" r="1" fill="currentColor" />
    <circle cx="15" cy="6" r="1" fill="currentColor" />
    <circle cx="9" cy="12" r="1" fill="currentColor" />
    <circle cx="15" cy="12" r="1" fill="currentColor" />
    <circle cx="9" cy="18" r="1" fill="currentColor" />
    <circle cx="15" cy="18" r="1" fill="currentColor" />
  </S>
);
export const IconPlay = (p: P) => (
  <S {...p}>
    <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
  </S>
);
export const IconPause = (p: P) => (
  <S {...p}>
    <path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor" />
  </S>
);
export const IconUndo = (p: P) => (
  <S {...p}>
    <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
  </S>
);
export const IconRedo = (p: P) => (
  <S {...p}>
    <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
  </S>
);
export const IconClose = (p: P) => (
  <S {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </S>
);
export const IconSearch = (p: P) => (
  <S {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </S>
);
export const IconData = (p: P) => (
  <S {...p}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </S>
);
export const IconRefresh = (p: P) => (
  <S {...p}>
    <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4" />
  </S>
);
export const IconTarget = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
  </S>
);
