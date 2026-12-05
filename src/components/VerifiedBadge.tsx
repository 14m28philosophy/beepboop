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

      {/* Symmetric 12-petal scalloped starburst rosette centered at (12, 12) */}
      <path
        d="M9.75 3.6Q12 0.3 14.25 3.6Q17.85 1.87 18.15 5.85Q22.13 6.15 20.4 9.75Q23.7 12 20.4 14.25Q22.13 17.85 18.15 18.15Q17.85 22.13 14.25 20.4Q12 23.7 9.75 20.4Q6.15 22.13 5.85 18.15Q1.87 17.85 3.6 14.25Q0.3 12 3.6 9.75Q1.87 6.15 5.85 5.85Q6.15 1.87 9.75 3.6Z"
        fill={`url(#${gradId})`}
      />

      {isAi ? (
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
