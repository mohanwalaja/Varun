import React from 'react';

type P = { size?: number; className?: string; strokeWidth?: number };
const S = ({ size = 20, children, className, strokeWidth = 1.7 }: P & { children: React.ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const IconHome = (p: P) => <S {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.8V21h14V9.8" /><path d="M9.5 21v-6h5v6" /></S>;
export const IconSparkle = (p: P) => <S {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m6.4 6.4 2.6 2.6M15 15l2.6 2.6M17.6 6.4 15 9M9 15l-2.6 2.6" /></S>;
export const IconLayers = (p: P) => <S {...p}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></S>;
export const IconCalendar = (p: P) => <S {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></S>;
export const IconFlame = (p: P) => <S {...p}><path d="M12 3s5 4.2 5 9a5 5 0 0 1-10 0c0-2 1-3.4 1-3.4S8 11 9.5 12c0-3.6 2.5-6.4 2.5-9Z" /></S>;
export const IconStar = (p: P) => <S {...p}><path d="m12 3.5 2.6 5.6 6.1.8-4.5 4.2 1.2 6.1L12 17.3l-5.4 2.9 1.2-6.1L3.3 9.9l6.1-.8L12 3.5Z" /></S>;
export const IconChart = (p: P) => <S {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></S>;
export const IconSend = (p: P) => <S {...p}><path d="M21.5 2.5 2 10l7 3 3 7 9.5-17.5Z" /><path d="m9 13 4-4" /></S>;
export const IconGear = (p: P) => <S {...p}><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H2.8a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.3-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a2 2 0 1 1 0 4h-.2Z" /></S>;
export const IconArrowLeft = (p: P) => <S {...p}><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></S>;
export const IconChevron = (p: P) => <S {...p}><path d="m9 6 6 6-6 6" /></S>;
export const IconCheck = (p: P) => <S {...p}><path d="m4.5 12.5 5 5 10-11" /></S>;
export const IconClose = (p: P) => <S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>;
export const IconPlus = (p: P) => <S {...p}><path d="M12 5v14M5 12h14" /></S>;
export const IconDownload = (p: P) => <S {...p}><path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M4 21h16" /></S>;
export const IconUpload = (p: P) => <S {...p}><path d="M12 17V5" /><path d="m7 9 5-5 5 5" /><path d="M4 21h16" /></S>;
export const IconCopy = (p: P) => <S {...p}><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a3 3 0 0 0-3 3v7a2.5 2.5 0 0 0 2.5 2.5" /></S>;
export const IconRefresh = (p: P) => <S {...p}><path d="M21 12a9 9 0 1 1-3.2-6.9" /><path d="M21 4v5h-5" /></S>;
export const IconTrash = (p: P) => <S {...p}><path d="M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13" /></S>;
export const IconLink = (p: P) => <S {...p}><path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6" /><path d="M14 10.5a4 4 0 0 0-5.7 0L5.5 13.3a4 4 0 0 0 5.7 5.7l1.3-1.3" /></S>;
export const IconUsers = (p: P) => <S {...p}><circle cx="9" cy="8" r="3.2" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 20a6 6 0 0 0-2-4.4" /></S>;
export const IconImage = (p: P) => <S {...p}><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="9" r="1.6" /><path d="m4 17 4.5-4.5L13 17l3-3 4 4" /></S>;
export const IconType = (p: P) => <S {...p}><path d="M4 6V4h16v2M12 4v16M8 20h8" /></S>;
export const IconPalette = (p: P) => <S {...p}><path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H19a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z" /><circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none" /><circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none" /></S>;
export const IconUndo = (p: P) => <S {...p}><path d="M4 9h11a5 5 0 0 1 0 10H9" /><path d="m8 4-4 5 4 5" /></S>;
export const IconRedo = (p: P) => <S {...p}><path d="M20 9H9a5 5 0 0 0 0 10h6" /><path d="m16 4 4 5-4 5" /></S>;
export const IconClock = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5.2l3.2 2" /></S>;
export const IconFacebook = (p: P) => <S {...p}><path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5.5v4H8v7h4v-7h3l.7-4H12V7.6c0-.9.4-1.4 1.4-1.4H16V3Z" /></S>;
export const IconInstagram = (p: P) => <S {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" /></S>;
export const IconShield = (p: P) => <S {...p}><path d="M12 3l7.5 3v6c0 4.4-3.1 7.9-7.5 9-4.4-1.1-7.5-4.6-7.5-9V6L12 3Z" /><path d="m9 12 2 2 4-4" /></S>;
export const IconWand = (p: P) => <S {...p}><path d="M4 20 16 8" /><path d="m14 6 4 4" /><path d="M18 3v3M21 6h-3M6 4v2M7 5H5M19 15v2M20 16h-2" /></S>;
export const IconQuote = (p: P) => <S {...p}><path d="M9 7H6a3 3 0 0 0-3 3v3a3 3 0 0 0 3 3h1v1a2 2 0 0 1-2 2" /><path d="M20 7h-3a3 3 0 0 0-3 3v3a3 3 0 0 0 3 3h1v1a2 2 0 0 1-2 2" /></S>;
export const IconHashtag = (p: P) => <S {...p}><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" /></S>;
export const IconEye = (p: P) => <S {...p}><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></S>;
export const IconBook = (p: P) => <S {...p}><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22.5v-18Z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /></S>;
export const IconLogout = (p: P) => <S {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></S>;
export const IconInfo = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.8" /></S>;
export const IconWarning = (p: P) => <S {...p}><path d="M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 16.4v.7" /></S>;
