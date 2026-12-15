import React, { useEffect, useState } from 'react';
import { PaymentAppPreference } from '../types/chat';
import {
  IndianBankEntry,
  resolveOtherUpiApp,
} from '../data/indianBanks';

const UPI_DOMAINS: Record<string, string> = {
  gpay: 'pay.google.com',
  phonepe: 'phonepe.com',
  paytm: 'paytm.com',
  bhim: 'bhimupi.org.in',
  amazonpay: 'amazon.in',
  cred: 'cred.club',
  whatsapp: 'whatsapp.com',
  supermoney: 'super.money',
  navi: 'navi.com',
  other: '',
  any: 'npci.org.in',
};

function renderCustomOtherUpiSvg(appId: string, className: string, shortCode: string, color: string) {
  switch (appId) {
    case 'slice':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#7C3AED" />
          <path
            d="M20.2 11.4c-.6-.9-1.8-1.4-3.3-1.4-2 0-3.3 1-3.3 2.4 0 1.6 1.5 2.1 3.5 2.5 2.1.4 3.5 1.1 3.5 2.8 0 1.8-1.6 3-3.9 3-2 0-3.6-.8-4.2-2.2"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="22.5" cy="9.5" r="2" fill="#E9D5FF" />
        </svg>
      );
    case 'jupiter':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#E15A3E" />
          <circle cx="16" cy="16" r="6.5" fill="#FFF7ED" />
          <ellipse
            cx="16"
            cy="16"
            rx="12"
            ry="3.8"
            transform="rotate(-22 16 16)"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
          />
        </svg>
      );
    case 'fampay':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" rx="8" fill="#18181B" />
          <path d="M18 6.5 10.5 17h5.2L14 25.5 22 15h-5.2L18 6.5Z" fill="#FACC15" />
        </svg>
      );
    case 'groww':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#00D09C" />
          <path
            d="M8.5 19.5c2.2-5 5.4-7.5 9.5-7.5 3.3 0 5.5 1.6 5.5 4.2 0 3-2.5 5.3-6 5.3-2.2 0-3.7-1.1-3.7-2.7 0-1.4 1.1-2.3 2.5-2.3"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case 'mobikwik':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#008CFF" />
          <path
            d="M8.5 22V10h3l4.5 6.8L20.5 10h3v12h-2.7v-7.1l-4.8 6.8-4.8-6.8V22H8.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'kiwi':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#16A34A" />
          <path
            d="M11 9.5v13M19.8 9.5 13.5 16l6.8 6.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'payzapp':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" rx="8" fill="#004C8F" />
          <rect x="7" y="7" width="18" height="18" rx="4" fill="#ED232A" />
          <rect x="11.5" y="11.5" width="9" height="9" rx="2" fill="#FFFFFF" />
        </svg>
      );
    case 'tataneu':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#831843" />
          <path
            d="M10.5 22V10h2.8l5.4 7.3V10h2.8v12h-2.8l-5.4-7.3V22h-2.8Z"
            fill="#FDE047"
          />
        </svg>
      );
    case 'freecharge':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#EA580C" />
          <path
            d="M18.5 7.5 11.5 17h4.8l-1.8 7.5 7-9.5h-4.8l1.8-7.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'bajajpay':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#0284C7" />
          <path
            d="M10.5 9.5h6.2c2.2 0 3.6 1.1 3.6 2.8 0 1.2-.7 2.1-1.9 2.5 1.5.4 2.4 1.5 2.4 3 0 2-1.6 3.2-4.1 3.2h-6.2V9.5Zm2.7 4.4h3c1 0 1.6-.4 1.6-1.1s-.6-1.1-1.6-1.1h-3v2.2Zm0 4.8h3.3c1.1 0 1.8-.5 1.8-1.3s-.7-1.3-1.8-1.3h-3.3v2.6Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'airtel':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#E40000" />
          <path
            d="M19.8 18.2c0 2.6-2 4.3-4.6 4.3-2.5 0-4.2-1.5-4.2-3.7 0-2.5 2.1-4.1 5.6-4.4 0-1.4-.9-2.2-2.4-2.2-1.1 0-2 .4-2.8 1.2l-1.5-1.9c1.2-1.2 2.8-1.8 4.6-1.8 3.2 0 5.3 1.8 5.3 5.1v3.4Zm-2.6-1.6c-2.2.2-3.5 1-3.5 2.2 0 .9.7 1.4 1.7 1.4 1.2 0 1.8-.8 1.8-2.1v-1.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'yono':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#00A9E0" />
          <circle cx="16" cy="15" r="4" fill="#FFFFFF" />
          <rect x="14.5" y="17.5" width="3" height="12" fill="#FFFFFF" />
        </svg>
      );
    case 'kotak811':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#ED1C24" />
          <path
            d="M11 12.2c1.2-1.8 3-2.7 5-2.7s3.8.9 5 2.7c-1.2 1.8-3 2.7-5 2.7s-3.8-.9-5-2.7Zm0 7.6c1.2-1.8 3-2.7 5-2.7s3.8.9 5 2.7c-1.2 1.8-3 2.7-5 2.7s-3.8-.9-5-2.7Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'imobile':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#F37021" />
          <circle cx="16" cy="10.2" r="2.1" fill="#FFFFFF" />
          <rect x="14.2" y="14" width="3.6" height="9" rx="1.8" fill="#FFFFFF" />
        </svg>
      );
    case 'fi':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#0D9488" />
          <text
            x="16"
            y="20.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontWeight="900"
            fontSize="13"
            fontFamily="sans-serif"
          >
            Fi
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill={color} />
          <text
            x="16"
            y="20"
            textAnchor="middle"
            fill="#FFFFFF"
            fontWeight="800"
            fontSize="10.5"
            fontFamily="sans-serif"
          >
            {shortCode}
          </text>
        </svg>
      );
  }
}

function renderBuiltInUpiAppSvg(appId: PaymentAppPreference, className: string) {
  switch (appId) {
    case 'gpay':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#FFFFFF" />
          <path
            d="M23.2 16.2c0-.5-.04-1-.12-1.45H16v2.92h4.08c-.18.96-.72 1.77-1.52 2.31v1.92h2.45c1.43-1.32 2.24-3.26 2.24-5.7Z"
            fill="#4285F4"
          />
          <path
            d="M16 23.5c2.04 0 3.75-.68 5-1.82l-2.45-1.92c-.68.46-1.54.73-2.55.73-1.96 0-3.62-1.32-4.22-3.1H9.13v1.98A7.6 7.6 0 0 0 16 23.5Z"
            fill="#34A853"
          />
          <path
            d="M11.78 17.39a4.52 4.52 0 0 1 0-2.78V12.63H9.13a7.6 7.6 0 0 0 0 6.74l2.65-1.98Z"
            fill="#FBBC05"
          />
          <path
            d="M16 10.82c1.11 0 2.11.38 2.9 1.13l2.17-2.17A7.57 7.57 0 0 0 16 8.5a7.6 7.6 0 0 0-6.87 4.13l2.65 1.98c.6-1.78 2.26-3.79 4.22-3.79Z"
            fill="#EA4335"
          />
        </svg>
      );
    case 'phonepe':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#5F259F" />
          <path
            d="M19.4 21.5h-2.4V17c-.8.26-1.68.34-2.54.18-1.86-.35-3.2-1.88-3.2-3.78V10.2h2.5v3.2c0 1.08.68 1.82 1.8 1.95.54.06 1.06-.08 1.5-.4V8.5h2.4v13Z"
            fill="#FFFFFF"
          />
          <circle cx="19.4" cy="11.2" r="1.5" fill="#00E676" />
        </svg>
      );
    case 'paytm':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="2" y="5" width="28" height="22" rx="7" fill="#FFFFFF" />
          <path d="M7 13.5h4.2c1.55 0 2.6.9 2.6 2.32s-1.05 2.32-2.6 2.32H8.8V21H7v-7.5Zm1.8 3.1h2.1c.6 0 1-.3 1-.95s-.4-.95-1-.95H8.8v1.9Z" fill="#002970" />
          <path d="M15.2 13.5h2.9l1.45 3.5 1.45-3.5h2.9v7.5h-1.9v-4.3l-1.6 4.3h-1.5l-1.6-4.3V21h-1.9v-7.5Z" fill="#00BAF2" />
        </svg>
      );
    case 'bhim':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#FFFFFF" />
          <path d="M10 8.5 17.5 16 10 23.5l3.2-7.5-3.2-7.5Z" fill="#F37021" />
          <path d="M16 8.5 23.5 16 16 23.5l3.2-7.5-3.2-7.5Z" fill="#138808" />
          <circle cx="16" cy="16" r="2.5" fill="#000080" />
        </svg>
      );
    case 'amazonpay':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#232F3E" />
          <path
            d="M11 16.5c0-1.2 1-2 2.5-2.2l2-.25v-.43c0-.75-.46-1.18-1.3-1.18-.7 0-1.22.35-1.4.88l-1.76-.28c.32-1.32 1.48-2.18 3.24-2.18 2.1 0 3.3 1.1 3.3 2.9v4.1h-1.95v-.9c-.54.68-1.32 1.05-2.28 1.05-1.4 0-2.4-.78-2.4-1.52Zm4.5-.96v-.48l-1.55.22c-.7.1-1.1.4-1.1.88 0 .47.38.75.98.75.97 0 1.67-.59 1.67-1.37Z"
            fill="#FFFFFF"
          />
          <path
            d="M9.5 21.2c3.55 1.95 8.8 1.95 12.65-.2"
            stroke="#FF9900"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M20.3 19.8l2.4.65-.75 2.3" fill="#FF9900" />
        </svg>
      );
    case 'cred':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" rx="8" fill="#111111" stroke="#333333" strokeWidth="1" />
          <path
            d="M16 8.5 22.5 11.5v5.8c0 3.85-2.8 6.6-6.5 7.8-3.7-1.2-6.5-3.95-6.5-7.8V11.5L16 8.5Z"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M13 16.2 15.2 18.5 19.5 13.8" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#25D366" />
          <path
            d="M12.5 10.2h7m-7 3.5h7m-3.5 0c1.6 0 2.6.95 2.6 2.3 0 1.45-1.02 2.52-2.86 2.65l1.96 2.45h-2.64l-3.12-4v1.5h-2.02V10.2h2.02v2.5c0 .9-.4 1.4-1.4 1.4h-.62"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'supermoney':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#7C3AED" />
          <path
            d="M19.8 12.2c-.48-1-1.55-1.64-3.05-1.64-1.76 0-3 .92-3 2.25 0 1.42 1.24 1.95 3.25 2.35 2.12.43 3.47 1.1 3.47 2.82 0 1.76-1.52 2.92-3.72 2.92-1.96 0-3.46-.82-4-2.2"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="22" cy="10" r="1.8" fill="#FDE047" />
        </svg>
      );
    case 'navi':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#15803D" />
          <path
            d="M10.5 21.5V10.5h2.4l6.1 7.3V10.5h2.4v11h-2.4l-6.1-7.3v7.3h-2.4Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'any':
    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#10B981" />
          <path d="M10.5 12.5 15.5 16l-5 3.5v-7Zm6.5 0L22 16l-5 3.5v-7Z" fill="#FFFFFF" />
        </svg>
      );
  }
}

function buildFaviconCandidates(primaryDomain?: string, altDomains?: string[]): string[] {
  const uniqueDomains = Array.from(
    new Set([primaryDomain, ...(altDomains || [])].map((d) => (d || '').trim()).filter(Boolean))
  );
  if (uniqueDomains.length === 0) return [];
  const urls: string[] = [];
  for (const d of uniqueDomains) {
    urls.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=128`);
  }
  for (const d of uniqueDomains) {
    urls.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(d)}.ico`);
  }
  return urls;
}

const FaviconOrFallback: React.FC<{
  primaryDomain?: string;
  altDomains?: string[];
  alt: string;
  wrapperClassName: string;
  imgContainerClassName?: string;
  renderFallback: () => React.ReactNode;
}> = ({
  primaryDomain,
  altDomains,
  alt,
  wrapperClassName,
  imgContainerClassName = 'w-full h-full rounded-full bg-white p-[1px] ring-1 ring-black/10 dark:ring-white/15 overflow-hidden flex items-center justify-center',
  renderFallback,
}) => {
  const candidates = buildFaviconCandidates(primaryDomain, altDomains);
  const candidateKey = candidates.join('|');
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [candidateKey]);

  const activeUrl = candidates[candidateIdx];

  const handleAdvance = () => {
    setCandidateIdx((prev) => prev + 1);
  };

  return (
    <span className={`inline-flex items-center justify-center shrink-0 select-none ${wrapperClassName}`}>
      {activeUrl ? (
        <span className={imgContainerClassName}>
          <img
            key={activeUrl}
            src={activeUrl}
            alt={alt}
            loading="eager"
            referrerPolicy="no-referrer"
            onError={handleAdvance}
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth === 0 || e.currentTarget.naturalHeight === 0) {
                handleAdvance();
              }
            }}
            className="w-full h-full object-contain rounded-[inherit]"
          />
        </span>
      ) : (
        renderFallback()
      )}
    </span>
  );
};

export const UpiAppLogo: React.FC<{
  appId: PaymentAppPreference;
  customAppName?: string;
  className?: string;
}> = ({ appId, customAppName, className = 'w-5 h-5' }) => {
  const matchedOther =
    appId === 'other' && customAppName && customAppName.trim().length > 0
      ? resolveOtherUpiApp(customAppName)
      : null;

  if (appId === 'other') {
    if (matchedOther) {
      return (
        <FaviconOrFallback
          primaryDomain={matchedOther.domain}
          altDomains={matchedOther.altDomains}
          alt={`${matchedOther.name} icon`}
          wrapperClassName={className}
          renderFallback={() =>
            matchedOther.mappedPreference
              ? renderBuiltInUpiAppSvg(matchedOther.mappedPreference, 'w-full h-full')
              : renderCustomOtherUpiSvg(
                  matchedOther.id,
                  'w-full h-full',
                  matchedOther.shortCode,
                  matchedOther.brandColor
                )
          }
        />
      );
    }

    const cleanInitials = customAppName
      ? customAppName
          .trim()
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 2)
          .toUpperCase() || 'UP'
      : '';
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill={cleanInitials ? '#4F46E5' : '#6D28D9'} />
          {cleanInitials ? (
            <text
              x="16"
              y="19.8"
              textAnchor="middle"
              fill="#FFFFFF"
              fontWeight="800"
              fontSize="10.5"
              fontFamily="sans-serif"
            >
              {cleanInitials}
            </text>
          ) : (
            <path d="M11 11.5 16.5 16 11 20.5v-9Zm6 0L22.5 16 17 20.5v-9Z" fill="#FFFFFF" />
          )}
        </svg>
      </span>
    );
  }

  const domain = UPI_DOMAINS[appId] || '';
  return (
    <FaviconOrFallback
      primaryDomain={domain}
      alt={`${appId} UPI icon`}
      wrapperClassName={className}
      renderFallback={() => renderBuiltInUpiAppSvg(appId, 'w-full h-full')}
    />
  );
};

function renderBankCustomSvg(bankCode: string, sizeClass: string, color: string, label: string) {
  switch (bankCode) {
    case 'SBI':
      // Official SBI circular emblem with the signature white central keyhole & bottom slot
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="sbiGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00B5EF" />
              <stop offset="100%" stopColor="#004C97" />
            </linearGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill="url(#sbiGrad)" />
          <circle cx="18" cy="15.2" r="4.5" fill="#FFFFFF" />
          <rect x="16.2" y="18.2" width="3.6" height="16.8" fill="#FFFFFF" />
        </svg>
      );
    case 'HDFC':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="7" fill="#004C8F" />
          <rect x="7" y="7" width="22" height="22" rx="3" fill="#ED232A" />
          <rect x="16.5" y="7" width="3" height="22" fill="#FFFFFF" />
          <rect x="7" y="16.5" width="22" height="3" fill="#FFFFFF" />
          <rect x="12.5" y="12.5" width="11" height="11" fill="#004C8F" />
        </svg>
      );
    case 'ICICI':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <circle cx="18" cy="18" r="17" fill="#B02A30" />
          <circle cx="18" cy="18" r="14" fill="#F37021" />
          <circle cx="18" cy="11.2" r="2.2" fill="#FFFFFF" />
          <rect x="15.8" y="15.2" width="4.4" height="11.2" rx="2.2" fill="#FFFFFF" />
        </svg>
      );
    case 'AXIS':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="8" fill="#97144D" />
          <path d="M18 7.5 27.5 26H22l-4-8-4 8H8.5L18 7.5Z" fill="#FFFFFF" />
        </svg>
      );
    case 'KOTAK':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <circle cx="18" cy="18" r="17" fill="#ED1C24" />
          <path
            d="M11 13.5c1.5-2.2 3.8-3.2 7-3.2s5.5 1 7 3.2c-1.5 2.2-3.8 3.2-7 3.2s-5.5-1-7-3.2Zm0 9c1.5-2.2 3.8-3.2 7-3.2s5.5 1 7 3.2c-1.5 2.2-3.8 3.2-7 3.2s-5.5-1-7-3.2Z"
            fill="#FFFFFF"
          />
          <circle cx="18" cy="18" r="2.4" fill="#003366" />
        </svg>
      );
    case 'PNB':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="8" fill="#A20A3A" />
          <path d="M9 11h18v14H9V11Z" fill="none" stroke="#FACC15" strokeWidth="2.2" />
          <text x="18" y="21.5" textAnchor="middle" fill="#FACC15" fontWeight="900" fontSize="9.5" fontFamily="sans-serif">
            PNB
          </text>
        </svg>
      );
    case 'BOB':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <circle cx="18" cy="18" r="17" fill="#F26522" />
          <path
            d="M10 13.5h5.2c1.8 0 2.8.8 2.8 2 0 1-.6 1.7-1.6 2 1.2.3 1.9 1.1 1.9 2.2 0 1.4-1.2 2.3-3.1 2.3H10v-8.5Zm10.5 0H26v8.5h-5.5v-8.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'CANARA':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <circle cx="18" cy="18" r="17" fill="#008FD5" />
          <polygon points="18,7 28,25 8,25" fill="#FACC15" />
          <polygon points="18,12 23.5,22 12.5,22" fill="#008FD5" />
        </svg>
      );
    case 'YES':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="8" fill="#005197" />
          <circle cx="25" cy="11" r="3" fill="#ED1C24" />
          <text x="17" y="22.5" textAnchor="middle" fill="#FFFFFF" fontWeight="900" fontSize="11" fontFamily="sans-serif">
            YES
          </text>
        </svg>
      );
    case 'IDFC':
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="8" fill="#9D1D27" />
          <text x="18" y="21.5" textAnchor="middle" fill="#FFFFFF" fontWeight="900" fontSize="10" fontFamily="sans-serif">
            IDFC
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="9" fill={color} />
          <path
            d="M8.5 14 18 8.5 27.5 14H8.5ZM10.5 15.5h15v1.8h-15v-1.8Zm0 9.5h15v2h-15v-2Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <text
            x="18"
            y="23"
            textAnchor="middle"
            fill="#FFFFFF"
            fontWeight="900"
            fontSize={label.length >= 4 ? '6.8' : '8'}
            fontFamily="sans-serif"
          >
            {label}
          </text>
        </svg>
      );
  }
}

export const BankBrandIcon: React.FC<{
  bank: IndianBankEntry | null;
  fallbackLabel?: string;
  themeColor?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ bank, fallbackLabel, themeColor, size = 'md' }) => {
  const bankCode = bank?.code?.toUpperCase() || '';
  const color = bank?.themeColor || themeColor || '#1E64D8';
  const label =
    bank?.shortLabel.slice(0, 5) ||
    (fallbackLabel || 'BNK')
      .replace(/[^A-Za-z&]/g, '')
      .slice(0, 4)
      .toUpperCase() ||
    'BNK';

  const dims =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'sm'
        ? 'w-6 h-6'
        : 'w-9 h-9';

  const containerRadius =
    size === 'lg'
      ? 'w-full h-full rounded-xl bg-white p-1.5 ring-1 ring-black/10 dark:ring-white/15 shadow-xs overflow-hidden flex items-center justify-center'
      : 'w-full h-full rounded-lg bg-white p-0.5 ring-1 ring-black/10 dark:ring-white/15 overflow-hidden flex items-center justify-center';

  return (
    <FaviconOrFallback
      primaryDomain={bank?.domain}
      altDomains={bank?.altDomains}
      alt={`${bank?.canonicalName || fallbackLabel || 'Bank'} logo`}
      wrapperClassName={dims}
      imgContainerClassName={containerRadius}
      renderFallback={() =>
        renderBankCustomSvg(bankCode, 'w-full h-full drop-shadow-xs', color, label)
      }
    />
  );
};
