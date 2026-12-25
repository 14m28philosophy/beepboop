import React, { useId, useMemo } from 'react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { formatOrbitText, parseStatusTokens } from '../utils/statusTokenParser';
import {
  buildEiffelSparkleRing,
  buildSnakeOrbitPathD,
  resolveNoteColorSpec,
  resolveNoteFontSpec,
  stripNoteEmojis,
} from '../utils/noteStyles';

interface NoteOrbitAvatarProps {
  name: string;
  avatarColor?: string;
  avatarUrl?: string;
  note: string;
  size?: 'sm' | 'md';
  isOnline?: boolean;
  isInCall?: boolean;
  dotBorderClass?: string;
  fontStyle?: string;
  textColor?: string;
  topRightBadge?: React.ReactNode;
  bottomRightBadge?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export const NoteOrbitAvatar: React.FC<NoteOrbitAvatarProps> = ({
  name,
  avatarColor = 'purple',
  avatarUrl,
  note,
  size = 'md',
  isOnline = false,
  isInCall = false,
  dotBorderClass = 'border-[#EAE2FB] dark:border-[#251742]',
  fontStyle = 'sans',
  textColor = 'gold',
  topRightBadge,
  bottomRightBadge,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `noteGrad-${uid}`;
  const pathId = `noteOrbitPath-${uid}`;

  const isSm = size === 'sm';
  const wrapperClass = isSm
    ? 'relative w-12 h-12 -mx-2 -my-1.5 flex items-center justify-center shrink-0'
    : 'relative w-[54px] h-[54px] -my-1.5 -ml-1 flex items-center justify-center shrink-0';
  const avatarClass = isSm ? 'w-[26px] h-[26px] text-[10px]' : 'w-7 h-7 text-xs';
  const viewBoxSize = isSm ? 52 : 56;
  const center = viewBoxSize / 2;
  const radius = isSm ? 19.5 : 21.5;

  const colorSpec = resolveNoteColorSpec(textColor);
  const fontSpec = resolveNoteFontSpec(fontStyle);

  const isSnakeCrawl = fontSpec.id === 'neon_glow';
  const isEiffelGlitter = fontSpec.id === 'shimmer_wave';

  const pathD = useMemo(() => {
    if (isSnakeCrawl) {
      return buildSnakeOrbitPathD(center, center, radius, isSm ? 2.3 : 2.6, 6, 3);
    }
    return `M ${center}, ${center} m -${radius}, 0 a ${radius},${radius} 0 1,1 ${
      radius * 2
    },0 a ${radius},${radius} 0 1,1 -${radius * 2},0`;
  }, [center, radius, isSnakeCrawl, isSm]);

  const eiffelSparkles = useMemo(() => {
    if (!isEiffelGlitter) return [];
    return buildEiffelSparkleRing(center, radius, isSm ? 0.56 : 0.64);
  }, [center, radius, isEiffelGlitter, isSm]);

  const isScriptFont = fontSpec.id === 'script' || isEiffelGlitter;
  const fontSizePx = isSm
    ? isScriptFont
      ? '5.9px'
      : '4.9px'
    : isScriptFont
      ? '6.6px'
      : '5.5px';

  const cleanNote = stripNoteEmojis(note);
  const tokens = parseStatusTokens(formatOrbitText(cleanNote, 18));

  const useSvgGradient = Boolean(colorSpec.isGradient && colorSpec.stops?.length) || isEiffelGlitter;

  // Snake Crawl smoothly glides along its closed Bezier S-wave via GPU transform rotation
  // while Eiffel Glitter orbits continuously around the avatar with periodic Eiffel sparkle bursts.
  const spinClass = isSnakeCrawl
    ? 'note-orbit-spin-snake'
    : isEiffelGlitter
      ? 'note-orbit-spin-eiffel'
      : 'note-orbit-spin';

  const textFxClass = isSnakeCrawl
    ? 'note-snake-crawl-fx'
    : isEiffelGlitter
      ? 'note-eiffel-text-fx'
      : '';

  const gradientStops =
    colorSpec.isGradient && colorSpec.stops?.length
      ? colorSpec.stops
      : [
          { offset: '0%', color: colorSpec.previewSolid },
          { offset: '35%', color: colorSpec.previewSolid },
          { offset: '50%', color: '#FFFDF0' },
          { offset: '65%', color: colorSpec.previewSolid },
          { offset: '100%', color: colorSpec.previewSolid },
        ];

  const innerContent = (
    <>
      <div className={`absolute inset-0 pointer-events-none ${spinClass}`}>
        <svg
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              {gradientStops.map((s, idx) => (
                <stop key={idx} offset={s.offset} stopColor={s.color} />
              ))}
            </linearGradient>
            <path id={pathId} d={pathD} />
          </defs>
          <text
            className={textFxClass}
            style={{
              fontSize: fontSizePx,
              fontFamily: fontSpec.fontFamily,
              fontWeight: fontSpec.fontWeight || '800',
              letterSpacing: fontSpec.letterSpacing || '0.06em',
              textTransform: fontSpec.textTransform || 'none',
            }}
          >
            <textPath href={`#${pathId}`} startOffset="0%">
              {isSnakeCrawl && (
                <animate
                  attributeName="startOffset"
                  from="0%"
                  to="33.3333%"
                  dur="7.5s"
                  repeatCount="indefinite"
                />
              )}
              {tokens.map((tok, idx) => (
                <tspan
                  key={idx}
                  fill={useSvgGradient ? `url(#${gradId})` : colorSpec.hex}
                >
                  {tok.value}
                </tspan>
              ))}
            </textPath>
          </text>

          {/* Eiffel Tower Sparkling Diamond Stars & Glitter Dots */}
          {isEiffelGlitter && eiffelSparkles.length > 0 && (
            <g className="note-eiffel-envelope">
              {eiffelSparkles.map((sp, idx) =>
                sp.isStar ? (
                  <path
                    key={idx}
                    d={`M ${sp.cx} ${sp.cy - sp.size} L ${sp.cx + sp.size * 0.3} ${sp.cy - sp.size * 0.3} L ${sp.cx + sp.size} ${sp.cy} L ${sp.cx + sp.size * 0.3} ${sp.cy + sp.size * 0.3} L ${sp.cx} ${sp.cy + sp.size} L ${sp.cx - sp.size * 0.3} ${sp.cy + sp.size * 0.3} L ${sp.cx - sp.size} ${sp.cy} L ${sp.cx - sp.size * 0.3} ${sp.cy - sp.size * 0.3} Z`}
                    fill={idx % 4 === 0 ? '#FEF08A' : '#FFFFFF'}
                    className="note-eiffel-star"
                    style={{ animationDelay: sp.delay, animationDuration: sp.dur }}
                  />
                ) : (
                  <circle
                    key={idx}
                    cx={sp.cx}
                    cy={sp.cy}
                    r={sp.size * 0.55}
                    fill="#FFFFFF"
                    className="note-eiffel-dot"
                    style={{ animationDelay: sp.delay, animationDuration: sp.dur }}
                  />
                )
              )}
            </g>
          )}
        </svg>
      </div>

      <div className="relative z-10 flex items-center justify-center">
        <div
          className={`${avatarClass} rounded-full overflow-hidden ${getAvatarColorClass(
            avatarColor as 'purple'
          )} ring-1 ring-purple-500/80 dark:ring-purple-400/90 shadow-[0_0_10px_rgba(168,85,247,0.38)] font-semibold flex items-center justify-center text-white relative transition-transform duration-200 group-hover/noteAvatar:scale-105`}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            getFirstLetter(name)
          )}
        </div>

        {topRightBadge && (
          <span className="absolute -top-1.5 -right-1.5 z-30 pointer-events-none flex items-center justify-center">
            {topRightBadge}
          </span>
        )}

        {bottomRightBadge && (
          <span className="absolute -bottom-1.5 -right-1.5 z-30 pointer-events-none flex items-center justify-center">
            {bottomRightBadge}
          </span>
        )}
      </div>

      {isOnline && (
        <span
          title={isInCall ? 'In voice call' : 'Online'}
          className={`absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border-2 ${dotBorderClass} z-20 ${
            isInCall ? 'bg-purple-400' : 'bg-emerald-500'
          }`}
        />
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={`Note: "${cleanNote || note}" (Click to view)`}
        aria-label={`View ${name}'s note: ${cleanNote || note}`}
        className={`${wrapperClass} cursor-pointer group/noteAvatar rounded-full focus:outline-none`}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div title={`Note: "${cleanNote || note}"`} className={`${wrapperClass} group/noteAvatar`}>
      {innerContent}
    </div>
  );
};
