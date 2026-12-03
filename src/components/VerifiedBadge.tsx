import React, { useId } from 'react';

interface VerifiedBadgeProps {
  size?: number;
  variant?: 'verified' | 'ai';
  className?: string;
}

/**
 * Meta-style scalloped verified badge.
 * - "verified": green badge with a crisp white checkmark for verified people & BeepBoop
 * - "ai": purple badge matching the app theme with "AI" text inside for @MrBot
 */
export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  size = 16,
  variant = 'verified',
  className = '',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const isAi = variant === 'ai';
  const gradId = isAi ? `ucs-verified-ai-${safeId}` : `ucs-verified-green-${safeId}`;
  const label = isAi ? 'Verified AI' : 'Verified';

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
        {isAi ? (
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

      {/* Scalloped starburst rosette */}
      <path
        d="M12 1.8L14.55 3.38L17.52 3.12L18.78 5.83L21.42 7.22L21.02 10.17L22.48 12.77L20.62 15.1L20.52 18.08L17.68 18.99L16.01 21.45L13.12 20.73L10.37 21.86L8.35 19.68L5.39 19.22L4.85 16.29L2.63 14.3L3.71 11.53L2.95 8.65L5.39 6.95L6.26 4.1L9.24 3.96L12 1.8Z"
        fill={`url(#${gradId})`}
      />

      {isAi ? (
        <text
          x="12"
          y="12.5"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          fontSize="8.8"
          fontWeight="800"
          letterSpacing="0.3"
          fontFamily="Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
        >
          AI
        </text>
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
