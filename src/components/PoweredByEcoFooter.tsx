import React from 'react';

interface PoweredByEcoFooterProps {
  className?: string;
  tone?: 'auto' | 'on-dark' | 'on-light' | 'mono-dark';
  style?: React.CSSProperties;
}

export const EcoMonochromeLogo: React.FC<{ className?: string }> = ({
  className = 'h-4 w-auto',
}) => (
  <svg
    viewBox="0 0 120 72"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Left numerals "14" */}
    <text
      x="18"
      y="41"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
      fontWeight="700"
      fontSize="23"
      letterSpacing="-0.5"
    >
      14
    </text>

    {/* Center faceted isometric cube nestled inside M */}
    <polygon points="60,5 70,11 60,17 50,11" fill="currentColor" fillOpacity="0.62" />
    <polygon points="50,12.5 59.2,18 59.2,29 50,19" fill="currentColor" fillOpacity="0.95" />
    <polygon points="70,12.5 60.8,18 60.8,29 70,19" fill="currentColor" fillOpacity="0.48" />

    {/* Center sharp geometric M */}
    <polygon
      points="38,14 44.5,14 60,38.5 75.5,14 82,14 60,49"
      fill="currentColor"
    />
    <polygon points="38,21.5 45,32.5 45,51 38,51" fill="currentColor" />
    <polygon points="82,21.5 75,32.5 75,51 82,51" fill="currentColor" />

    {/* Right numerals "28" */}
    <text
      x="102"
      y="41"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
      fontWeight="700"
      fontSize="23"
      letterSpacing="-0.5"
    >
      28
    </text>

    {/* "ECO" subtitle centered under M */}
    <text
      x="60"
      y="67"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
      fontWeight="600"
      fontSize="12.5"
      letterSpacing="2.4"
    >
      ECO
    </text>
  </svg>
);

export const PoweredByEcoFooter: React.FC<PoweredByEcoFooterProps> = ({
  className = '',
  tone = 'auto',
  style,
}) => {
  const toneClass =
    tone === 'mono-dark'
      ? 'text-white/80'
      : tone === 'on-dark'
        ? 'text-purple-200/60'
        : tone === 'on-light'
          ? 'text-neutral-700/70'
          : 'text-neutral-700/70 dark:text-neutral-300/60';

  return (
    <footer
      aria-label="Powered by 14M28 ECO"
      style={style}
      className={`w-full bg-transparent flex items-center justify-center gap-1 py-0.5 px-3 ${toneClass} select-none pointer-events-none shrink-0 ${className}`}
    >
      <span className="text-[9px] font-medium tracking-wide leading-none">
        powered by 14M28 ECO
      </span>
      <EcoMonochromeLogo className="h-[11.5px] w-auto shrink-0" />
    </footer>
  );
};
