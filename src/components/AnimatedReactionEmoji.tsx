import React, { useEffect, useState } from 'react';
import { getPlushEmojiAsset, getReactionVisualSpec } from '../utils/animatedReactions';
import { PLUSH_EMOJI_DATA_URIS } from '../utils/plushEmojiDataUris';

interface AnimatedReactionEmojiProps {
  emoji: string;
  sizeClass?: string;
}

function resolvePlushPixelSize(sizeClass: string): number {
  if (sizeClass.includes('text-2xl')) return 34;
  if (sizeClass.includes('text-xl')) return 28;
  if (sizeClass.includes('text-lg')) return 24;
  if (sizeClass.includes('text-base')) return 22;
  if (sizeClass.includes('14px')) return 14;
  if (sizeClass.includes('text-sm')) return 18;
  if (sizeClass.includes('text-xs') || sizeClass.includes('16px')) return 16;
  return 20;
}

export const AnimatedReactionEmoji: React.FC<AnimatedReactionEmojiProps> = ({
  emoji,
  sizeClass = 'text-sm',
}) => {
  const plushAsset = getPlushEmojiAsset(emoji);
  const spec = getReactionVisualSpec(emoji);
  const [fallbackStage, setFallbackStage] = useState<'data' | 'static' | 'text'>('data');

  const isRedHeartCopy = plushAsset?.peClass === 'pe-2764';
  const isThreeStarsTrio = plushAsset?.peClass === 'pe-2728';

  // Smart conversions requested for Emoji Studio:
  // - pe-2764 (Red Heart) uses a red-converted copy of pe-1f9e1 (Orange Heart) with identical motion
  // - pe-2728 (Three Stars) uses 3 small spinning copies of pe-1f31f (Single Star) at staggered timings
  const effectivePeClass = isRedHeartCopy
    ? 'pe-1f9e1'
    : isThreeStarsTrio
      ? 'pe-1f31f'
      : plushAsset?.peClass;
  const effectiveStaticSrc = isRedHeartCopy
    ? '/assets/plush-emojis/pe-1f9e1.webp'
    : isThreeStarsTrio
      ? '/assets/plush-emojis/pe-1f31f.webp'
      : plushAsset?.src;

  const dataUriSrc = effectivePeClass ? PLUSH_EMOJI_DATA_URIS[effectivePeClass] || null : null;
  const resolvedSrc =
    !plushAsset || fallbackStage === 'text'
      ? null
      : fallbackStage === 'data' && dataUriSrc
        ? dataUriSrc
        : effectiveStaticSrc || null;

  useEffect(() => {
    setFallbackStage('data');
  }, [plushAsset?.peClass]);

  if (plushAsset && resolvedSrc && fallbackStage !== 'text') {
    const px = resolvePlushPixelSize(sizeClass);

    if (isThreeStarsTrio) {
      const topLeftSize = Math.max(7, Math.round(px * 0.46));
      const bottomLeftSize = Math.max(6, Math.round(px * 0.38));
      const midRightSize = Math.max(8, Math.round(px * 0.56));

      return (
        <span
          aria-hidden="true"
          style={{ width: px, height: px }}
          className="relative inline-block shrink-0 select-none pointer-events-none"
        >
          {/* Top-left small spinning star */}
          <img
            src={resolvedSrc}
            alt=""
            width={topLeftSize}
            height={topLeftSize}
            draggable={false}
            onError={() => {
              if (
                fallbackStage === 'data' &&
                effectiveStaticSrc &&
                resolvedSrc !== effectiveStaticSrc
              ) {
                setFallbackStage('static');
              } else {
                setFallbackStage('text');
              }
            }}
            style={{
              width: topLeftSize,
              height: topLeftSize,
              position: 'absolute',
              top: '3%',
              left: '4%',
              animationDuration: '2.35s',
              animationDelay: '0s',
            }}
            className="pe pe-1f31f"
          />
          {/* Bottom-left small spinning star */}
          <img
            src={resolvedSrc}
            alt=""
            width={bottomLeftSize}
            height={bottomLeftSize}
            draggable={false}
            style={{
              width: bottomLeftSize,
              height: bottomLeftSize,
              position: 'absolute',
              bottom: '3%',
              left: '11%',
              animationDuration: '3.15s',
              animationDelay: '-1.05s',
            }}
            className="pe pe-1f31f"
          />
          {/* Middle-right spinning star */}
          <img
            src={resolvedSrc}
            alt={emoji}
            width={midRightSize}
            height={midRightSize}
            draggable={false}
            style={{
              width: midRightSize,
              height: midRightSize,
              position: 'absolute',
              top: '22%',
              right: '2%',
              animationDuration: '2.65s',
              animationDelay: '-1.75s',
            }}
            className="pe pe-1f31f"
          />
        </span>
      );
    }

    return (
      <span
        aria-hidden="true"
        style={{ width: px, height: px }}
        className={`relative inline-flex items-center justify-center shrink-0 select-none pointer-events-none ${
          plushAsset.hasSparkleOverlay ? 'pe-sparkle-host' : ''
        }`}
      >
        <img
          src={resolvedSrc}
          alt={emoji}
          width={px}
          height={px}
          draggable={false}
          onError={() => {
            if (
              fallbackStage === 'data' &&
              effectiveStaticSrc &&
              resolvedSrc !== effectiveStaticSrc
            ) {
              setFallbackStage('static');
            } else {
              setFallbackStage('text');
            }
          }}
          style={{
            width: px,
            height: px,
            ...(isRedHeartCopy
              ? { filter: 'hue-rotate(-24deg) saturate(1.48) brightness(0.92)' }
              : {}),
          }}
          className={`pe ${effectivePeClass}`}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`rxn-emoji-anim ${spec.animClass} ${sizeClass} leading-none select-none pointer-events-none inline-flex items-center justify-center`}
    >
      {emoji}
    </span>
  );
};
