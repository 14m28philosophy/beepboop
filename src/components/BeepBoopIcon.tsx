import React, { useId } from 'react';

interface BeepBoopIconProps {
  size?: number;
  variant?: 'emblem' | 'plain' | 'brand' | 'reaction';
  className?: string;
}

/**
 * Modern BeepBoop vector brand mark.
 * - "emblem": Luminous violet squircle badge with twin speech-bubble "B" monogram & voice pulse
 * - "brand": Background-less twin speech-bubble "B" monogram in the signature purple gradient
 * - "plain": Pure currentColor twin speech-bubble "B" monogram for monochrome/inline alerts
 * - "reaction": Custom BeepBoop Reaction Studio emblem with plush smile speech-bubble & spark
 */
export const BeepBoopIcon: React.FC<BeepBoopIconProps> = ({
  size = 34,
  variant = 'emblem',
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const bgGradId = `bb-bg-${safeId}`;
  const sheenGradId = `bb-sheen-${safeId}`;

  // Twin speech-bubble "B" monogram path (evenodd cutouts: upper "beep" dot + lower "boop" capsule)
  const monogramPath =
    'M 14.5 15.5 C 14.5 13.29 16.29 11.5 18.5 11.5 H 25.5 C 29.6 11.5 32.5 14.1 32.5 17.4 C 32.5 19.9 31.1 21.8 28.9 22.8 C 32.1 23.6 34.5 26.1 34.5 29.4 C 34.5 33.4 31.3 36.2 26.8 36.2 H 18.8 L 13.9 38.0 C 13.4 38.2 12.9 37.7 13.1 37.2 L 14.5 33.2 V 15.5 Z ' +
    'M 23.5 14.7 A 2.7 2.7 0 1 0 23.5 20.1 A 2.7 2.7 0 1 0 23.5 14.7 Z ' +
    'M 23.0 26.9 H 25.6 A 2.6 2.6 0 0 1 25.6 32.1 H 23.0 A 2.6 2.6 0 0 1 23.0 26.9 Z';

  if (variant === 'reaction') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="BeepBoop Reaction Studio"
        className={`shrink-0 bg-transparent select-none drop-shadow-[0_3px_8px_rgba(109,40,217,0.3)] ${className}`}
      >
        <defs>
          <linearGradient
            id={bgGradId}
            x1="4"
            y1="4"
            x2="44"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="42" height="42" rx="13" fill={`url(#${bgGradId})`} />
        <rect
          x="3.6"
          y="3.6"
          width="40.8"
          height="40.8"
          rx="12.4"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
        {/* Speech-bubble reaction face */}
        <path
          d="M12.5 22.5C12.5 16.4 17.6 11.8 24 11.8C30.4 11.8 35.5 16.4 35.5 22.5C35.5 28.6 30.4 33.2 24 33.2H18.4L13.1 36.2C12.4 36.6 11.6 35.9 11.9 35.1L13.5 30.5C12.8 28.1 12.5 25.4 12.5 22.5Z"
          fill="#FFFFFF"
        />
        {/* Plush joyful eyes & curved smile */}
        <circle cx="19.6" cy="21" r="1.85" fill="#5B21B6" />
        <circle cx="28.4" cy="21" r="1.85" fill="#5B21B6" />
        <path
          d="M19.2 25.4C20.5 27.6 22.1 28.5 24 28.5C25.9 28.5 27.5 27.6 28.8 25.4"
          stroke="#5B21B6"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Little acoustic voice spark */}
        <path
          d="M34.5 9.8C36.6 10.3 37.9 11.6 38.4 13.7"
          stroke="#F5D0FE"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === 'brand') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="BeepBoop"
        className={`shrink-0 bg-transparent select-none ${className}`}
      >
        <defs>
          <linearGradient
            id={bgGradId}
            x1="12"
            y1="10"
            x2="38"
            y2="40"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#9333EA" />
            <stop offset="52%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#431886" />
          </linearGradient>
        </defs>
        <path
          d={monogramPath}
          fill={`url(#${bgGradId})`}
          fillRule="evenodd"
          clipRule="evenodd"
        />
        <path
          d="M 34.2 10.6 C 36.3 11.0 37.5 12.2 37.9 14.3"
          stroke={`url(#${bgGradId})`}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === 'plain') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="BeepBoop"
        className={`shrink-0 bg-transparent select-none ${className}`}
      >
        <path
          d={monogramPath}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
        <path
          d="M 34.2 10.6 C 36.3 11.0 37.5 12.2 37.9 14.3"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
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
      aria-label="BeepBoop icon"
      className={`shrink-0 bg-transparent select-none drop-shadow-[0_4px_10px_rgba(91,33,182,0.28)] ${className}`}
    >
      <defs>
        <linearGradient
          id={bgGradId}
          x1="5"
          y1="3"
          x2="43"
          y2="45"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#9333EA" />
          <stop offset="52%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#431886" />
        </linearGradient>
        <linearGradient
          id={sheenGradId}
          x1="8"
          y1="3"
          x2="38"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* Rounded Squircle App Tile */}
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="13"
        fill={`url(#${bgGradId})`}
      />

      {/* Crisp Glass Rim Highlight */}
      <rect
        x="3.6"
        y="3.6"
        width="40.8"
        height="40.8"
        rx="12.4"
        stroke={`url(#${sheenGradId})`}
        strokeWidth="1.2"
      />

      {/* Acoustic Voice Spark */}
      <path
        d="M 34.4 10.6 C 36.4 11.0 37.6 12.2 38.0 14.2"
        stroke="#E9D5FF"
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Twin Speech-Bubble "B" Monogram */}
      <path
        d={monogramPath}
        fill="#FFFFFF"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
};
