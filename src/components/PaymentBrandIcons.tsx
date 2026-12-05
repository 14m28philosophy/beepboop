import React, { useState } from 'react';
import { PaymentAppPreference } from '../types/chat';
import { IndianBankEntry } from '../data/indianBanks';

const BANK_DOMAINS: Record<string, string> = {
  SBI: 'statebank.sbi',
  HDFC: 'hdfcbank.com',
  ICICI: 'icicibank.com',
  AXIS: 'axisbank.com',
  KOTAK: 'kotak.com',
  PNB: 'pnbindia.in',
  BOB: 'bankofbaroda.in',
  CANARA: 'canarabank.com',
  UNION: 'unionbankofindia.co.in',
  INDUSIND: 'indusind.com',
  YES: 'yesbank.in',
  IDFC: 'idfcfirstbank.com',
  FEDERAL: 'federalbank.co.in',
  JK: 'jkbank.com',
  INDIAN: 'indianbank.in',
  BOI: 'bankofindia.co.in',
  CENTRAL: 'centralbankofindia.co.in',
  IOB: 'iob.in',
  UCO: 'ucobank.com',
  MAHA: 'bankofmaharashtra.in',
  RBL: 'rblbank.com',
  BANDHAN: 'bandhanbank.com',
  SIB: 'southindianbank.com',
  KARNATAKA: 'karnatakabank.com',
  KVB: 'kvb.co.in',
  CUB: 'cityunionbank.com',
  AU: 'aubank.in',
  EQUITAS: 'equitasbank.com',
  AIRTEL: 'airtel.in',
  IPPB: 'ippbonline.com',
  PAYTMPAY: 'paytm.com',
  JIO: 'jiopaymentsbank.com',
  DBS: 'dbs.com',
  SC: 'sc.com',
};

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

export const UpiAppLogo: React.FC<{
  appId: PaymentAppPreference;
  customAppName?: string;
  className?: string;
}> = ({ appId, customAppName, className = 'w-5 h-5' }) => {
  const [imgError, setImgError] = useState(false);

  // Determine domain for Google Favicon Service
  let domain = UPI_DOMAINS[appId] || '';
  if (appId === 'other') {
    if (customAppName && customAppName.trim().length > 0) {
      const cleaned = customAppName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      domain = `${cleaned}.com`;
    } else {
      domain = '';
    }
  }

  const faviconUrl = domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : null;

  // Render SVG fallback if image fails or for standard cases where vector is preferred
  const renderFallbackSvg = () => {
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
      case 'other':
        return (
          <span className="inline-flex items-center justify-center w-full h-full rounded-full bg-purple-600 text-white font-bold text-[10px]">
            {customAppName ? customAppName.slice(0, 2).toUpperCase() : 'UPI'}
          </span>
        );
      case 'any':
      default:
        return (
          <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
            <circle cx="16" cy="16" r="15" fill="#10B981" />
            <path
              d="M10.5 12.5 15.5 16l-5 3.5v-7Zm6.5 0L22 16l-5 3.5v-7Z"
              fill="#FFFFFF"
            />
          </svg>
        );
    }
  };

  if (imgError || !faviconUrl) {
    return <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>{renderFallbackSvg()}</span>;
  }

  return (
    <img
      src={faviconUrl}
      alt={customAppName || appId}
      className={`rounded-full object-contain bg-white shadow-xs shrink-0 ${className}`}
      onError={() => setImgError(true)}
    />
  );
};

export const BankBrandIcon: React.FC<{
  bank: IndianBankEntry | null;
  fallbackLabel?: string;
  themeColor?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ bank, fallbackLabel, themeColor, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  const bankCode = bank?.code?.toUpperCase() || '';
  const bankDomain = BANK_DOMAINS[bankCode] || (bank?.canonicalName ? `${bank.canonicalName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com` : null);
  const faviconUrl = bankDomain ? `https://www.google.com/s2/favicons?domain=${bankDomain}&sz=64` : null;

  const color = bank?.themeColor || themeColor || '#6D28D9';
  const label =
    bank?.shortLabel.slice(0, 4) ||
    (fallbackLabel || 'BANK')
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() ||
    'BNK';

  const dims =
    size === 'lg'
      ? 'w-14 h-14 text-xs'
      : size === 'sm'
        ? 'w-6 h-6 text-[8px]'
        : 'w-9 h-9 text-[10px]';

  if (faviconUrl && !imgError) {
    return (
      <img
        src={faviconUrl}
        alt={bank?.canonicalName || label}
        className={`${dims} rounded-2xl object-contain bg-white p-0.5 shadow-sm shrink-0`}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <span
      className={`${dims} rounded-2xl inline-flex flex-col items-center justify-center font-black tracking-tight text-white shadow-sm shrink-0 select-none`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 14" className={size === 'lg' ? 'w-7 h-4 mb-0.5' : 'w-4 h-2.5'} fill="none">
        <path d="M2 6L12 1.5L22 6H2Z" fill="currentColor" fillOpacity="0.95" />
        <path d="M4.5 7.5V11.5M9.5 7.5V11.5M14.5 7.5V11.5M19.5 7.5V11.5M2.5 12.5H21.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="leading-none">{label}</span>
    </span>
  );
};

