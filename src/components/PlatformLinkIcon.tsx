import React, { useEffect, useState } from 'react';

export function getUrlHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[A-Za-z0-9_-]{6,20}$/.test(vParam)) return vParam;
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'embed')
      ) {
        return /^[A-Za-z0-9_-]{6,20}$/.test(segments[1]) ? segments[1] : null;
      }
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export interface WebsiteBrandMeta {
  domain: string;
  platformName: string;
  accentHex: string;
  glassClass: string;
  chipClass: string;
  buttonAccentTextClass: string;
}

export function getWebsiteBrandMeta(url: string): WebsiteBrandMeta {
  const host = getUrlHostname(url) || 'website';

  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    return {
      domain: host,
      platformName: 'YouTube',
      accentHex: '#FF0033',
      glassClass:
        'bg-red-500/14 dark:bg-red-500/18 border-red-500/35 text-red-950 dark:text-red-50',
      chipClass: 'bg-red-500 text-white',
      buttonAccentTextClass: 'text-red-300',
    };
  }
  if (host.endsWith('instagram.com') || host === 'instagr.am') {
    return {
      domain: host,
      platformName: 'Instagram',
      accentHex: '#E1306C',
      glassClass:
        'bg-pink-500/14 dark:bg-pink-500/18 border-pink-500/35 text-pink-950 dark:text-pink-50',
      chipClass: 'bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white',
      buttonAccentTextClass: 'text-pink-300',
    };
  }
  if (host.endsWith('github.com')) {
    return {
      domain: host,
      platformName: 'GitHub',
      accentHex: '#24292F',
      glassClass:
        'bg-slate-500/16 dark:bg-slate-400/16 border-slate-500/35 text-slate-950 dark:text-slate-50',
      chipClass: 'bg-[#24292F] text-white',
      buttonAccentTextClass: 'text-slate-200',
    };
  }
  if (host.endsWith('spotify.com')) {
    return {
      domain: host,
      platformName: 'Spotify',
      accentHex: '#1DB954',
      glassClass:
        'bg-emerald-500/15 dark:bg-emerald-500/18 border-emerald-500/35 text-emerald-950 dark:text-emerald-50',
      chipClass: 'bg-[#1DB954] text-white',
      buttonAccentTextClass: 'text-emerald-300',
    };
  }
  if (host === 'x.com' || host.endsWith('.x.com') || host.endsWith('twitter.com') || host === 't.co') {
    return {
      domain: host,
      platformName: 'X',
      accentHex: '#14171A',
      glassClass:
        'bg-zinc-500/15 dark:bg-zinc-400/16 border-zinc-500/35 text-zinc-950 dark:text-zinc-50',
      chipClass: 'bg-zinc-900 text-white',
      buttonAccentTextClass: 'text-zinc-200',
    };
  }
  if (host.endsWith('linkedin.com')) {
    return {
      domain: host,
      platformName: 'LinkedIn',
      accentHex: '#0A66C2',
      glassClass:
        'bg-sky-500/15 dark:bg-sky-500/18 border-sky-500/35 text-sky-950 dark:text-sky-50',
      chipClass: 'bg-[#0A66C2] text-white',
      buttonAccentTextClass: 'text-sky-300',
    };
  }
  if (host.endsWith('whatsapp.com') || host === 'wa.me') {
    return {
      domain: host,
      platformName: 'WhatsApp',
      accentHex: '#25D366',
      glassClass:
        'bg-green-500/15 dark:bg-green-500/18 border-green-500/35 text-green-950 dark:text-green-50',
      chipClass: 'bg-[#25D366] text-white',
      buttonAccentTextClass: 'text-green-300',
    };
  }
  if (host === 't.me' || host.endsWith('telegram.org') || host.endsWith('telegram.me')) {
    return {
      domain: host,
      platformName: 'Telegram',
      accentHex: '#26A5E4',
      glassClass:
        'bg-cyan-500/15 dark:bg-cyan-500/18 border-cyan-500/35 text-cyan-950 dark:text-cyan-50',
      chipClass: 'bg-[#26A5E4] text-white',
      buttonAccentTextClass: 'text-cyan-300',
    };
  }
  if (host.endsWith('discord.com') || host === 'discord.gg' || host.endsWith('discordapp.com')) {
    return {
      domain: host,
      platformName: 'Discord',
      accentHex: '#5865F2',
      glassClass:
        'bg-indigo-500/16 dark:bg-indigo-500/20 border-indigo-500/35 text-indigo-950 dark:text-indigo-50',
      chipClass: 'bg-[#5865F2] text-white',
      buttonAccentTextClass: 'text-indigo-300',
    };
  }
  if (host.endsWith('facebook.com') || host === 'fb.com' || host === 'fb.watch') {
    return {
      domain: host,
      platformName: 'Facebook',
      accentHex: '#1877F2',
      glassClass:
        'bg-blue-500/15 dark:bg-blue-500/18 border-blue-500/35 text-blue-950 dark:text-blue-50',
      chipClass: 'bg-[#1877F2] text-white',
      buttonAccentTextClass: 'text-blue-300',
    };
  }
  if (host === 'google.com' || host.endsWith('.google.com') || host === 'goo.gl') {
    return {
      domain: host,
      platformName: 'Google',
      accentHex: '#4285F4',
      glassClass:
        'bg-blue-500/14 dark:bg-blue-500/18 border-blue-500/35 text-blue-950 dark:text-blue-50',
      chipClass: 'bg-[#4285F4] text-white',
      buttonAccentTextClass: 'text-blue-300',
    };
  }

  return {
    domain: host,
    platformName: host.split('.')[0]?.toUpperCase() || 'WEB LINK',
    accentHex: '#7C3AED',
    glassClass:
      'bg-purple-500/15 dark:bg-purple-500/20 border-purple-400/40 dark:border-purple-300/30 text-[#1B0B35] dark:text-purple-50',
    chipClass: 'bg-purple-600 text-white',
    buttonAccentTextClass: 'text-purple-200',
  };
}

function renderPlatformSvgFallback(host: string, sizeClass: string) {
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0033" />
        <path d="M10 9.2L15.6 12L10 14.8V9.2Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (host.endsWith('instagram.com') || host === 'instagr.am') {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <defs>
          <linearGradient id="bb-ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F58529" />
            <stop offset="50%" stopColor="#DD2A7B" />
            <stop offset="100%" stopColor="#8134AF" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="18" height="18" rx="5" fill="url(#bb-ig-grad)" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
        <circle cx="17" cy="7" r="1.2" fill="#FFFFFF" />
      </svg>
    );
  }

  if (host.endsWith('facebook.com') || host === 'fb.com' || host === 'fb.watch') {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#1877F2" />
        <path
          d="M13.6 21.8V13.8H16.2L16.6 10.7H13.6V8.8C13.6 7.9 13.9 7.3 15.1 7.3H16.7V4.5C16.4 4.5 15.4 4.4 14.3 4.4C11.9 4.4 10.4 5.8 10.4 8.5V10.7H7.8V13.8H10.4V21.8C11.4 22 12.6 22 13.6 21.8Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host === 'x.com' || host.endsWith('.x.com') || host.endsWith('twitter.com') || host === 't.co') {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#14171A" />
        <path
          d="M16.9 6.5H19L14.4 11.7L19.8 18.5H15.5L12.1 14.2L8.3 18.5H6.2L11.1 12.9L6 6.5H10.4L13.5 10.5L16.9 6.5ZM16.1 17.3H17.3L9.7 7.6H8.4L16.1 17.3Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host.endsWith('discord.com') || host === 'discord.gg' || host.endsWith('discordapp.com')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <rect x="2" y="3" width="20" height="18" rx="5" fill="#5865F2" />
        <path
          d="M16.8 8.2C15.8 7.7 14.7 7.4 13.6 7.2C13.4 7.5 13.3 7.8 13.2 8.1C12.4 8 11.6 8 10.8 8.1C10.7 7.8 10.6 7.5 10.4 7.2C9.3 7.4 8.2 7.7 7.2 8.2C5.2 11.2 4.7 14.1 5 17C6.3 17.9 7.6 18.5 8.9 18.9C9.2 18.5 9.5 18 9.7 17.5C9.2 17.3 8.8 17.1 8.4 16.8C8.5 16.7 8.6 16.6 8.7 16.5C10.8 17.5 13.2 17.5 15.3 16.5C15.4 16.6 15.5 16.7 15.6 16.8C15.2 17.1 14.8 17.3 14.3 17.5C14.5 18 14.8 18.5 15.1 18.9C16.4 18.5 17.7 17.9 19 17C19.3 13.7 18.4 10.8 16.8 8.2ZM9.7 14.9C9 14.9 8.4 14.2 8.4 13.4C8.4 12.6 9 11.9 9.7 11.9C10.4 11.9 11 12.6 11 13.4C11 14.2 10.4 14.9 9.7 14.9ZM14.3 14.9C13.6 14.9 13 14.2 13 13.4C13 12.6 13.6 11.9 14.3 11.9C15 11.9 15.6 12.6 15.6 13.4C15.6 14.2 15 14.9 14.3 14.9Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host.endsWith('github.com')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#24292F" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 5.2C8.2 5.2 5.2 8.3 5.2 12.1C5.2 15.1 7.2 17.7 9.9 18.6C10.2 18.7 10.4 18.4 10.4 18.2V16.8C8.5 17.2 8.1 15.9 8.1 15.9C7.8 15.1 7.3 14.9 7.3 14.9C6.7 14.5 7.4 14.5 7.4 14.5C8.1 14.5 8.5 15.2 8.5 15.2C9.1 16.3 10.1 16 10.5 15.8C10.6 15.3 10.8 15 11 14.8C9.4 14.6 7.8 14 7.8 11.4C7.8 10.6 8.1 10 8.5 9.5C8.4 9.3 8.2 8.6 8.6 7.7C8.6 7.7 9.2 7.5 10.4 8.4C11 8.2 11.5 8.1 12.1 8.1C12.7 8.1 13.3 8.2 13.8 8.4C15 7.5 15.6 7.7 15.6 7.7C16 8.6 15.8 9.3 15.7 9.5C16.1 10 16.4 10.6 16.4 11.4C16.4 14 14.8 14.6 13.2 14.8C13.5 15 13.7 15.5 13.7 16.2V18.2C13.7 18.4 13.9 18.7 14.2 18.6C16.9 17.7 18.9 15.1 18.9 12.1C18.8 8.3 15.8 5.2 12 5.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host.endsWith('linkedin.com')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="4" fill="#0A66C2" />
        <path
          d="M8.2 10.1V17H6V10.1H8.2ZM7.1 6.7C7.9 6.7 8.4 7.2 8.4 7.9C8.4 8.6 7.9 9.1 7.1 9.1C6.3 9.1 5.8 8.6 5.8 7.9C5.8 7.2 6.3 6.7 7.1 6.7ZM18 17H15.8V13.3C15.8 12.3 15.4 11.7 14.5 11.7C13.8 11.7 13.4 12.2 13.2 12.7C13.2 12.9 13.1 13.1 13.1 13.4V17H10.9C10.9 17 10.9 10.7 10.9 10.1H13.1V11.1C13.4 10.6 14.1 9.9 15.4 9.9C17 9.9 18 10.9 18 13V17Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host.endsWith('whatsapp.com') || host === 'wa.me') {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#25D366" />
        <path
          d="M16.6 14.1C16.3 13.9 15.1 13.3 14.9 13.2C14.6 13.1 14.5 13.1 14.3 13.4C14.1 13.7 13.6 14.2 13.4 14.4C13.3 14.6 13.1 14.6 12.8 14.5C11.9 14 11.1 13.4 10.4 12.6C10.1 12.2 9.9 11.8 9.7 11.4C9.6 11.2 9.7 11 9.9 10.8C10.1 10.6 10.3 10.3 10.4 10.1C10.6 9.9 10.6 9.8 10.7 9.6C10.8 9.4 10.7 9.2 10.7 9.1C10.6 8.9 10.1 7.6 9.9 7.1C9.7 6.6 9.4 6.7 9.3 6.7H8.8C8.6 6.7 8.3 6.8 8.1 7C7.6 7.5 7.3 8.2 7.3 9C7.4 10.1 7.8 11.2 8.5 12.1C9.6 13.8 11.1 15.1 12.9 15.9C13.6 16.2 14.3 16.4 15.1 16.5C15.7 16.5 16.3 16.2 16.7 15.7C17 15.3 17.2 14.8 17.1 14.3C17.1 14.2 16.9 14.2 16.6 14.1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host === 't.me' || host.endsWith('telegram.org') || host.endsWith('telegram.me')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#26A5E4" />
        <path
          d="M17.2 7.6L15.1 16.8C14.9 17.5 14.5 17.7 13.9 17.3L10.9 15.1L9.5 16.5C9.3 16.7 9.2 16.8 8.9 16.8L9.1 13.8L14.7 8.7C15 8.5 14.6 8.4 14.3 8.6L7.4 13L4.4 12.1C3.8 11.9 3.8 11.5 4.5 11.2L16.2 6.7C16.8 6.5 17.3 6.9 17.2 7.6Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (host.endsWith('spotify.com')) {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#1DB954" />
        <path
          d="M16.9 10.4C13.9 8.7 9 8.5 6.3 9.4M16.1 13.2C13.6 11.7 9.8 11.3 7.1 12.1M15.1 15.8C13.1 14.6 10.6 14.3 7.8 15"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (host === 'google.com' || host.endsWith('.google.com') || host === 'goo.gl') {
    return (
      <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#FFFFFF" />
        <path
          d="M17.6 12.2C17.6 11.8 17.6 11.4 17.5 11H12V13.3H15.2C15 14 14.6 14.7 13.9 15.1V16.6H15.8C17 15.5 17.6 14 17.6 12.2Z"
          fill="#4285F4"
        />
        <path
          d="M12 17.9C13.6 17.9 14.9 17.4 15.8 16.6L13.9 15.1C13.4 15.4 12.8 15.6 12 15.6C10.5 15.6 9.2 14.6 8.8 13.2H6.8V14.7C7.8 16.6 9.8 17.9 12 17.9Z"
          fill="#34A853"
        />
        <path
          d="M8.8 13.2C8.7 12.8 8.6 12.4 8.6 12C8.6 11.6 8.7 11.2 8.8 10.8V9.3H6.8C6.4 10.1 6.2 11 6.2 12C6.2 13 6.4 13.9 6.8 14.7L8.8 13.2Z"
          fill="#FBBC05"
        />
        <path
          d="M12 8.4C12.9 8.4 13.6 8.7 14.2 9.3L15.9 7.6C14.9 6.7 13.6 6.1 12 6.1C9.8 6.1 7.8 7.4 6.8 9.3L8.8 10.8C9.2 9.4 10.5 8.4 12 8.4Z"
          fill="#EA4335"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={sizeClass} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#7C3AED" />
      <path
        d="M8.2 5.4C9.5 4.8 10.9 4.5 12.2 4.6C13.1 4.7 13.9 5.5 13.4 6.3C12.9 7.1 11.4 7.3 11.1 8.4C10.8 9.4 12.1 10.1 12 11.3C11.9 12.5 10.3 13 9.3 12.6C8.1 12.2 7.5 10.7 6.4 10.4C5.4 10.1 4.9 9.2 5.2 8.2C5.7 6.9 6.9 6 8.2 5.4Z"
        fill="#DDD6FE"
      />
      <path
        d="M14.7 9.6C15.9 9.2 17.5 9.8 18.2 11C18.8 12.2 18.6 13.9 17.7 15.1C16.9 16.1 15.4 16.8 14.4 16.3C13.6 15.9 13.5 14.6 14 13.6C14.5 12.6 13.8 11.9 13.6 11.1C13.4 10.4 13.9 9.9 14.7 9.6Z"
        fill="#DDD6FE"
      />
      <path
        d="M8.3 14.7C9.3 14.4 10.6 14.9 11 15.9C11.4 16.9 10.9 18.2 9.8 18.7C8.7 19.1 7.4 18.4 7 17.3C6.6 16.2 7.3 15 8.3 14.7Z"
        fill="#DDD6FE"
      />
    </svg>
  );
}

export const PlatformLinkIcon: React.FC<{ url: string; className?: string }> = ({
  url,
  className = 'w-5 h-5',
}) => {
  const host = getUrlHostname(url);
  const candidates = host
    ? [
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`,
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`,
      ]
    : [];
  const candidateKey = candidates.join('|');
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [candidateKey]);

  const activeUrl = candidates[candidateIdx];

  if (!activeUrl) {
    return renderPlatformSvgFallback(host, className);
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden rounded-lg bg-white p-[2px] ring-1 ring-black/10 dark:ring-white/15 shadow-2xs ${className}`}
    >
      <img
        key={activeUrl}
        src={activeUrl}
        alt={`${host || 'Website'} icon`}
        loading="eager"
        referrerPolicy="no-referrer"
        onError={() => setCandidateIdx((prev) => prev + 1)}
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth === 0 || e.currentTarget.naturalHeight === 0) {
            setCandidateIdx((prev) => prev + 1);
          }
        }}
        className="w-full h-full object-contain rounded-[inherit]"
      />
    </span>
  );
};
