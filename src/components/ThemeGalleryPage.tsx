import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Moon, Palette, Sun } from 'lucide-react';
import {
  ALL_CHAT_THEMES,
  ChatThemeDefinition,
  getCachedThemeThumbnailDataUrl,
  getThemePreviewGradientCss,
  renderThemeThumbnailDataUrl,
  THEME_CATEGORIES,
  ThemeCategoryId,
} from '../utils/chatThemes';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface ThemeGalleryPageProps {
  selectedThemeId: string;
  themeMode: 'dark' | 'light';
  scopeLabel?: string;
  onSelectTheme: (themeId: string) => void;
  onToggleThemeMode: () => void;
  onBackToChat: () => void;
}

export const ThemeGalleryPage: React.FC<ThemeGalleryPageProps> = ({
  selectedThemeId,
  themeMode,
  scopeLabel,
  onSelectTheme,
  onToggleThemeMode,
  onBackToChat,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | ThemeCategoryId>('all');

  const [thumbnailMap, setThumbnailMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (let i = 0; i < ALL_CHAT_THEMES.length; i += 1) {
      const item = ALL_CHAT_THEMES[i];
      const cached = getCachedThemeThumbnailDataUrl(item, themeMode);
      if (cached) {
        initial[item.id] = cached;
      } else if (i < 8) {
        initial[item.id] = renderThemeThumbnailDataUrl(item, themeMode);
      }
    }
    return initial;
  });

  // Progressively hydrate remaining theme previews across animation frames so opening Themes is instant
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const initial: Record<string, string> = {};
    const pending: ChatThemeDefinition[] = [];

    for (let i = 0; i < ALL_CHAT_THEMES.length; i += 1) {
      const item = ALL_CHAT_THEMES[i];
      const cached = getCachedThemeThumbnailDataUrl(item, themeMode);
      if (cached) {
        initial[item.id] = cached;
      } else if (pending.length < 8) {
        initial[item.id] = renderThemeThumbnailDataUrl(item, themeMode);
      } else {
        pending.push(item);
      }
    }

    setThumbnailMap(initial);

    if (pending.length === 0) return;

    let cursor = 0;
    const renderNextBatch = () => {
      if (cancelled) return;
      const batch: Record<string, string> = {};
      const end = Math.min(cursor + 6, pending.length);
      for (let i = cursor; i < end; i += 1) {
        const item = pending[i];
        batch[item.id] = renderThemeThumbnailDataUrl(item, themeMode);
      }
      cursor = end;
      setThumbnailMap((prev) => ({ ...prev, ...batch }));
      if (cursor < pending.length) {
        rafId = window.requestAnimationFrame(renderNextBatch);
      }
    };

    rafId = window.requestAnimationFrame(renderNextBatch);
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [themeMode]);

  const sections = useMemo(() => {
    if (activeCategory === 'all') {
      return THEME_CATEGORIES.map((cat) => ({
        category: cat,
        items: ALL_CHAT_THEMES.filter((t) => t.category === cat.id),
      })).filter((sec) => sec.items.length > 0);
    }
    const catMeta = THEME_CATEGORIES.find((c) => c.id === activeCategory);
    if (!catMeta) return [];
    return [
      {
        category: catMeta,
        items: ALL_CHAT_THEMES.filter((t) => t.category === activeCategory),
      },
    ];
  }, [activeCategory]);

  const activeTheme = useMemo(
    () => ALL_CHAT_THEMES.find((t) => t.id === selectedThemeId) || ALL_CHAT_THEMES[0],
    [selectedThemeId]
  );

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#F7F3FE]/95 dark:bg-[#150C28]/95 text-[#210F3F] dark:text-purple-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b border-purple-400/25 dark:border-purple-300/15 bg-white/80 dark:bg-[#1B1034]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to chat"
            className="p-1.5 text-purple-900 dark:text-purple-100 hover:text-purple-600 dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <Palette className="w-5 h-5 text-purple-700 dark:text-purple-300 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-[#1A0B36] dark:text-white truncate">
                Chat Themes
              </h1>
              <p className="text-[11px] font-medium text-[#5B3D8F] dark:text-purple-200/80 truncate tabular-nums">
                {scopeLabel ? `${scopeLabel} · ` : ''}
                {activeTheme.name} · {ALL_CHAT_THEMES.length} themes
              </p>
            </div>
          </div>
        </div>

        {/* Light / Dark Mode Switch (bare icon only) */}
        <button
          type="button"
          onClick={onToggleThemeMode}
          aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} mode`}
          className="p-2 bg-transparent border-0 shadow-none text-[#210F3F] dark:text-purple-100 hover:text-purple-600 dark:hover:text-white transition-colors cursor-pointer shrink-0"
        >
          {themeMode === 'dark' ? (
            <Moon className="w-5 h-5" />
          ) : (
            <Sun className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* Category Filter Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-purple-400/20 dark:border-purple-300/10 bg-white/55 dark:bg-[#190E30]/75 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-sm'
                : 'text-[#442874] dark:text-purple-200/85 hover:bg-purple-500/12'
            }`}
          >
            All Themes ({ALL_CHAT_THEMES.length})
          </button>

          {THEME_CATEGORIES.map((cat) => {
            const count = ALL_CHAT_THEMES.filter((t) => t.category === cat.id).length;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-sm'
                    : 'text-[#442874] dark:text-purple-200/85 hover:bg-purple-500/12'
                }`}
              >
                <span>{cat.label}</span>
                <span className="opacity-70 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Sequential Theme Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto smooth-chat-scroll px-4 sm:px-6 py-5 space-y-7">
        {sections.map(({ category, items }) => (
          <section key={category.id} className="space-y-3">
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <h2 className="text-sm font-bold tracking-tight text-[#1E0E3B] dark:text-purple-50">
                {category.label}
              </h2>
              <span className="text-[11px] font-medium text-[#5F4293] dark:text-purple-300/75 tabular-nums">
                {items.length} styles
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {items.map((item: ChatThemeDefinition) => {
                const isSelected = item.id === selectedThemeId;
                const thumbSrc = thumbnailMap[item.id];
                const fallbackGradient = getThemePreviewGradientCss(item, themeMode);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTheme(item.id)}
                    aria-pressed={isSelected}
                    aria-label={`Select ${item.name} theme`}
                    style={{ background: fallbackGradient }}
                    className={`group relative aspect-[16/10] w-full rounded-2xl overflow-hidden text-left transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
                      isSelected
                        ? 'ring-2 ring-purple-600 dark:ring-purple-400 shadow-[0_10px_28px_-6px_rgba(124,58,237,0.45)] scale-[1.01]'
                        : 'border border-purple-400/30 dark:border-purple-300/15 hover:border-purple-500/60 dark:hover:border-purple-300/45 hover:-translate-y-0.5 shadow-sm'
                    }`}
                  >
                    {thumbSrc && (
                      <img
                        src={thumbSrc}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    )}

                    {/* Contrast scrim for label readability */}
                    <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/82 via-black/35 to-transparent pointer-events-none" />

                    {/* Theme Name & Motion Type */}
                    <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3 pr-11 flex flex-col justify-end min-w-0">
                      <span className="text-xs sm:text-[13px] font-bold text-white truncate drop-shadow-xs">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-medium text-purple-100/80 mt-0.5">
                        {item.isAnimated ? 'Live animated' : 'Still backdrop'}
                      </span>
                    </div>

                    {/* Selected Tick Inside a Circle at Bottom-Right Corner */}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-full bg-purple-600 dark:bg-purple-500 text-white shadow-lg ring-2 ring-white/90 flex items-center justify-center"
                      >
                        <Check className="w-4 h-4 stroke-[2.75]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        <div className="pt-2 pb-1 text-center text-[11px] font-medium text-[#5F4293] dark:text-purple-300/70">
          Selected theme applies only on this device and supports both Light and Dark mode.
        </div>

        <PoweredByEcoFooter className="pb-2" />
      </div>
    </div>
  );
};
