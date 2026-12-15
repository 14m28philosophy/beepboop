import React, { useId } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameWorldIconProps {
  className?: string;
  size?: number;
}

/**
 * Clean backgroundless 2D Gamepad icon for 14M28 Neon World.
 * Matches the user's uploaded controller pattern with uniform Lucide stroke sizing.
 */
export const GameWorldIcon: React.FC<GameWorldIconProps> = ({
  className = 'w-4 h-4',
  size,
}) => {
  return (
    <Gamepad2
      size={size}
      strokeWidth={2}
      className={className}
      aria-hidden="true"
    />
  );
};

/**
 * Custom gold coin SVG matching the user's 14M28 Neon World coin reference:
 * warm orange-to-yellow coin face, thick uniform pale-gold rim, soft golden glow,
 * and bold white rounded gamepad glyph with "+" D-pad & twin diagonal buttons.
 */
export const NeonWorldCoinIcon: React.FC<GameWorldIconProps> = ({
  className = 'w-5 h-5',
  size,
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `nwc-grad-${safeId}`;
  const shadowId = `nwc-pad-shadow-${safeId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 select-none drop-shadow-[0_0_8px_rgba(255,193,7,0.72)] ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="9" y1="40" x2="39" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8800" />
          <stop offset="48%" stopColor="#FFB800" />
          <stop offset="100%" stopColor="#FFE11C" />
        </linearGradient>
        <filter id={shadowId} x="-22%" y="-22%" width="144%" height="144%">
          <feDropShadow dx="0" dy="1.4" stdDeviation="1.25" floodColor="#78350F" floodOpacity="0.46" />
        </filter>
      </defs>

      {/* Circular gold coin face + thick uniform pale-yellow rim */}
      <circle
        cx="24"
        cy="24"
        r="20.2"
        fill={`url(#${gradId})`}
        stroke="#FCE484"
        strokeWidth="3.1"
      />

      {/* Bold white rounded gamepad silhouette */}
      <g filter={`url(#${shadowId})`}>
        <path
          d="M17.2 17H30.8C33.5 17 35.3 18.9 35.8 21.8L36.7 27.4C37.1 29.9 35.3 31.7 33.4 31.3C32.1 31 31.1 29.8 30 28.8C29.3 28.2 28.6 27.9 27.5 27.9H20.5C19.4 27.9 18.7 28.2 18 28.8C16.9 29.8 15.9 31 14.6 31.3C12.7 31.7 10.9 29.9 11.3 27.4L12.2 21.8C12.7 18.9 14.5 17 17.2 17Z"
          stroke="#FFFFFF"
          strokeWidth="2.95"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Left "+" D-Pad */}
        <path
          d="M17.8 20.6V24.8M15.7 22.7H19.9"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Right staggered action dots */}
        <circle cx="26.4" cy="24.2" r="1.65" fill="#FFFFFF" />
        <circle cx="30.6" cy="21.9" r="1.65" fill="#FFFFFF" />
      </g>
    </svg>
  );
};
