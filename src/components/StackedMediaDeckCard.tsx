import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Eye, Film, Images, Play } from 'lucide-react';
import { Attachment } from '../types/chat';
import { formatVideoDuration, useResolvedMediaUrl } from '../utils/localVideoVault';

interface StackedMediaDeckCardProps {
  mediaAttachments: Attachment[];
  senderName: string;
  isOwn: boolean;
  onPreviewMedia: (attachment: Attachment, mediaList?: Attachment[]) => void;
  alignEnd?: boolean;
}

const SingleDeckCardItem: React.FC<{
  attachment: Attachment;
  isActive: boolean;
  offsetIndex: number;
  totalCards: number;
  isHovered: boolean;
  onClick: () => void;
}> = ({
  attachment,
  isActive,
  offsetIndex,
  isHovered,
  onClick,
}) => {
  const isVideo = attachment.kind === 'video';
  const resolvedUrl = useResolvedMediaUrl(attachment);
  const displaySrc = isVideo
    ? attachment.posterDataUrl || resolvedUrl
    : resolvedUrl || attachment.dataUrl;

  // Staggered fan angles and translation offsets matching Instagram DM stack
  const fanConfigs = [
    { rotate: 0, x: 0, y: 0, scale: 1 },
    {
      rotate: isHovered ? -7 : -4.5,
      x: isHovered ? -16 : -10,
      y: isHovered ? -8 : -5,
      scale: 0.96,
    },
    {
      rotate: isHovered ? 8 : 5.5,
      x: isHovered ? 18 : 12,
      y: isHovered ? -12 : -8,
      scale: 0.92,
    },
    {
      rotate: isHovered ? -10 : -7,
      x: isHovered ? -24 : -16,
      y: isHovered ? -16 : -11,
      scale: 0.88,
    },
  ];

  const config = fanConfigs[Math.min(offsetIndex, fanConfigs.length - 1)];
  const zIndex = 30 - offsetIndex * 5;

  return (
    <motion.div
      animate={{
        rotate: config.rotate,
        x: config.x,
        y: config.y,
        scale: config.scale,
      }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      style={{ zIndex }}
      onClick={onClick}
      className="absolute inset-0 cursor-pointer select-none origin-bottom"
    >
      <div className="w-full h-full rounded-3xl overflow-hidden border-2 border-white/45 dark:border-purple-300/35 bg-[#170C2D] shadow-[0_12px_36px_-8px_rgba(91,33,182,0.38)] relative group">
        {displaySrc ? (
          <img
            src={displaySrc}
            alt={attachment.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover pointer-events-none transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#241348] via-[#351D68] to-[#1A0D36] flex flex-col items-center justify-center text-white/80 p-4">
            {isVideo ? <Film className="w-10 h-10 mb-1" /> : <Images className="w-10 h-10 mb-1" />}
            <span className="text-xs font-semibold truncate max-w-[85%]">{attachment.name}</span>
          </div>
        )}

        {/* Video overlay with Play icon & duration */}
        {isVideo && (
          <div className="absolute inset-0 bg-black/25 flex items-center justify-center pointer-events-none">
            <span className="w-11 h-11 rounded-full bg-purple-700/85 text-white flex items-center justify-center shadow-lg backdrop-blur-xs">
              <Play className="w-5 h-5 fill-white translate-x-0.5" />
            </span>
            {attachment.durationSec && (
              <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-black/65 text-white text-[10px] font-mono font-bold tabular-nums">
                {formatVideoDuration(attachment.durationSec)}
              </span>
            )}
          </div>
        )}

        {/* Subtle glass gloss highlight overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-white/10 pointer-events-none" />

        {/* Active front card badge */}
        {isActive && (
          <div className="absolute top-2.5 right-2.5 opacity-90 group-hover:opacity-100 transition-opacity">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold shadow-md">
              <Eye className="w-3 h-3" />
              <span>Slideshow</span>
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export const StackedMediaDeckCard: React.FC<StackedMediaDeckCardProps> = ({
  mediaAttachments,
  senderName,
  isOwn,
  onPreviewMedia,
  alignEnd = false,
}) => {
  const [frontIndex, setFrontIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const totalCount = mediaAttachments.length;
  if (totalCount === 0) return null;

  // Determine media kind label
  const allImages = mediaAttachments.every((a) => a.kind === 'image');
  const allVideos = mediaAttachments.every((a) => a.kind === 'video');
  const mediaLabel = allImages
    ? `${totalCount} ${totalCount === 1 ? 'photo' : 'photos'}`
    : allVideos
      ? `${totalCount} ${totalCount === 1 ? 'video' : 'videos'}`
      : `${totalCount} items`;

  // Header caption: "You sent 6 photos" or "[Name] sent 6 photos"
  const headerCaption = isOwn ? `You sent ${mediaLabel}` : `${senderName} sent ${mediaLabel}`;

  // Visible cards to display in the fan stack (front card + up to 3 behind)
  const visibleCardIndices: number[] = [];
  const maxVisible = Math.min(4, totalCount);
  for (let i = 0; i < maxVisible; i++) {
    visibleCardIndices.push((frontIndex + i) % totalCount);
  }

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFrontIndex((prev) => (prev + 1) % totalCount);
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFrontIndex((prev) => (prev - 1 + totalCount) % totalCount);
  };

  const handleOpenDeck = () => {
    const currentAtt = mediaAttachments[frontIndex] || mediaAttachments[0];
    onPreviewMedia(currentAtt, mediaAttachments);
  };

  return (
    <div
      className={`flex flex-col ${alignEnd ? 'items-end' : 'items-start'} max-w-full my-1`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Top Header matching Instagram screenshot ("You sent 6 photos") */}
      <div className="flex items-center gap-2 mb-2 px-1">
        <span className="text-xs font-semibold text-[#210F3F] dark:text-purple-100 drop-shadow-xs">
          {headerCaption}
        </span>
        <button
          type="button"
          onClick={handleOpenDeck}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:text-purple-950 dark:hover:text-white cursor-pointer transition-colors"
        >
          <Images className="w-3.5 h-3.5" />
          <span>Open Slideshow</span>
        </button>
      </div>

      {/* Overlapping Fanned Card Stack Container */}
      <div className="relative w-[260px] sm:w-[280px] h-[200px] sm:h-[220px] px-2 py-2">
        {/* Render stacked cards in reverse order so front card is on top */}
        {visibleCardIndices
          .slice()
          .reverse()
          .map((itemIdx) => {
            const offsetIndex = visibleCardIndices.indexOf(itemIdx);
            const att = mediaAttachments[itemIdx];
            return (
              <SingleDeckCardItem
                key={att.id}
                attachment={att}
                isActive={offsetIndex === 0}
                offsetIndex={offsetIndex}
                totalCards={totalCount}
                isHovered={isHovered}
                onClick={handleOpenDeck}
              />
            );
          })}

        {/* Floating Counter Badge & Prev/Next Mini Controls */}
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/50 dark:border-purple-300/30 bg-[#251543]/85 dark:bg-[#1C0D37]/90 text-white backdrop-blur-md shadow-lg select-none">
          {totalCount > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous card"
              className="p-0.5 rounded-full hover:bg-white/20 transition-colors cursor-pointer text-white/80 hover:text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          <span className="text-[11px] font-bold tabular-nums tracking-wide text-purple-200">
            {frontIndex + 1} / {totalCount}
          </span>

          {totalCount > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next card"
              className="p-0.5 rounded-full hover:bg-white/20 transition-colors cursor-pointer text-white/80 hover:text-white"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
