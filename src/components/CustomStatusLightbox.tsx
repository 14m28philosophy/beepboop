import React, { useId, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { MemberProfile } from '../types/chat';
import { VerifiedBadge } from './VerifiedBadge';
import { formatOrbitText, getActiveMemberNote, parseStatusTokens } from '../utils/statusTokenParser';
import {
  buildEiffelSparkleRing,
  buildSnakeOrbitPathD,
  resolveNoteColorSpec,
  resolveNoteFontSpec,
  stripNoteEmojis,
} from '../utils/noteStyles';

interface CustomStatusLightboxProps {
  member: MemberProfile | null;
  onClose: () => void;
}

export const CustomStatusLightbox: React.FC<CustomStatusLightboxProps> = ({
  member,
  onClose,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `lightboxNoteGrad-${rawUid}`;
  const orbitPathId = `lightboxOrbitPath-${rawUid}`;

  const colorSpec = resolveNoteColorSpec(member?.customStatusColor);
  const fontSpec = resolveNoteFontSpec(member?.customStatusFont);
  const isSnakeCrawl = fontSpec.id === 'neon_glow';
  const isEiffelGlitter = fontSpec.id === 'shimmer_wave';

  const pathD = useMemo(() => {
    if (isSnakeCrawl) {
      return buildSnakeOrbitPathD(160, 160, 125, 11.5, 6, 3);
    }
    return 'M 160, 160 m -125, 0 a 125,125 0 1,1 250,0 a 125,125 0 1,1 -250,0';
  }, [isSnakeCrawl]);

  const eiffelSparkles = useMemo(() => {
    if (!isEiffelGlitter) return [];
    return buildEiffelSparkleRing(160, 125, 2.2);
  }, [isEiffelGlitter]);

  const activeNote = member ? getActiveMemberNote(member) : '';
  const cleanActiveNote = activeNote ? stripNoteEmojis(activeNote) || activeNote : '';
  const orbitFormattedText = cleanActiveNote ? formatOrbitText(cleanActiveNote, 32) : '';
  const statusTokens = orbitFormattedText ? parseStatusTokens(orbitFormattedText) : [];

  const hasCustomColor = Boolean(member?.customStatusColor?.trim());
  const useSvgGradient =
    !hasCustomColor || Boolean(colorSpec.isGradient && colorSpec.stops?.length) || isEiffelGlitter;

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

  const gradientStops = !hasCustomColor
    ? [
        { offset: '0%', color: '#FFFFFF' },
        { offset: '8%', color: '#E2E8F0' },
        { offset: '18%', color: '#F472B6' },
        { offset: '32%', color: '#C084FC' },
        { offset: '48%', color: '#38BDF8' },
        { offset: '64%', color: '#34D399' },
        { offset: '80%', color: '#FACC15' },
        { offset: '92%', color: '#FB923C' },
        { offset: '100%', color: '#FFFFFF' },
      ]
    : colorSpec.isGradient && colorSpec.stops?.length
      ? colorSpec.stops
      : [
          { offset: '0%', color: colorSpec.previewSolid },
          { offset: '35%', color: colorSpec.previewSolid },
          { offset: '50%', color: '#FFFDF0' },
          { offset: '65%', color: colorSpec.previewSolid },
          { offset: '100%', color: colorSpec.previewSolid },
        ];

  return (
    <AnimatePresence>
      {member && activeNote && (
        <motion.div
          key={member.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-4 bg-black/78 select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col items-center text-center max-w-md w-full will-change-transform"
          >
            <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center my-2">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close note preview"
                title="Close note"
                className="absolute -top-2 -right-1 sm:-top-1 sm:right-0 z-30 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-transform duration-150 hover:scale-105 active:scale-95 shadow-xl cursor-pointer flex items-center justify-center"
              >
                <X className="w-5 h-5 stroke-[2.3]" />
              </button>

              <div
                aria-hidden="true"
                className="absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.34)_0%,rgba(99,102,241,0.18)_45%,transparent_72%)] pointer-events-none"
              />

              {/* Rotating Styled Text Ring */}
              <div className={`absolute inset-0 ${spinClass} pointer-events-none`}>
                <svg viewBox="0 0 320 320" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                      {gradientStops.map((s, idx) => (
                        <stop key={idx} offset={s.offset} stopColor={s.color} />
                      ))}
                    </linearGradient>

                    <path id={orbitPathId} d={pathD} />
                  </defs>

                  <text
                    className={textFxClass}
                    style={{
                      fontSize: fontSpec.id === 'script' || isEiffelGlitter ? '17px' : '14.5px',
                      fontFamily: fontSpec.fontFamily,
                      fontWeight: fontSpec.fontWeight || '900',
                      letterSpacing: fontSpec.letterSpacing || '0.08em',
                      textTransform: fontSpec.textTransform || 'none',
                    }}
                  >
                    <textPath href={`#${orbitPathId}`} startOffset="0%">
                    {isSnakeCrawl && (
                      <animate
                        attributeName="startOffset"
                        from="0%"
                        to="33.3333%"
                        dur="8.5s"
                        repeatCount="indefinite"
                      />
                    )}
                    {statusTokens.map((token, index) => (
                      <tspan
                        key={index}
                        fill={useSvgGradient ? `url(#${gradId})` : colorSpec.hex}
                      >
                        {token.value}
                      </tspan>
                    ))}
                  </textPath>
                </text>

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

            {/* Center Large Profile Avatar */}
            <div
              className={`w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden ${getAvatarColorClass(
                member.avatarColor
              )} ring-4 ring-purple-400/80 shadow-[0_0_40px_rgba(168,85,247,0.55)] font-bold text-4xl sm:text-5xl flex items-center justify-center text-white relative z-10`}
            >
              {member.avatarUrl ? (
                <img
                  src={member.avatarUrl}
                  alt={member.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getFirstLetter(member.fullName)
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-2 select-none z-10">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-lg">
              {member.fullName}
            </h2>
            {member.verified && (
              <VerifiedBadge
                variant={member.subscriptionVerified ? 'app' : 'verified'}
                size={22}
              />
            )}
          </div>
        </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
