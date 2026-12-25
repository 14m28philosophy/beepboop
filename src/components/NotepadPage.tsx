import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  RotateCcw,
  Save,
} from 'lucide-react';
import { MemberProfile } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { formatOrbitText, parseStatusTokens } from '../utils/statusTokenParser';
import {
  buildEiffelSparkleRing,
  buildSnakeOrbitPathD,
  NOTE_COLOR_PALETTE,
  NOTE_FONT_STYLES,
  NoteColorOption,
  NoteFontOption,
  resolveNoteColorSpec,
  resolveNoteFontSpec,
  stripNoteEmojis,
  stripNoteEmojisLive,
} from '../utils/noteStyles';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface NotepadPageProps {
  member: MemberProfile;
  onSaveNote: (noteText: string, styling?: { color?: string; font?: string }) => void;
  onBackToChat: () => void;
}

export interface NotepadStylePref {
  color: string;
  font: string;
}

export function getStoredNotepadStyle(
  memberId: string,
  memberColor?: string,
  memberFont?: string
): NotepadStylePref {
  if (memberColor || memberFont) {
    return {
      color: resolveNoteColorSpec(memberColor).id,
      font: resolveNoteFontSpec(memberFont).id,
    };
  }
  try {
    const raw = localStorage.getItem(`beepboop_notepad_style_${memberId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotepadStylePref>;
      return {
        color: resolveNoteColorSpec(parsed.color).id,
        font: resolveNoteFontSpec(parsed.font).id,
      };
    }
  } catch {
    // fallback
  }
  return { color: 'gold', font: 'sans' };
}

function renderSnakeText(text: string) {
  return Array.from(text).map((ch, idx) => (
    <span
      key={idx}
      className="note-snake-char"
      style={{ animationDelay: `${(idx * 0.08).toFixed(2)}s` }}
    >
      {ch === ' ' ? '\u00A0' : ch}
    </span>
  ));
}

export const NotepadPage: React.FC<NotepadPageProps> = ({
  member,
  onSaveNote,
  onBackToChat,
}) => {
  const initialPref = getStoredNotepadStyle(
    member.id,
    member.customStatusColor,
    member.customStatusFont
  );
  const [text, setText] = useState(stripNoteEmojis(member.customStatus || ''));
  const [selectedColorId, setSelectedColorId] = useState(initialPref.color);
  const [selectedFontId, setSelectedFontId] = useState(initialPref.font);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'color' | 'font'>('color');
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const rawPreviewUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const previewGradId = `notepadGrad-${rawPreviewUid}`;
  const previewOrbitPathId = `notepadOrbitPath-${rawPreviewUid}`;

  useEffect(() => {
    setText(stripNoteEmojis(member.customStatus || ''));
  }, [member.customStatus]);

  useEffect(() => {
    if (member.customStatusColor) {
      setSelectedColorId(resolveNoteColorSpec(member.customStatusColor).id);
    }
    if (member.customStatusFont) {
      setSelectedFontId(resolveNoteFontSpec(member.customStatusFont).id);
    }
  }, [member.customStatusColor, member.customStatusFont]);

  const activeFontObj = resolveNoteFontSpec(selectedFontId);
  const activeColorObj = resolveNoteColorSpec(selectedColorId);

  const hasGreenBadge = Boolean(member.verified || member.isFounder || member.isAdmin);

  const cleanText = stripNoteEmojis(text);
  const previewText = cleanText || 'Your Note';
  const orbitFormatted = formatOrbitText(previewText, 22);
  const statusTokens = parseStatusTokens(orbitFormatted);

  const isSnakeCrawl = activeFontObj.id === 'neon_glow';
  const isEiffelGlitter = activeFontObj.id === 'shimmer_wave';
  const useSvgGradient =
    Boolean(activeColorObj.isGradient && activeColorObj.stops?.length) || isEiffelGlitter;

  const previewOrbitPathD = useMemo(() => {
    if (isSnakeCrawl) {
      return buildSnakeOrbitPathD(70, 70, 54, 5.6, 6, 3);
    }
    return 'M 70, 70 m -54, 0 a 54,54 0 1,1 108,0 a 54,54 0 1,1 -108,0';
  }, [isSnakeCrawl]);

  const previewEiffelSparkles = useMemo(() => {
    if (!isEiffelGlitter) return [];
    return buildEiffelSparkleRing(70, 54, 1.35);
  }, [isEiffelGlitter]);

  const previewSpinClass = isSnakeCrawl
    ? 'note-orbit-spin-snake'
    : isEiffelGlitter
      ? 'note-orbit-spin-eiffel'
      : 'note-orbit-spin';

  const previewTextFxClass = isSnakeCrawl
    ? 'note-snake-crawl-fx'
    : isEiffelGlitter
      ? 'note-eiffel-text-fx'
      : '';

  const previewGradientStops =
    activeColorObj.isGradient && activeColorObj.stops?.length
      ? activeColorObj.stops
      : [
          { offset: '0%', color: activeColorObj.previewSolid },
          { offset: '35%', color: activeColorObj.previewSolid },
          { offset: '50%', color: '#FFFDF0' },
          { offset: '65%', color: activeColorObj.previewSolid },
          { offset: '100%', color: activeColorObj.previewSolid },
        ];

  const handleColorSelect = (c: NoteColorOption) => {
    if (c.isPremium && !hasGreenBadge) {
      setLockNotice(
        'Special premium color shades (Golden Silver Shine, Neon Sunburst, Rainbow Spectrum, Platinum Chrome) require a Green Verify badge (Founder or approved verified member).'
      );
      return;
    }
    setLockNotice(null);
    setSelectedColorId(c.id);
  };

  const handleFontSelect = (f: NoteFontOption) => {
    if (f.isPremium && !hasGreenBadge) {
      setLockNotice(
        'Animated special fonts (Snake Crawl and Eiffel Glitter) require a Green Verify badge (Founder or approved verified member).'
      );
      return;
    }
    setLockNotice(null);
    setSelectedFontId(f.id);
  };

  const handleSave = () => {
    const clean = cleanText.trim().slice(0, 80);
    try {
      localStorage.setItem(
        `beepboop_notepad_style_${member.id}`,
        JSON.stringify({ color: activeColorObj.id, font: activeFontObj.id })
      );
    } catch {
      // Ignore storage errors
    }
    onSaveNote(clean, { color: activeColorObj.id, font: activeFontObj.id });
    setSavedSuccess(true);
    window.setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleRemove = () => {
    setText('');
    onSaveNote('', { color: activeColorObj.id, font: activeFontObj.id });
    setSavedSuccess(true);
    window.setTimeout(() => setSavedSuccess(false), 3000);
  };

  const gradientTextStyle: React.CSSProperties = activeColorObj.isGradient
    ? {
        backgroundImage: activeColorObj.gradientCss || activeColorObj.hex,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
        caretColor: activeColorObj.previewSolid,
      }
    : {
        color: activeColorObj.hex,
        caretColor: activeColorObj.hex,
      };

  const previewFontSize =
    activeFontObj.id === 'script' || isEiffelGlitter ? '10.5px' : '8.5px';

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto bg-[#F7F4FD] dark:bg-[#170E2B] text-[#1E1138] dark:text-purple-50">
      {/* Top Header Bar */}
      <div className="sticky top-0 z-20 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 bg-white/95 dark:bg-[#231542]/92 backdrop-blur-md border-b border-purple-200 dark:border-purple-300/15 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to chat"
            className="p-1.5 text-purple-700 dark:text-purple-200 hover:text-purple-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-500/20 border border-purple-200 dark:border-purple-400/25 flex items-center justify-center text-purple-700 dark:text-purple-200 shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-black tracking-tight text-[#1E1138] dark:text-white truncate">
                Create Note &amp; Profile Status
              </h1>
              <p className="text-[11px] text-purple-700/80 dark:text-purple-200/75 truncate">
                Customize with fonts, shines &amp; live orbit animations
              </p>
            </div>
          </div>
        </div>

        {/* Top Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {member.customStatus && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-400/35 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Remove Note</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Note</span>
          </button>
        </div>
      </div>

      {/* Main Content Workspace */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-6 flex-1 flex flex-col justify-start">
        {savedSuccess && (
          <div className="p-3.5 rounded-2xl border border-emerald-300 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2.5 shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span className="font-semibold">
              Note updated live across everyone&apos;s screen!
            </span>
          </div>
        )}

        {lockNotice && (
          <div className="p-3.5 rounded-2xl border border-amber-300 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5 shadow-sm">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed font-medium">{lockNotice}</span>
          </div>
        )}

        {/* Top Split: Left Interactive Notepad Canvas, Right Live Orbit Avatar Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Notepad Writing Canvas (Light surface in Light Mode) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-3xl border border-purple-200 dark:border-purple-300/20 bg-white dark:bg-[#231542] p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-purple-100 dark:border-purple-300/15 pb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-100 uppercase tracking-wider">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                  <span>Note Sheet (Text Only, No Emojis)</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span
                    className={
                      text.length >= 75
                        ? 'text-rose-600 dark:text-rose-300 font-bold'
                        : text.length > 0
                          ? 'text-purple-700 dark:text-purple-200'
                          : 'text-purple-400'
                    }
                  >
                    {text.length} / 80
                  </span>
                  {text.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setText('')}
                      className="text-[11px] text-purple-600 dark:text-purple-300 hover:text-purple-900 dark:hover:text-white underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Light-Mode / Dark-Mode Typing Board */}
              <div className="relative rounded-2xl border border-purple-200 dark:border-purple-400/25 bg-[#FBF9FF] dark:bg-[#190F30] p-4 focus-within:border-purple-500 dark:focus-within:border-purple-400 transition-colors">
                <textarea
                  value={text}
                  maxLength={80}
                  autoFocus
                  onChange={(e) => setText(stripNoteEmojisLive(e.target.value))}
                  placeholder="Type your note here (e.g. Focusing on my goals)…"
                  rows={3}
                  style={{
                    ...gradientTextStyle,
                    fontFamily: activeFontObj.fontFamily,
                    fontWeight: activeFontObj.fontWeight || '700',
                    letterSpacing: activeFontObj.letterSpacing || 'normal',
                    textTransform: activeFontObj.textTransform || 'none',
                  }}
                  className={`w-full bg-transparent resize-none outline-none text-base sm:text-lg leading-relaxed placeholder:text-purple-500/55 dark:placeholder:text-purple-200/45 ${
                    isSnakeCrawl
                      ? 'note-snake-crawl-fx'
                      : isEiffelGlitter
                        ? 'note-eiffel-preview-text'
                        : ''
                  }`}
                />

                {isSnakeCrawl && (
                  <div className="mt-2 py-2 px-3 rounded-xl bg-purple-100/75 dark:bg-purple-900/35 border border-purple-200/80 dark:border-purple-400/20 overflow-hidden">
                    <div
                      className="text-sm sm:text-base whitespace-nowrap overflow-x-auto scrollbar-none py-1"
                      style={{
                        ...gradientTextStyle,
                        fontFamily: activeFontObj.fontFamily,
                        fontWeight: activeFontObj.fontWeight || '900',
                        letterSpacing: activeFontObj.letterSpacing || '0.07em',
                        textTransform: activeFontObj.textTransform || 'uppercase',
                      }}
                    >
                      {renderSnakeText(previewText.slice(0, 36))}
                    </div>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between text-[11px] text-purple-700/85 dark:text-purple-200/80 pt-2 border-t border-purple-200/80 dark:border-purple-400/20">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span
                      className="w-3 h-3 rounded-full border border-purple-300 dark:border-white/40 shrink-0"
                      style={{ background: activeColorObj.gradientCss || activeColorObj.hex }}
                    />
                    <span>{activeColorObj.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeFontObj.label}</span>
                  </span>
                  <span className="font-mono text-[10px]">Rotates Live for All</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Orbit Ring & Avatar Showcase (Light surface in Light Mode) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl border border-purple-200 dark:border-purple-300/20 bg-white dark:bg-[#231542] p-6 shadow-sm flex flex-col items-center justify-center text-center space-y-4 text-[#1E1138] dark:text-white">
              <span className="text-xs font-bold uppercase tracking-widest text-purple-700 dark:text-purple-200">
                Live Profile Orbit Preview
              </span>

              {/* Animated Orbiting Ring around user avatar */}
              <div className="relative w-36 h-36 flex items-center justify-center my-2">
                <div className={`absolute inset-0 ${previewSpinClass} pointer-events-none`}>
                  <svg viewBox="0 0 140 140" className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id={previewGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                        {previewGradientStops.map((s, idx) => (
                          <stop key={idx} offset={s.offset} stopColor={s.color} />
                        ))}
                      </linearGradient>
                      <path id={previewOrbitPathId} d={previewOrbitPathD} />
                    </defs>
                    <text
                      className={previewTextFxClass}
                      style={{
                        fontSize: previewFontSize,
                        fontFamily: activeFontObj.fontFamily,
                        fontWeight: activeFontObj.fontWeight || '900',
                        letterSpacing: activeFontObj.letterSpacing || '0.08em',
                        textTransform: activeFontObj.textTransform || 'none',
                      }}
                    >
                      <textPath href={`#${previewOrbitPathId}`} startOffset="0%">
                        {isSnakeCrawl && (
                          <animate
                            attributeName="startOffset"
                            from="0%"
                            to="33.3333%"
                            dur="7.5s"
                            repeatCount="indefinite"
                          />
                        )}
                        {statusTokens.map((tok, i) => (
                          <tspan
                            key={i}
                            fill={useSvgGradient ? `url(#${previewGradId})` : activeColorObj.hex}
                          >
                            {tok.value}
                          </tspan>
                        ))}
                      </textPath>
                    </text>

                    {isEiffelGlitter && previewEiffelSparkles.length > 0 && (
                      <g className="note-eiffel-envelope">
                        {previewEiffelSparkles.map((sp, idx) =>
                          sp.isStar ? (
                            <path
                              key={idx}
                              d={`M ${sp.cx} ${sp.cy - sp.size} L ${sp.cx + sp.size * 0.3} ${sp.cy - sp.size * 0.3} L ${sp.cx + sp.size} ${sp.cy} L ${sp.cx + sp.size * 0.3} ${sp.cy + sp.size * 0.3} L ${sp.cx} ${sp.cy + sp.size} L ${sp.cx - sp.size * 0.3} ${sp.cy + sp.size * 0.3} L ${sp.cx - sp.size} ${sp.cy} L ${sp.cx - sp.size * 0.3} ${sp.cy - sp.size * 0.3} Z`}
                              fill={idx % 4 === 0 ? '#F59E0B' : '#FFFFFF'}
                              className="note-eiffel-star"
                              style={{ animationDelay: sp.delay, animationDuration: sp.dur }}
                            />
                          ) : (
                            <circle
                              key={idx}
                              cx={sp.cx}
                              cy={sp.cy}
                              r={sp.size * 0.55}
                              fill="#FDE047"
                              className="note-eiffel-dot"
                              style={{ animationDelay: sp.delay, animationDuration: sp.dur }}
                            />
                          )
                        )}
                      </g>
                    )}
                  </svg>
                </div>

                <div
                  className={`w-20 h-20 rounded-full overflow-hidden ${getAvatarColorClass(
                    member.avatarColor || 'purple'
                  )} ring-2 ring-purple-400 shadow-md font-bold text-2xl flex items-center justify-center text-white relative z-10`}
                >
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getFirstLetter(member.fullName || 'You')
                  )}
                </div>
              </div>

              <div className="text-sm font-extrabold text-[#1E1138] dark:text-white">
                {member.fullName}
              </div>

              <p className="text-[11px] text-purple-700/80 dark:text-purple-200/75 leading-relaxed m-0">
                Your chosen color and animated font sync immediately around your avatar for
                everyone in the community.
              </p>
            </div>
          </div>
        </div>

        {/* Horizontal Scroll Pickers for Color & Font Style */}
        <div className="rounded-3xl border border-purple-200 dark:border-purple-300/20 bg-white dark:bg-[#231542] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-purple-100 dark:border-purple-300/15 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('color')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'color'
                    ? 'bg-purple-700 dark:bg-purple-500 text-white shadow-xs'
                    : 'bg-purple-50 dark:bg-[#2E1C54] text-purple-700 dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-[#3A2469]'
                }`}
              >
                Text Color ({NOTE_COLOR_PALETTE.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('font')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'font'
                    ? 'bg-purple-700 dark:bg-purple-500 text-white shadow-xs'
                    : 'bg-purple-50 dark:bg-[#2E1C54] text-purple-700 dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-[#3A2469]'
                }`}
              >
                Font Style ({NOTE_FONT_STYLES.length})
              </button>
            </div>

            <div className="text-xs font-semibold text-purple-800 dark:text-purple-200">
              {activeTab === 'color' ? activeColorObj.label : activeFontObj.label}
            </div>
          </div>

          {/* Horizontal Scrollable Selector */}
          <div className="relative w-full">
            {activeTab === 'color' ? (
              <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin scrollbar-thumb-purple-300">
                {NOTE_COLOR_PALETTE.map((c) => {
                  const isSelected = activeColorObj.id === c.id;
                  const isLocked = c.isPremium && !hasGreenBadge;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleColorSelect(c)}
                      title={c.label}
                      aria-label={`Select ${c.label}`}
                      className={`relative shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center transition-all cursor-pointer shadow-xs ${
                        isSelected
                          ? 'ring-3 ring-purple-700 dark:ring-purple-400 ring-offset-2 scale-105 shadow-md'
                          : 'hover:scale-105 opacity-90 hover:opacity-100'
                      }`}
                      style={{ background: c.gradientCss || c.hex }}
                    >
                      {isLocked && (
                        <div className="absolute inset-0 rounded-2xl bg-black/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white">
                          <Lock className="w-4 h-4 text-[#F5D995]" />
                          <span className="text-[9px] font-black uppercase text-[#F5D995]">Green</span>
                        </div>
                      )}
                      {isSelected && !isLocked && (
                        <Check className="w-5 h-5 stroke-[3] text-white drop-shadow-md" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin scrollbar-thumb-purple-300">
                {NOTE_FONT_STYLES.map((f) => {
                  const isSelected = activeFontObj.id === f.id;
                  const isLocked = f.isPremium && !hasGreenBadge;
                  const isFontSnake = f.id === 'neon_glow';
                  const isFontEiffel = f.id === 'shimmer_wave';
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleFontSelect(f)}
                      className={`relative shrink-0 px-4 py-3 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer min-w-[148px] ${
                        isSelected
                          ? 'border-purple-700 dark:border-purple-400 bg-purple-700 dark:bg-purple-500 text-white shadow-md scale-105'
                          : 'border-purple-200 dark:border-purple-400/25 bg-purple-50/70 dark:bg-[#2E1C54] hover:bg-purple-100 dark:hover:bg-[#3A2469] text-purple-900 dark:text-purple-100'
                      }`}
                    >
                      {isLocked && (
                        <div className="absolute inset-0 rounded-2xl bg-black/60 backdrop-blur-[1px] flex items-center justify-center gap-1 text-white">
                          <Lock className="w-3.5 h-3.5 text-[#F5D995]" />
                          <span className="text-[10px] font-black uppercase text-[#F5D995]">Green Badge</span>
                        </div>
                      )}
                      <span className="text-[10px] font-semibold opacity-85 uppercase tracking-wide">
                        {f.badge}
                      </span>
                      <span
                        className={`text-base truncate max-w-[138px] ${
                          isFontEiffel ? 'note-eiffel-preview-text' : ''
                        }`}
                        style={{
                          fontFamily: f.fontFamily,
                          fontWeight: f.fontWeight || 'normal',
                          letterSpacing: f.letterSpacing || 'normal',
                          textTransform: f.textTransform || 'none',
                        }}
                      >
                        {isFontSnake ? renderSnakeText(f.sample) : f.sample}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Save Action */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={onBackToChat}
            className="w-full sm:w-auto px-5 py-3 rounded-xl border border-purple-300 dark:border-purple-400/30 hover:bg-purple-50 dark:hover:bg-[#2A194B] text-purple-800 dark:text-purple-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            Cancel &amp; Return
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white font-black text-sm shadow-md cursor-pointer transition-all"
          >
            Save Note to Profile
          </button>
        </div>

        <PoweredByEcoFooter className="pt-2" />
      </div>
    </div>
  );
};
