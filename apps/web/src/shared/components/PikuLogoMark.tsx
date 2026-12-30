import React from 'react';

export interface PikuLogoMarkProps {
  size?: number;
  variant?: 'dark' | 'light';
  className?: string;
  style?: React.CSSProperties;
}

export const PikuLogoMark: React.FC<PikuLogoMarkProps> = ({
  size = 36,
  variant = 'dark',
  className,
  style,
}) => {
  const bg = variant === 'dark' ? '#111114' : '#FAF9F6';
  const fg = variant === 'dark' ? '#FAF9F6' : '#111114';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      style={{ display: 'block', flexShrink: 0, ...style }}
      aria-label="PIKU"
      role="img"
    >
      <rect x="0" y="0" width="512" height="512" rx="136" fill={bg} />
      <g transform="translate(256, 256) scale(1.45)">
        <path
          d="M -86 -16 C -92 -66, -72 -106, -46 -106 C -26 -106, -18 -74, -14 -56 C -5 -58, 5 -58, 14 -56 C 18 -74, 26 -106, 46 -106 C 72 -106, 92 -66, 86 -16 C 102 6, 108 32, 102 58 C 94 96, 54 112, 0 112 C -54 112, -94 96, -102 58 C -108 32, -102 6, -86 -16 Z"
          fill={fg}
        />
        <path
          d="M -52 24 Q -36 10, -20 24"
          fill="none"
          stroke={bg}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 20 24 Q 36 10, 52 24"
          fill="none"
          stroke={bg}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <circle cx="96" cy="-94" r="18" fill="#FBBF24" />
      </g>
    </svg>
  );
};
