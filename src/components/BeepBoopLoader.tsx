import React, { useId } from 'react';

interface BeepBoopLoaderProps {
  size?: number;
  label?: string;
  className?: string;
}

/**
 * BeepBoop application loader animation:
 * Pure background-less BeepBoop "B" monogram in signature brand gradient.
 * The acoustic spark line above the "B" smoothly orbits 360° in a circular
 * motion around the monogram, pauses briefly back at its resting spot, and repeats.
 */
export const BeepBoopLoader: React.FC<BeepBoopLoaderProps> = ({
  size = 76,
  label,
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const monogramGradId = `bb-loader-grad-${safeId}`;
  const sparkGradId = `bb-spark-grad-${safeId}`;

  // Twin speech-bubble "B" monogram path (identical to BeepBoopIcon)
  const monogramPath =
    'M 14.5 15.5 C 14.5 13.29 16.29 11.5 18.5 11.5 H 25.5 C 29.6 11.5 32.5 14.1 32.5 17.4 C 32.5 19.9 31.1 21.8 28.9 22.8 C 32.1 23.6 34.5 26.1 34.5 29.4 C 34.5 33.4 31.3 36.2 26.8 36.2 H 18.8 L 13.9 38.0 C 13.4 38.2 12.9 37.7 13.1 37.2 L 14.5 33.2 V 15.5 Z ' +
    'M 23.5 14.7 A 2.7 2.7 0 1 0 23.5 20.1 A 2.7 2.7 0 1 0 23.5 14.7 Z ' +
    'M 23.0 26.9 H 25.6 A 2.6 2.6 0 0 1 25.6 32.1 H 23.0 A 2.6 2.6 0 0 1 23.0 26.9 Z';

  return (
    <div
      role="status"
      aria-label={label || 'Loading BeepBoop'}
      className={`flex flex-col items-center justify-center gap-3 select-none bg-transparent ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible bg-transparent"
      >
        <defs>
          <linearGradient
            id={monogramGradId}
            x1="12"
            y1="10"
            x2="36"
            y2="39"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#9333EA" />
            <stop offset="52%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#431886" />
          </linearGradient>
          <linearGradient
            id={sparkGradId}
            x1="33"
            y1="10"
            x2="39"
            y2="16"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>

        {/* Center: Pure "B" Monogram (No Background Box) */}
        <path
          d={monogramPath}
          fill={`url(#${monogramGradId})`}
          fillRule="evenodd"
          clipRule="evenodd"
        />

        {/* The exact spark line above the B: orbits smoothly around center (24, 24.75), pauses at home, and repeats */}
        <g>
          <path
            d="M 34.2 10.6 C 36.3 11.0 37.5 12.2 37.9 14.3"
            stroke={`url(#${sparkGradId})`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="0 24 24.75; 0 24 24.75; 360 24 24.75; 360 24 24.75"
            keyTimes="0; 0.14; 0.84; 1"
            calcMode="spline"
            keySplines="0 0 1 1; 0.58 0.04 0.32 1; 0 0 1 1"
            dur="2.3s"
            repeatCount="indefinite"
          />
        </g>
      </svg>

      {label && (
        <p className="text-xs font-semibold tracking-tight text-purple-900 dark:text-purple-200 animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
};
