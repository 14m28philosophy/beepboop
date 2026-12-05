import React from 'react';

export function getUrlHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export const PlatformLinkIcon: React.FC<{ url: string }> = ({ url }) => {
  const host = getUrlHostname(url);

  // YouTube
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0033" />
        <path d="M10 9.2L15.6 12L10 14.8V9.2Z" fill="#FFFFFF" />
      </svg>
    );
  }

  // Instagram
  if (host.endsWith('instagram.com') || host === 'instagr.am') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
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

  // Facebook
  if (host.endsWith('facebook.com') || host === 'fb.com' || host === 'fb.watch') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#1877F2" />
        <path
          d="M13.6 21.8V13.8H16.2L16.6 10.7H13.6V8.8C13.6 7.9 13.9 7.3 15.1 7.3H16.7V4.5C16.4 4.5 15.4 4.4 14.3 4.4C11.9 4.4 10.4 5.8 10.4 8.5V10.7H7.8V13.8H10.4V21.8C11.4 22 12.6 22 13.6 21.8Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // X / Twitter
  if (host === 'x.com' || host.endsWith('.x.com') || host.endsWith('twitter.com') || host === 't.co') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#14171A" />
        <path
          d="M16.9 6.5H19L14.4 11.7L19.8 18.5H15.5L12.1 14.2L8.3 18.5H6.2L11.1 12.9L6 6.5H10.4L13.5 10.5L16.9 6.5ZM16.1 17.3H17.3L9.7 7.6H8.4L16.1 17.3Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Discord
  if (host.endsWith('discord.com') || host === 'discord.gg' || host.endsWith('discordapp.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="2" y="3" width="20" height="18" rx="5" fill="#5865F2" />
        <path
          d="M16.8 8.2C15.8 7.7 14.7 7.4 13.6 7.2C13.4 7.5 13.3 7.8 13.2 8.1C12.4 8 11.6 8 10.8 8.1C10.7 7.8 10.6 7.5 10.4 7.2C9.3 7.4 8.2 7.7 7.2 8.2C5.2 11.2 4.7 14.1 5 17C6.3 17.9 7.6 18.5 8.9 18.9C9.2 18.5 9.5 18 9.7 17.5C9.2 17.3 8.8 17.1 8.4 16.8C8.5 16.7 8.6 16.6 8.7 16.5C10.8 17.5 13.2 17.5 15.3 16.5C15.4 16.6 15.5 16.7 15.6 16.8C15.2 17.1 14.8 17.3 14.3 17.5C14.5 18 14.8 18.5 15.1 18.9C16.4 18.5 17.7 17.9 19 17C19.3 13.7 18.4 10.8 16.8 8.2ZM9.7 14.9C9 14.9 8.4 14.2 8.4 13.4C8.4 12.6 9 11.9 9.7 11.9C10.4 11.9 11 12.6 11 13.4C11 14.2 10.4 14.9 9.7 14.9ZM14.3 14.9C13.6 14.9 13 14.2 13 13.4C13 12.6 13.6 11.9 14.3 11.9C15 11.9 15.6 12.6 15.6 13.4C15.6 14.2 15 14.9 14.3 14.9Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // GitHub
  if (host.endsWith('github.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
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

  // LinkedIn
  if (host.endsWith('linkedin.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="4" fill="#0A66C2" />
        <path
          d="M8.2 10.1V17H6V10.1H8.2ZM7.1 6.7C7.9 6.7 8.4 7.2 8.4 7.9C8.4 8.6 7.9 9.1 7.1 9.1C6.3 9.1 5.8 8.6 5.8 7.9C5.8 7.2 6.3 6.7 7.1 6.7ZM18 17H15.8V13.3C15.8 12.3 15.4 11.7 14.5 11.7C13.8 11.7 13.4 12.2 13.2 12.7C13.2 12.9 13.1 13.1 13.1 13.4V17H10.9C10.9 17 10.9 10.7 10.9 10.1H13.1V11.1C13.4 10.6 14.1 9.9 15.4 9.9C17 9.9 18 10.9 18 13V17Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // WhatsApp
  if (host.endsWith('whatsapp.com') || host === 'wa.me') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#25D366" />
        <path
          d="M16.6 14.1C16.3 13.9 15.1 13.3 14.9 13.2C14.6 13.1 14.5 13.1 14.3 13.4C14.1 13.7 13.6 14.2 13.4 14.4C13.3 14.6 13.1 14.6 12.8 14.5C11.9 14 11.1 13.4 10.4 12.6C10.1 12.2 9.9 11.8 9.7 11.4C9.6 11.2 9.7 11 9.9 10.8C10.1 10.6 10.3 10.3 10.4 10.1C10.6 9.9 10.6 9.8 10.7 9.6C10.8 9.4 10.7 9.2 10.7 9.1C10.6 8.9 10.1 7.6 9.9 7.1C9.7 6.6 9.4 6.7 9.3 6.7H8.8C8.6 6.7 8.3 6.8 8.1 7C7.6 7.5 7.3 8.2 7.3 9C7.4 10.1 7.8 11.2 8.5 12.1C9.6 13.8 11.1 15.1 12.9 15.9C13.6 16.2 14.3 16.4 15.1 16.5C15.7 16.5 16.3 16.2 16.7 15.7C17 15.3 17.2 14.8 17.1 14.3C17.1 14.2 16.9 14.2 16.6 14.1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Telegram
  if (host === 't.me' || host.endsWith('telegram.org') || host.endsWith('telegram.me')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#26A5E4" />
        <path
          d="M17.2 7.6L15.1 16.8C14.9 17.5 14.5 17.7 13.9 17.3L10.9 15.1L9.5 16.5C9.3 16.7 9.2 16.8 8.9 16.8L9.1 13.8L14.7 8.7C15 8.5 14.6 8.4 14.3 8.6L7.4 13L4.4 12.1C3.8 11.9 3.8 11.5 4.5 11.2L16.2 6.7C16.8 6.5 17.3 6.9 17.2 7.6Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Spotify
  if (host.endsWith('spotify.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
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

  // Google
  if (host === 'google.com' || host.endsWith('.google.com') || host === 'goo.gl') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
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

  // Fallback for unknown websites: Clean 2D Purple Earth (no wire-mesh lines)
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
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
};
