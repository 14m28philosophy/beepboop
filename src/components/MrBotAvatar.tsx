import React, { useId } from 'react';

interface MrBotAvatarProps {
  size?: number;
  className?: string;
}

/**
 * Polished purple-themed profile avatar for @MrBot.
 */
export const MrBotAvatar: React.FC<MrBotAvatarProps> = ({
  size = 34,
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const bgGradId = `mrbot-bg-${safeId}`;
  const visorGradId = `mrbot-visor-${safeId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="MrBot profile avatar"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={bgGradId} x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B87CFF" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <linearGradient id={visorGradId} x1="10" y1="15" x2="30" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#26124A" />
          <stop offset="100%" stopColor="#160A2E" />
        </linearGradient>
      </defs>

      {/* Outer circular profile backdrop */}
      <circle cx="20" cy="20" r="19" fill={`url(#${bgGradId})`} />
      <circle
        cx="20"
        cy="20"
        r="18.25"
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />

      {/* Minimalist bot antenna stem & glowing node */}
      <path
        d="M20 7.5V11.2"
        stroke="#F5EEFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="6.8" r="2" fill="#FFFFFF" />

      {/* Sleek rounded bot head */}
      <rect
        x="8.5"
        y="11.5"
        width="23"
        height="17.5"
        rx="7.5"
        fill="#FFFFFF"
        fillOpacity="0.96"
      />

      {/* Dark purple inner visor */}
      <rect
        x="11"
        y="14.3"
        width="18"
        height="11.6"
        rx="5"
        fill={`url(#${visorGradId})`}
      />

      {/* Expressive glowing AI eyes */}
      <rect x="14.2" y="17.9" width="3.4" height="4.4" rx="1.7" fill="#E9D5FF" />
      <rect x="22.4" y="17.9" width="3.4" height="4.4" rx="1.7" fill="#E9D5FF" />
      <circle cx="15.3" cy="19.1" r="0.7" fill="#FFFFFF" />
      <circle cx="23.5" cy="19.1" r="0.7" fill="#FFFFFF" />

      {/* Subtle friendly bot smile curve */}
      <path
        d="M17.4 23.6C18.2 24.3 21.8 24.3 22.6 23.6"
        stroke="#C084FC"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
};
