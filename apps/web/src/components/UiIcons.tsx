import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export const CoinIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5 13.4 10.4 16.5 10.8 14.2 13 14.8 16.1 12 14.6 9.2 16.1 9.8 13 7.5 10.8 10.6 10.4 12 7.5Z" />
  </svg>
);

export const MailInboxIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    <path d="m4.5 7 7.5 5.5L19.5 7" />
  </svg>
);

export const HomeReturnIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3.5 10.6 12 3.8l8.5 6.8" />
    <path d="M5.5 9.8V19a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 19V9.8" />
    <path d="M9.8 20.5v-5.2a1.2 1.2 0 0 1 1.2-1.2h2a1.2 1.2 0 0 1 1.2 1.2v5.2" />
  </svg>
);

export const BellIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4.5 1.8 6 2.5 6.8H4c.7-.8 2.5-2.3 2.5-6.8Z" />
    <path d="M10 19.5a2.1 2.1 0 0 0 4 0" />
  </svg>
);

export const SettingsGearIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 0 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a1.9 1.9 0 0 1-3.8 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a1.9 1.9 0 0 1 0-3.8h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 .9-1.5V3a1.9 1.9 0 0 1 3.8 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5.9H21a1.9 1.9 0 0 1 0 3.8h-.1a1.6 1.6 0 0 0-1.5 1Z" />
  </svg>
);

export const ChatBubbleIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M20.2 11.5c0 4.3-3.7 7.7-8.2 7.7a8.6 8.6 0 0 1-3.6-.8L4 20l1.3-3.8a7.4 7.4 0 0 1-1.5-4.7c0-4.3 3.7-7.7 8.2-7.7s8.2 3.4 8.2 7.7Z" />
    <circle cx="9" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="12" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="15" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const VolumeOnIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <polygon points="11 5 6 9 2.8 9 2.8 15 6 15 11 19 11 5" />
    <path d="M15.4 8.6a5 5 0 0 1 0 6.8" />
    <path d="M18.6 5.8a9 9 0 0 1 0 12.4" />
  </svg>
);

export const VolumeMutedIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <polygon points="11 5 6 9 2.8 9 2.8 15 6 15 11 19 11 5" />
    <line x1="21" y1="9" x2="15" y2="15" />
    <line x1="15" y1="9" x2="21" y2="15" />
  </svg>
);

export const ShieldPrivacyIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3.2 5 6.2v5.4c0 4.6 3 8.4 7 9.7 4-1.3 7-5.1 7-9.7V6.2l-7-3Z" />
    <path d="m9.2 12 2 2 3.8-4" />
  </svg>
);

export const UserProfileIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="8.2" r="3.6" />
    <path d="M5 19.6c0-3.4 3.1-5.8 7-5.8s7 2.4 7 5.8" />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="5" y="11" width="14" height="9.5" rx="2" />
    <path d="M8 11V7.8a4 4 0 0 1 8 0V11" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 4v11" />
    <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
    <path d="M4.5 19.5h15" />
  </svg>
);

export const LogOutIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H9" />
    <path d="m15 16 4-4-4-4" />
    <path d="M19 12H9" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4.5 6.5h15" />
    <path d="M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" />
    <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" />
  </svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M19 12H5" />
    <path d="m11 6-6 6 6 6" />
  </svg>
);

export const GiftIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="3.5" y="8.5" width="17" height="4" rx="1" />
    <path d="M5.5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6.5" />
    <path d="M12 8.5v12" />
    <path d="M12 8.5H8.5a2 2 0 1 1 0-4c2.4 0 3.5 4 3.5 4Z" />
    <path d="M12 8.5h3.5a2 2 0 1 0 0-4c-2.4 0-3.5 4-3.5 4Z" />
  </svg>
);

export const StoreIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 9.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V9.5" />
    <path d="M3 9.5 4.8 4.5h14.4L21 9.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-5 0Z" />
  </svg>
);

export const TagIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M20.5 13.4 13.4 20.5a2 2 0 0 1-2.8 0L3.5 13.4V4.5a1 1 0 0 1 1-1h8.9l7.1 7.1a2 2 0 0 1 0 2.8Z" />
    <circle cx="8.2" cy="8.2" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const SwapIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M7 7h12" />
    <path d="m15 3 4 4-4 4" />
    <path d="M17 17H5" />
    <path d="m9 13-4 4 4 4" />
  </svg>
);

export const SparkleIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="m12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3Z" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="11" cy="11" r="6.8" />
    <path d="m16.2 16.2 4 4" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const BagIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M6 8.5h12l1 11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5l1-11Z" />
    <path d="M9 8.5V6.8a3 3 0 0 1 6 0v1.7" />
  </svg>
);

export const SofaIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M5.5 10.5V7.5A2.5 2.5 0 0 1 8 5h8a2.5 2.5 0 0 1 2.5 2.5v3" />
    <path d="M3.5 11.5A1.5 1.5 0 0 1 5 10h1a1.5 1.5 0 0 1 1.5 1.5V14h9v-2.5A1.5 1.5 0 0 1 18 10h1a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17v-5.5Z" />
    <path d="M6 18.5v2" />
    <path d="M18 18.5v2" />
  </svg>
);

export const WrenchCraftIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8l-5 5a1.6 1.6 0 1 0 2.3 2.3l5-5a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.3-2.3 2.2-2.2Z" />
  </svg>
);

export const HangerIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 6.5a2 2 0 1 0-2-2" />
    <path d="M12 6.5v2.2L4.2 14.3A1.5 1.5 0 0 0 5.1 17h13.8a1.5 1.5 0 0 0 .9-2.7L12 8.7Z" />
  </svg>
);

export const CoinValue: React.FC<{ amount: number | string; size?: number }> = ({ amount, size = 14 }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
    <CoinIcon size={size} />
    <span>{amount}</span>
  </span>
);

export const MicIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
    <path d="M12 18v3" />
    <path d="M8.5 21h7" />
  </svg>
);

export const CaptionsIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M10.2 10.2a2.2 2.2 0 1 0 0 3.6" />
    <path d="M16.5 10.2a2.2 2.2 0 1 0 0 3.6" />
  </svg>
);

export const StopCircleIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
  </svg>
);

export const GlobeLangIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 12h17" />
    <path d="M12 3a13.5 13.5 0 0 1 3.6 9 13.5 13.5 0 0 1-3.6 9 13.5 13.5 0 0 1-3.6-9A13.5 13.5 0 0 1 12 3Z" />
  </svg>
);
