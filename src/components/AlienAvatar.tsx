import React, { useId } from 'react';

interface AlienAvatarProps {
  size?: number;
  className?: string;
}

/**
 * Animated iridescent holographic Alien icon ("👽") with zero circular background.
 * Features a flowing cyan-teal-indigo-violet-magenta holographic face surface,
 * 3D specular sheen, and crisp dark void eyes for high clarity across light & dark headers.
 */
export const AlienAvatar: React.FC<AlienAvatarProps> = ({
  size = 24,
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const holoFaceGradId = `alien-holo-face-${safeId}`;
  const depthShadeId = `alien-holo-depth-${safeId}`;
  const rimGradId = `alien-holo-rim-${safeId}`;
  const sheenGradId = `alien-holo-sheen-${safeId}`;
  const eyeRimGradId = `alien-holo-eyerim-${safeId}`;
  const headClipId = `alien-holo-clip-${safeId}`;

  const alienHeadPath =
    'M16 3.2C9.2 3.2 5.2 7.8 5.2 13.7C5.2 18.6 8.3 23.2 11.4 26.3C13.0 27.9 14.5 28.8 16 28.8C17.5 28.8 19.0 27.9 20.6 26.3C23.7 23.2 26.8 18.6 26.8 13.7C26.8 7.8 22.8 3.2 16 3.2Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Alien Mode"
      className={`alien-holo-glyph shrink-0 select-none ${className}`}
    >
      <defs>
        {/* Flowing luminous purple-violet holographic prism gradient across the alien face */}
        <linearGradient
          id={holoFaceGradId}
          x1="-12"
          y1="2"
          x2="44"
          y2="30"
          gradientUnits="userSpaceOnUse"
          spreadMethod="reflect"
        >
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="22%" stopColor="#6366F1" />
          <stop offset="44%" stopColor="#38BDF8" />
          <stop offset="66%" stopColor="#C084FC" />
          <stop offset="86%" stopColor="#E879F9" />
          <stop offset="100%" stopColor="#7C3AED" />
          <animateTransform
            attributeName="gradientTransform"
            type="translate"
            values="-18 0; 18 0; -18 0"
            dur="5.2s"
            repeatCount="indefinite"
          />
        </linearGradient>

        {/* Subtle 3D volumetric shading so the holographic foil feels sculpted */}
        <radialGradient
          id={depthShadeId}
          cx="13.5"
          cy="10"
          r="18"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#DDD6FE" stopOpacity="0.1" />
          <stop offset="82%" stopColor="#2E1065" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#14072B" stopOpacity="0.42" />
        </radialGradient>

        {/* Crisp holographic border rim */}
        <linearGradient
          id={rimGradId}
          x1="4"
          y1="3"
          x2="28"
          y2="29"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="45%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#F5D0FE" />
        </linearGradient>

        {/* Sweeping prismatic light reflection */}
        <linearGradient
          id={sheenGradId}
          x1="0"
          y1="0"
          x2="32"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="40%" stopColor="#DDD6FE" stopOpacity="0.3" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.54" />
          <stop offset="60%" stopColor="#A5F3FC" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        {/* Luminous eye contour glow */}
        <linearGradient
          id={eyeRimGradId}
          x1="7"
          y1="12"
          x2="25"
          y2="20"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="50%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#F5D0FE" />
        </linearGradient>

        <clipPath id={headClipId}>
          <path d={alienHeadPath} />
        </clipPath>
      </defs>

      {/* Vibrant animated holographic alien face */}
      <path
        d={alienHeadPath}
        fill={`url(#${holoFaceGradId})`}
      />

      {/* Clipped 3D volumetric glass shading + moving holographic light sheen */}
      <g clipPath={`url(#${headClipId})`}>
        <path d={alienHeadPath} fill={`url(#${depthShadeId})`} />
        <ellipse
          cx="13"
          cy="7.5"
          rx="6.2"
          ry="2.8"
          fill="#FFFFFF"
          fillOpacity="0.26"
        />
        <rect
          x="-28"
          y="-4"
          width="30"
          height="40"
          fill={`url(#${sheenGradId})`}
          transform="rotate(20 16 16)"
          className="alien-holo-svg-sheen"
        />
      </g>

      {/* Crisp holographic outline */}
      <path
        d={alienHeadPath}
        stroke={`url(#${rimGradId})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Expressive glossy void-black almond eyes with bright starlight catchlights */}
      <ellipse
        cx="11.15"
        cy="15.3"
        rx="3.05"
        ry="2.05"
        transform="rotate(28 11.15 15.3)"
        fill="#0D061F"
        stroke={`url(#${eyeRimGradId})`}
        strokeOpacity="0.65"
        strokeWidth="0.65"
      />
      <ellipse
        cx="20.85"
        cy="15.3"
        rx="3.05"
        ry="2.05"
        transform="rotate(-28 20.85 15.3)"
        fill="#0D061F"
        stroke={`url(#${eyeRimGradId})`}
        strokeOpacity="0.65"
        strokeWidth="0.65"
      />
      <circle cx="10.1" cy="14.45" r="0.78" fill="#F5F3FF" />
      <circle cx="19.8" cy="14.45" r="0.78" fill="#F5F3FF" />
      <circle cx="12.15" cy="15.95" r="0.38" fill="#E879F9" />
      <circle cx="21.85" cy="15.95" r="0.38" fill="#E879F9" />

      {/* Clean subtle alien smile */}
      <path
        d="M13.6 22.9Q16 24.3 18.4 22.9"
        stroke="#0B1228"
        strokeOpacity="0.78"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
};
