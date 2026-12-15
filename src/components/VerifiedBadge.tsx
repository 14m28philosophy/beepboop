import React, { useId } from 'react';

interface VerifiedBadgeProps {
  size?: number;
  variant?: 'verified' | 'ai' | 'app' | 'alien';
  className?: string;
}

/**
 * Meta-style scalloped verified badge.
 * - "verified": green badge with a crisp white checkmark for verified leaders & BeepBoop
 * - "ai": purple badge matching the app theme with "AI" text inside for @MrBot
 * - "app": purple badge with the BeepBoop icon inside instead of a checkmark for Online E-Card subscribers
 * - "alien": dark holographic obsidian/teal-violet rosette with miniature alien icon inside for Alien Mode
 */
export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  size = 16,
  variant = 'verified',
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const isAi = variant === 'ai';
  const isApp = variant === 'app';
  const isAlien = variant === 'alien';
  const isPurple = isAi || isApp;
  const gradId = isAlien
    ? `ucs-verified-alien-${safeId}`
    : isPurple
      ? `ucs-verified-purple-${safeId}`
      : `ucs-verified-green-${safeId}`;
  const rimGradId = `ucs-verified-alien-rim-${safeId}`;
  const label = isAlien
    ? 'Verified Alien Mode'
    : isAi
      ? 'Verified AI'
      : isApp
        ? 'BeepBoop E-Card Verified'
        : 'Verified';

  // BeepBoop twin speech-bubble "B" monogram path (48x48 space)
  const beepBoopMonogramPath =
    'M 14.5 15.5 C 14.5 13.29 16.29 11.5 18.5 11.5 H 25.5 C 29.6 11.5 32.5 14.1 32.5 17.4 C 32.5 19.9 31.1 21.8 28.9 22.8 C 32.1 23.6 34.5 26.1 34.5 29.4 C 34.5 33.4 31.3 36.2 26.8 36.2 H 18.8 L 13.9 38.0 C 13.4 38.2 12.9 37.7 13.1 37.2 L 14.5 33.2 V 15.5 Z ' +
    'M 23.5 14.7 A 2.7 2.7 0 1 0 23.5 20.1 A 2.7 2.7 0 1 0 23.5 14.7 Z ' +
    'M 23.0 26.9 H 25.6 A 2.6 2.6 0 0 1 25.6 32.1 H 23.0 A 2.6 2.6 0 0 1 23.0 26.9 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={label}
      className={`shrink-0 inline-block select-none ${className}`}
    >
      <title>{label}</title>
      <defs>
        {isAlien ? (
          <>
            <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1B0D36" />
              <stop offset="50%" stopColor="#3B1A72" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C084FC" />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#F472B6" />
            </linearGradient>
          </>
        ) : isPurple ? (
          <linearGradient id={gradId} x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#5B21B6" />
          </linearGradient>
        ) : (
          <linearGradient id={gradId} x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
        )}
      </defs>

      {/* Symmetric 12-petal scalloped starburst rosette centered at (12, 12) */}
      <path
        d="M9.75 3.6Q12 0.3 14.25 3.6Q17.85 1.87 18.15 5.85Q22.13 6.15 20.4 9.75Q23.7 12 20.4 14.25Q22.13 17.85 18.15 18.15Q17.85 22.13 14.25 20.4Q12 23.7 9.75 20.4Q6.15 22.13 5.85 18.15Q1.87 17.85 3.6 14.25Q0.3 12 3.6 9.75Q1.87 6.15 5.85 5.85Q6.15 1.87 9.75 3.6Z"
        fill={`url(#${gradId})`}
        stroke={isAlien ? `url(#${rimGradId})` : undefined}
        strokeWidth={isAlien ? 0.9 : undefined}
      />

      {isAlien ? (
        <g aria-hidden="true">
          {/* Miniature alien silhouette head + slanted holographic eyes */}
          <path
            d="M12 6.6C9.3 6.6 7.5 8.5 7.5 11.1C7.5 13.85 9.65 16.95 12 16.95C14.35 16.95 16.5 13.85 16.5 11.1C16.5 8.5 14.7 6.6 12 6.6Z"
            fill="#E9D5FF"
          />
          <ellipse cx="10.1" cy="11.4" rx="1.25" ry="0.85" transform="rotate(24 10.1 11.4)" fill="#120726" />
          <ellipse cx="13.9" cy="11.4" rx="1.25" ry="0.85" transform="rotate(-24 13.9 11.4)" fill="#120726" />
          <circle cx="9.75" cy="11.05" r="0.28" fill="#A5F3FC" />
          <circle cx="13.55" cy="11.05" r="0.28" fill="#A5F3FC" />
          <path d="M10.95 14.25Q12 14.95 13.05 14.25" stroke="#120726" strokeWidth="0.85" strokeLinecap="round" />
        </g>
      ) : isAi ? (
        <g
          stroke="#FFFFFF"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Crisp vector 'A' + 'I' centered symmetrically at (12, 12) */}
          <path d="M6.9 15.3L9.2 8.7L11.5 15.3" />
          <path d="M7.75 13.2H10.65" />
          <path d="M14.1 8.7H17.1" />
          <path d="M15.6 8.7V15.3" />
          <path d="M14.1 15.3H17.1" />
        </g>
      ) : isApp ? (
        <g transform="translate(1.0, 1.45) scale(0.44)">
          <path
            d="M 34.4 10.6 C 36.4 11.0 37.6 12.2 38.0 14.2"
            stroke="#F3E8FF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={beepBoopMonogramPath}
            fill="#FFFFFF"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </g>
      ) : (
        <path
          d="M8.4 12.3L10.95 14.85L16.1 9.4"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
