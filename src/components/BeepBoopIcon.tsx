import React, { useId } from 'react';

interface BeepBoopIconProps {
  size?: number;
  variant?: 'emblem' | 'plain';
  className?: string;
}

/**
 * Transparent 2D BeepBoop "BB" icon.
 * - "emblem": circular BB badge used alongside Community Chat header
 * - "plain": pure purple BB lettermark used for BeepBoop AI/official profile & sidebar top
 */
export const BeepBoopIcon: React.FC<BeepBoopIconProps> = ({
  size = 34,
  variant = 'emblem',
  className = '',
}) => {
  const rawId = useId();
  const maskId = `bb-icon-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (variant === 'plain') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="BeepBoop BB"
        className={`shrink-0 bg-transparent select-none ${className}`}
      >
        <text
          x="20"
          y="21"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          fontSize="19"
          fontWeight="800"
          letterSpacing="0.5"
          fontFamily="Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
        >
          BB
        </text>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="BeepBoop BB icon"
      className={`shrink-0 bg-transparent select-none ${className}`}
    >
      <defs>
        <mask id={maskId}>
          <rect width="48" height="48" fill="white" />
          <rect x="6" y="15.5" width="36" height="17" rx="4" fill="black" />
        </mask>
      </defs>

      {/* Outer 2D Circular Ring */}
      <circle
        cx="24"
        cy="24"
        r="21"
        stroke="currentColor"
        strokeWidth="2.1"
      />

      {/* Inner 2D Orbital Lines (masked around center BB typography) */}
      <g mask={`url(#${maskId})`} stroke="currentColor" strokeWidth="1.35" strokeOpacity="0.42">
        <ellipse cx="24" cy="24" rx="11" ry="21" />
        <path d="M6.4 14.5C11.6 17 17.6 18.2 24 18.2C30.4 18.2 36.4 17 41.6 14.5" />
        <path d="M6.4 33.5C11.6 31 17.6 29.8 24 29.8C30.4 29.8 36.4 31 41.6 33.5" />
      </g>

      {/* Center BB Typography */}
      <text
        x="24"
        y="24.5"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontSize="14.5"
        fontWeight="800"
        letterSpacing="0.8"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        BB
      </text>
    </svg>
  );
};
