import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { reauthenticateWithPopup } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  clearOwnPaymentMethod,
  computePaymentPinHash,
  fetchOwnPaymentMethod,
  fetchOwnVerifiedEmail,
  saveOwnPaymentMethod,
  updateOwnPaymentPin,
} from '../services/communityFirestore';
import {
  MemberPaymentProfile,
  MemberProfile,
  PaymentAppPreference,
} from '../types/chat';
import { resolveIndianBank } from '../data/indianBanks';
import { BankBrandIcon, UpiAppLogo } from './PaymentBrandIcons';
import {
  playPaymentErrorSound,
  playPaymentSavedSuccessSound,
  unlockCueAudio,
} from '../utils/callSounds';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface PaymentSetupPageProps {
  member: MemberProfile;
  onPaymentConfiguredChange: (configured: boolean, integrityHash?: string) => void;
  onNavigateToPayment?: () => void;
  onBack: () => void;
}

interface LiveIfscResult {
  ifsc: string;
  bank: string;
  bankCode: string;
  branch: string;
  centre: string;
  city: string;
  district: string;
  state: string;
  address: string;
  upi: boolean;
  imps: boolean;
  neft: boolean;
  rtgs: boolean;
}

type HintTone = '' | 'ok' | 'err' | 'warn';
type ForgotPinStage = 'none' | 'proof' | 'reset_pin';
type PinModalPurpose = 'change' | 'remove';
type PinModalStage = 'current' | 'forgot' | 'new';

interface VerifyOverlayState {
  stage: 'verifying' | 'success' | 'failed';
  percent: number;
  titleText: string;
  statusText: string;
  bankNameForLogo: string;
  bankCodeForLogo: string;
  showContinue: boolean;
}

const MAX_CONSECUTIVE_GAP_MS = 20_000;
const REQUIRED_WRONG_STREAK = 7;

const DIRECT_BANK_HANDLES: Record<string, string> = {
  sbi: 'State Bank of India',
  hdfcbank: 'HDFC Bank',
  icici: 'ICICI Bank',
  axisbank: 'Axis Bank',
  pnb: 'Punjab National Bank',
  punjabnationalbank: 'Punjab National Bank',
  barodampay: 'Bank of Baroda',
  bob: 'Bank of Baroda',
  cnrb: 'Canara Bank',
  canara: 'Canara Bank',
  kotak: 'Kotak Mahindra Bank',
  unionbank: 'Union Bank of India',
  federal: 'Federal Bank',
  idfc: 'IDFC FIRST Bank',
  indus: 'IndusInd Bank',
  jio: 'Jio Payments Bank',
  airtel: 'Airtel Payments Bank',
};

const AGGREGATOR_APP_HANDLES: Record<string, string> = {
  okaxis: 'Google Pay',
  oksbi: 'Google Pay',
  okhdfcbank: 'Google Pay',
  okicici: 'Google Pay',
  okkotak: 'Google Pay',
  ybl: 'PhonePe',
  ibl: 'PhonePe',
  axl: 'PhonePe',
  paytm: 'Paytm',
  ptyes: 'Paytm',
  ptsbi: 'Paytm',
  pthdfc: 'Paytm',
  ptaxis: 'Paytm',
  apl: 'Amazon Pay',
  rapl: 'Amazon Pay',
  yapl: 'Amazon Pay',
  amazonpay: 'Amazon Pay',
  upi: 'BHIM',
};

const BANK_PREFIX_MAP: Record<string, string> = {
  'State Bank of India': 'SBIN',
  'HDFC Bank': 'HDFC',
  'ICICI Bank': 'ICIC',
  'Axis Bank': 'UTIB',
  'Punjab National Bank': 'PUNB',
  'Bank of Baroda': 'BARB',
  'Canara Bank': 'CNRB',
  'Kotak Mahindra Bank': 'KKBK',
  'Union Bank of India': 'UBIN',
  'Yes Bank': 'YESB',
  'IndusInd Bank': 'INDB',
  'Paytm Payments Bank': 'PYTM',
  'IDFC FIRST Bank': 'IDFB',
  'Federal Bank': 'FDRL',
};

const EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'rediffmail.com',
]);

const TYPO_MAP: Record<string, string> = {
  oksbii: 'oksbi',
  oksbi1: 'oksbi',
  okhdfc: 'okhdfcbank',
  okicic: 'okicici',
  okaxisbank: 'okaxis',
  gpay: 'oksbi / @okicici',
  googlepay: 'oksbi / @okicici',
  phonepe: 'ybl / @ibl',
  paytmcom: 'paytm',
};

const BANNED_NAME_WORDS = new Set([
  'test',
  'demo',
  'fake',
  'abcd',
  'asdf',
  'qwer',
  'xyz',
  'user',
  'name',
  'unknown',
  'none',
  'admin',
  'sample',
  'null',
  'abc',
  'qwerty',
  'wrong',
]);

function normalizeBankCompare(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeTextCompare(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function checkUpiInputQuality(rawVal: string): {
  valid: boolean;
  empty?: boolean;
  handle?: string;
  custom?: boolean;
  tone: HintTone;
  inputClass: '' | 'err' | 'warn' | 'ok';
  hintText: string;
  reason?: string;
} {
  const value = rawVal.trim().toLowerCase();
  if (!value) {
    return {
      valid: false,
      empty: true,
      tone: '',
      inputClass: '',
      hintText: 'Example: yourname@oksbi, yourname@ybl, or yourname@okicici.',
    };
  }
  if (/\s/.test(rawVal)) {
    return {
      valid: false,
      tone: 'err',
      inputClass: 'err',
      hintText: 'Alert: Spaces are not allowed in a UPI ID.',
      reason: 'Spaces are not allowed in a UPI ID.',
    };
  }
  const parts = value.split('@');
  if (parts.length === 2 && EMAIL_DOMAINS.has(parts[1])) {
    return {
      valid: false,
      tone: 'err',
      inputClass: 'err',
      hintText: `Alert: That looks like an email (@${parts[1]}), not a UPI ID.`,
      reason: 'You entered an email address instead of a UPI ID.',
    };
  }
  if (parts.length === 2) {
    const h = parts[1].split('.')[0];
    if (TYPO_MAP[h]) {
      return {
        valid: false,
        tone: 'warn',
        inputClass: 'warn',
        hintText: `Alert: Possible typo @${h} — did you mean @${TYPO_MAP[h]}?`,
        reason: `Possible typo in UPI handle (@${h}). Did you mean @${TYPO_MAP[h]}?`,
      };
    }
  }
  const match = value.match(/^[a-z0-9._-]+@([a-z0-9.-]+)$/);
  if (!match) {
    return {
      valid: false,
      tone: 'warn',
      inputClass: 'warn',
      hintText: 'Alert: Enter a valid UPI ID format (example: name@oksbi).',
      reason: 'Enter a valid UPI ID format (example: name@oksbi).',
    };
  }
  const handle = match[1].split('.')[0];
  if (!DIRECT_BANK_HANDLES[handle] && !AGGREGATOR_APP_HANDLES[handle]) {
    return {
      valid: true,
      handle,
      custom: true,
      tone: 'warn',
      inputClass: 'warn',
      hintText: `Notice: @${handle} is a custom/uncommon handle. Double-check spelling.`,
    };
  }
  return {
    valid: true,
    handle,
    custom: false,
    tone: 'ok',
    inputClass: 'ok',
    hintText: `Valid UPI ID format (@${handle}).`,
  };
}

function validateHolderName(rawName: string): string {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (name.length < 3) {
    return 'Invalid account holder name. Please enter your full name (at least 3 characters).';
  }
  if (/[^a-zA-Z.\s'-]/.test(name)) {
    return 'Invalid account holder name. Numbers and special symbols are not allowed.';
  }
  const parts = name.split(' ').filter((p) => p.replace(/\./g, '').length > 0);
  if (parts.length < 2) {
    return 'Invalid account holder name. Enter both your first and last name as on your bank passbook.';
  }
  for (const p of parts) {
    const clean = p.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length < 2 && !p.endsWith('.')) {
      return 'Invalid account holder name. Each name part must be at least 2 letters.';
    }
    if (BANNED_NAME_WORDS.has(clean)) {
      return `Invalid account holder name ("${p}"). Please enter your real bank passbook name.`;
    }
    if (/(.)\1{2,}/.test(clean)) {
      return 'Invalid account holder name. Repeated gibberish characters are not allowed.';
    }
  }
  return '';
}

function checkNameUpiConsistency(fullName: string, upiId: string): string {
  const local = (upiId.split('@')[0] || '').toLowerCase();
  const alphaOnly = local.replace(/[^a-z]/g, '');
  if (alphaOnly.length < 3 || /^\d{8,}/.test(local)) return '';
  const upiWords = local.split(/[^a-z]+/).filter((w) => w.length >= 3);
  if (!upiWords.length) return '';
  const nameWords = fullName
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 2);
  const joinedName = nameWords.join('');
  const allWordsMatch = upiWords.every(
    (uw) =>
      nameWords.some((nw) => nw === uw || nw.startsWith(uw) || uw.startsWith(nw)) ||
      joinedName.includes(uw)
  );
  if (!allWordsMatch) {
    return 'Name and UPI ID mismatch: Your entered name does not match this UPI ID. Please check either your full name or your UPI ID.';
  }
  return '';
}

function mapAppLabelToPreference(appLabel: string): {
  preferredApp: PaymentAppPreference;
  otherUpiApp: string;
} {
  switch (appLabel) {
    case 'Google Pay':
      return { preferredApp: 'gpay', otherUpiApp: '' };
    case 'PhonePe':
      return { preferredApp: 'phonepe', otherUpiApp: '' };
    case 'Paytm':
      return { preferredApp: 'paytm', otherUpiApp: '' };
    case 'Amazon Pay':
      return { preferredApp: 'amazonpay', otherUpiApp: '' };
    case 'BHIM':
    case 'BHIM UPI':
      return { preferredApp: 'bhim', otherUpiApp: '' };
    case 'CRED Pay':
      return { preferredApp: 'cred', otherUpiApp: '' };
    case 'WhatsApp Pay':
      return { preferredApp: 'whatsapp', otherUpiApp: '' };
    case 'Super.Money':
      return { preferredApp: 'supermoney', otherUpiApp: '' };
    case 'Navi UPI':
      return { preferredApp: 'navi', otherUpiApp: '' };
    case 'Bank UPI App':
      return { preferredApp: 'other', otherUpiApp: 'Bank UPI App' };
    case 'Custom / Merchant UPI':
      return { preferredApp: 'other', otherUpiApp: 'Custom / Merchant UPI' };
    default:
      return { preferredApp: 'any', otherUpiApp: '' };
  }
}

function mapPreferenceToAppLabel(
  pref?: PaymentAppPreference,
  otherUpiApp?: string
): string {
  switch (pref) {
    case 'gpay':
      return 'Google Pay';
    case 'phonepe':
      return 'PhonePe';
    case 'paytm':
      return 'Paytm';
    case 'amazonpay':
      return 'Amazon Pay';
    case 'bhim':
      return 'BHIM';
    case 'cred':
      return 'CRED Pay';
    case 'whatsapp':
      return 'WhatsApp Pay';
    case 'supermoney':
      return 'Super.Money';
    case 'navi':
      return 'Navi UPI';
    case 'other':
      return otherUpiApp?.trim() || 'Custom / Merchant UPI';
    default:
      return '';
  }
}

function hintToneClass(tone: HintTone): string {
  if (tone === 'ok') return 'text-[#12805C] font-semibold';
  if (tone === 'err') return 'text-[#B42318] font-semibold';
  if (tone === 'warn') return 'text-[#9A5B13] font-semibold';
  return 'text-[#66728C]';
}

/* ---------- Bespoke Section Watermark Artworks (exact SVG vectors from reference HTML) ---------- */
const SectionWatermark: React.FC<{
  kind: 'hero' | 'holder' | 'bank' | 'app' | 'pin' | 'confirm';
}> = ({ kind }) => {
  if (kind === 'hero') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 420 240"
        fill="none"
        className="pointer-events-none select-none absolute z-0 right-2 top-[18px] w-[min(92%,360px)] h-[200px] opacity-[0.17]"
      >
        <defs>
          <linearGradient id="wmHeroGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2856A6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <circle
          cx="290"
          cy="118"
          r="98"
          stroke="#2856A6"
          strokeWidth="1.2"
          strokeDasharray="3 6"
          opacity="0.55"
        />
        <circle
          cx="290"
          cy="118"
          r="76"
          fill="url(#wmHeroGrad)"
          stroke="#2856A6"
          strokeWidth="1.5"
          opacity="0.7"
        />
        <polygon
          points="290,54 344,86 344,150 290,182 236,150 236,86"
          stroke="#6D28D9"
          strokeWidth="1.3"
          opacity="0.45"
        />
        <path
          d="M270 92h40M270 106h40M282 92c18 0 18 24 0 24h-12l34 32"
          stroke="#2856A6"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.88"
        />
        <path
          d="M18 175 Q110 128 205 162 T395 138"
          stroke="#2856A6"
          strokeWidth="1.5"
          opacity="0.4"
        />
        <path
          d="M18 192 Q115 148 210 178 T395 156"
          stroke="#6D28D9"
          strokeWidth="1.1"
          strokeDasharray="4 5"
          opacity="0.35"
        />
        <circle
          cx="92"
          cy="74"
          r="24"
          stroke="#2856A6"
          strokeWidth="1.1"
          strokeDasharray="2 5"
          opacity="0.35"
        />
      </svg>
    );
  }

  if (kind === 'holder') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 280 220"
        fill="none"
        className="pointer-events-none select-none absolute z-0 right-3.5 bottom-3 w-[210px] h-[175px] opacity-[0.15]"
      >
        <defs>
          <linearGradient id="wmHolderGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2856A6" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <rect
          x="34"
          y="42"
          width="212"
          height="136"
          rx="20"
          fill="url(#wmHolderGrad)"
          stroke="#2856A6"
          strokeWidth="1.8"
          opacity="0.8"
        />
        <rect
          x="46"
          y="54"
          width="188"
          height="112"
          rx="13"
          stroke="#2856A6"
          strokeWidth="1"
          strokeDasharray="3 5"
          opacity="0.45"
        />
        <circle cx="92" cy="96" r="20" stroke="#2856A6" strokeWidth="1.8" opacity="0.85" />
        <path
          d="M64 142c4-18 15-26 28-26s24 8 28 26"
          stroke="#2856A6"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M138 84h70M138 104h56M138 124h42"
          stroke="#2856A6"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.65"
        />
        <circle
          cx="208"
          cy="140"
          r="16"
          fill="#fff"
          fillOpacity="0.35"
          stroke="#6D28D9"
          strokeWidth="1.6"
          opacity="0.85"
        />
        <path
          d="M201 140l5 5 10-10"
          stroke="#6D28D9"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
      </svg>
    );
  }

  if (kind === 'bank') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 280 220"
        fill="none"
        className="pointer-events-none select-none absolute z-0 right-3.5 bottom-3 w-[210px] h-[175px] opacity-[0.15]"
      >
        <circle
          cx="140"
          cy="110"
          r="92"
          stroke="#2856A6"
          strokeWidth="1.2"
          strokeDasharray="3 6"
          opacity="0.45"
        />
        <path
          d="M56 80 L140 34 L224 80 Z"
          fill="#2856A6"
          fillOpacity="0.08"
          stroke="#2856A6"
          strokeWidth="1.9"
          strokeLinejoin="round"
          opacity="0.85"
        />
        <path
          d="M74 92v66M106 92v66M174 92v66M206 92v66"
          stroke="#2856A6"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path
          d="M48 168h184M38 182h204"
          stroke="#2856A6"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle
          cx="140"
          cy="126"
          r="22"
          fill="#6D28D9"
          fillOpacity="0.07"
          stroke="#6D28D9"
          strokeWidth="1.8"
          opacity="0.85"
        />
        <path
          d="M132 117h16M132 124h16M136 117c8 0 8 11 0 11h-4l13 11"
          stroke="#6D28D9"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
        <circle cx="56" cy="54" r="5" stroke="#2856A6" strokeWidth="1.5" opacity="0.5" />
        <circle cx="224" cy="54" r="5" stroke="#2856A6" strokeWidth="1.5" opacity="0.5" />
      </svg>
    );
  }

  if (kind === 'app') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 280 220"
        fill="none"
        className="pointer-events-none select-none absolute z-0 right-3.5 bottom-3 w-[210px] h-[175px] opacity-[0.15]"
      >
        <circle
          cx="140"
          cy="110"
          r="88"
          stroke="#2856A6"
          strokeWidth="1.2"
          strokeDasharray="4 6"
          opacity="0.45"
        />
        <rect
          x="94"
          y="28"
          width="92"
          height="164"
          rx="18"
          fill="#2856A6"
          fillOpacity="0.06"
          stroke="#2856A6"
          strokeWidth="1.9"
          opacity="0.85"
        />
        <path
          d="M124 42h32"
          stroke="#2856A6"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.6"
        />
        <rect
          x="114"
          y="68"
          width="52"
          height="52"
          rx="10"
          stroke="#6D28D9"
          strokeWidth="1.7"
          opacity="0.8"
        />
        <path
          d="M125 94l10 10 20-21"
          stroke="#6D28D9"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
        <path
          d="M114 140h52M124 154h32"
          stroke="#2856A6"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M68 86a42 42 0 0 0 0 48M212 86a42 42 0 0 1 0 48"
          stroke="#6D28D9"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>
    );
  }

  if (kind === 'pin') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 280 220"
        fill="none"
        className="pointer-events-none select-none absolute z-0 right-3.5 bottom-3 w-[210px] h-[175px] opacity-[0.15]"
      >
        <circle
          cx="140"
          cy="110"
          r="92"
          stroke="#2856A6"
          strokeWidth="1.2"
          strokeDasharray="3 7"
          opacity="0.42"
        />
        <path
          d="M140 24 L212 52 V108 C212 154 180 184 140 198 C100 184 68 154 68 108 V52 Z"
          fill="#2856A6"
          fillOpacity="0.06"
          stroke="#2856A6"
          strokeWidth="1.9"
          strokeLinejoin="round"
          opacity="0.85"
        />
        <rect
          x="104"
          y="96"
          width="72"
          height="54"
          rx="12"
          stroke="#2856A6"
          strokeWidth="1.8"
          opacity="0.85"
        />
        <path
          d="M120 96V78a20 20 0 0 1 40 0v18"
          stroke="#2856A6"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.85"
        />
        <circle cx="122" cy="123" r="3.5" fill="#6D28D9" opacity="0.75" />
        <circle cx="134" cy="123" r="3.5" fill="#6D28D9" opacity="0.75" />
        <circle cx="146" cy="123" r="3.5" fill="#6D28D9" opacity="0.75" />
        <circle cx="158" cy="123" r="3.5" fill="#6D28D9" opacity="0.75" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 280 220"
      fill="none"
      className="pointer-events-none select-none absolute z-0 right-3.5 bottom-3 w-[210px] h-[175px] opacity-[0.17]"
    >
      <circle
        cx="140"
        cy="110"
        r="88"
        stroke="#0F766E"
        strokeWidth="1.3"
        strokeDasharray="4 6"
        opacity="0.5"
      />
      <circle
        cx="140"
        cy="110"
        r="64"
        fill="#0F766E"
        fillOpacity="0.08"
        stroke="#0F766E"
        strokeWidth="2"
        opacity="0.88"
      />
      <circle
        cx="140"
        cy="110"
        r="50"
        stroke="#0F766E"
        strokeWidth="1.2"
        strokeDasharray="2 5"
        opacity="0.55"
      />
      <path
        d="M112 111l19 19 38-40"
        stroke="#0F766E"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.92"
      />
      <path
        d="M140 16v14M140 190v14M46 110h14M220 110h14"
        stroke="#0F766E"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
};

/* ---------- Exact Mascot Character Illustrations from Reference HTML ---------- */
const MascotCharacter: React.FC<{
  variant: 'hero' | 'holder' | 'bank' | 'app' | 'pin' | 'confirm';
  flipped?: boolean;
}> = ({ variant, flipped = false }) => {
  const posClass = flipped
    ? 'w-[124px] shrink-0 select-none relative z-[2] -scale-x-100 -ml-2.5'
    : 'w-[124px] shrink-0 select-none relative z-[2] -mr-2.5';

  if (variant === 'hero') {
    return (
      <svg
        className={posClass}
        viewBox="12 2 118 170"
        aria-hidden="true"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
        <path d="M46 108h28l5 46H66l-6-32-6 32H41z" fill="#DDD0FA" />
        <path d="M45 126h10M65 126h10" strokeWidth="1.5" opacity=".6" />
        <path d="M51 153v8H32c0-6 5-9 12-9l7 1z" fill="#fff" />
        <path d="M32 161h19v3H32z" fill="#6D28D9" />
        <path d="M37 156l3 2M41 155l3 2" strokeWidth="1.4" />
        <path d="M69 153v8h19c0-6-5-9-12-9l-7 1z" fill="#fff" />
        <path d="M69 161h19v3H69z" fill="#6D28D9" />
        <path d="M83 156l-3 2M79 155l-3 2" strokeWidth="1.4" />
        <path d="M44 112q-4-32 6-38h20q10 6 6 38z" fill="#fff" />
        <path d="M50 96h20v12H50z" fill="#F5F3FF" strokeWidth="1.6" />
        <path d="M49 74q11 16 22 0" />
        <path d="M55 82v12M65 82v12" />
        <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
        <path d="M46 82L34 100l3 14" stroke="#fff" strokeWidth="7" />
        <path
          d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="2"
        />
        <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
        <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
        <path d="M74 82l14 14 19-3" stroke="#fff" strokeWidth="7" />
        <path
          d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="1.9"
        />
        <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
        <path d="M55 60h10v14H55z" fill="#fff" />
        <circle cx="39" cy="45" r="4" fill="#fff" />
        <circle cx="81" cy="45" r="4" fill="#fff" />
        <circle cx="60" cy="43" r="21" fill="#fff" />
        <ellipse cx="47" cy="49" rx="3.2" ry="1.8" fill="#F9A8D4" stroke="none" opacity=".6" />
        <ellipse cx="73" cy="49" rx="3.2" ry="1.8" fill="#F9A8D4" stroke="none" opacity=".6" />
        <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
        <circle cx="52" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="52.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <circle cx="68" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="68.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <path d="M60 45l-2 6h3" strokeWidth="1.5" />
        <path d="M53 55q7 6 14 0" />
        <path d="M39 40Q36 16 60 18q26-4 22 24-10-3-14-13-10 10-29 11z" fill="#DDD0FA" />
        <path d="M37 44C34 6 86 6 83 44" />
        <path d="M34 39h7v14h-7zM79 39h7v14h-7z" fill="#6D28D9" />
      </svg>
    );
  }

  if (variant === 'holder') {
    return (
      <svg
        className={posClass}
        viewBox="12 2 118 170"
        aria-hidden="true"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
        <circle cx="79" cy="28" r="11" fill="#DDD0FA" />
        <path d="M74 24q5-4 10 0" strokeWidth="1.4" />
        <path d="M46 106h28l10 51H36z" fill="#DDD0FA" />
        <path d="M38 150h44M39 145h42" strokeWidth="1.4" />
        <path d="M55 120l-4 37M63 120l-1 37" strokeWidth="1.5" />
        <path d="M46 157v5H34c1-3 5-5 12-5zM74 157v5h12c-1-3-5-5-12-5z" fill="#fff" />
        <path d="M33 163h18M69 163h18" strokeWidth="2.4" />
        <path d="M38 159l6 3M44 159l-4 3M82 159l-6 3M76 159l4 3" strokeWidth="1.4" />
        <path d="M46 76q14-6 28 0l-1 32H47z" fill="#fff" />
        <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
        <path d="M46 82L34 100l3 14" stroke="#fff" strokeWidth="7" />
        <path
          d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="2"
        />
        <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
        <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
        <path d="M74 82l14 14 19-3" stroke="#fff" strokeWidth="7" />
        <path
          d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="1.9"
        />
        <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
        <path d="M46 76l12-2 18 36 4 34-14-6-6-28z" fill="#F1EBFD" />
        <path d="M52 76l20 40 3 24" strokeWidth="1.5" />
        <path d="M55 60h10v14H55z" fill="#fff" />
        <circle cx="39" cy="45" r="4" fill="#fff" />
        <circle cx="81" cy="45" r="4" fill="#fff" />
        <circle cx="60" cy="43" r="21" fill="#fff" />
        <ellipse cx="47" cy="49" rx="3.2" ry="1.8" fill="#F9A8D4" stroke="none" opacity=".6" />
        <ellipse cx="73" cy="49" rx="3.2" ry="1.8" fill="#F9A8D4" stroke="none" opacity=".6" />
        <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
        <circle cx="52" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="52.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <circle cx="68" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="68.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <path d="M60 45l-2 6h3" strokeWidth="1.5" />
        <path d="M53 55q7 6 14 0" />
        <circle cx="60" cy="33" r="2" fill="#6D28D9" stroke="none" />
        <circle cx="39" cy="53" r="3" fill="#DDD0FA" strokeWidth="1.5" />
        <circle cx="81" cy="53" r="3" fill="#DDD0FA" strokeWidth="1.5" />
        <path d="M39 45Q34 18 60 19q26-1 21 26-8-16-21-21-13 5-21 21z" fill="#DDD0FA" />
      </svg>
    );
  }

  if (variant === 'bank') {
    return (
      <svg
        className={posClass}
        viewBox="12 2 118 170"
        aria-hidden="true"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
        <path d="M46 108h28l5 47H66l-6-33-6 33H41z" fill="#fff" />
        <path d="M51 155v8H32q-2-5 2-8c3 3 7 0 11 0z" fill="#C4B5FD" />
        <path d="M69 155v8h19q2-5-2-8c-3 3-7 0-11 0z" fill="#C4B5FD" />
        <path d="M36 160h9M75 160h9" strokeWidth="1.3" />
        <path d="M46 75q14-6 28 0l6 58H40z" fill="#DDD0FA" />
        <path d="M60 76v30" />
        <circle cx="60" cy="84" r="1.3" fill="#6D28D9" stroke="none" />
        <circle cx="60" cy="94" r="1.3" fill="#6D28D9" stroke="none" />
        <circle cx="60" cy="103" r="1.3" fill="#6D28D9" stroke="none" />
        <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
        <path d="M46 82L34 100l3 14" stroke="#DDD0FA" strokeWidth="7" />
        <path
          d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="2"
        />
        <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
        <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
        <path d="M74 82l14 14 19-3" stroke="#DDD0FA" strokeWidth="7" />
        <path
          d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="1.9"
        />
        <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
        <path d="M55 60h10v14H55z" fill="#fff" />
        <circle cx="39" cy="45" r="4" fill="#fff" />
        <circle cx="81" cy="45" r="4" fill="#fff" />
        <circle cx="60" cy="43" r="21" fill="#fff" />
        <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
        <circle cx="52" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="52.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <circle cx="68" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="68.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <path d="M60 45l-2 6h3" strokeWidth="1.5" />
        <path d="M40 46q2 30 20 30t20-30q-5 10-12 6-8-4-16 0-7 4-12-6z" fill="#DDD0FA" />
        <path d="M52 57q8 5 16 0" />
        <path d="M38 36Q32 8 60 8t22 28q-22-12-44 0z" fill="#DDD0FA" />
        <path d="M41 29q16-16 38-4M48 16q16-1 30 12" strokeWidth="1.5" />
      </svg>
    );
  }

  if (variant === 'app') {
    return (
      <svg
        className={posClass}
        viewBox="12 2 118 170"
        aria-hidden="true"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
        <path d="M77 26q24 4 14 46-10-6-12-26z" fill="#DDD0FA" />
        <path d="M52 132l-1 24" strokeWidth="10" />
        <path d="M52 132l-1 24" stroke="#fff" strokeWidth="6" />
        <path d="M68 132l1 24" strokeWidth="10" />
        <path d="M68 132l1 24" stroke="#fff" strokeWidth="6" />
        <path d="M54 156v7H37c0-5 4-7 10-7h7zM66 156v7h17c0-5-4-7-10-7h-7z" fill="#6D28D9" />
        <path d="M48 154h6M66 154h6" strokeWidth="2" />
        <circle cx="49" cy="154" r="1.2" fill="#fff" stroke="none" />
        <circle cx="71" cy="154" r="1.2" fill="#fff" stroke="none" />
        <path d="M46 102h28l10 34H36z" fill="#DDD0FA" />
        <path d="M52 106l-4 30M60 106v30M68 106l4 30" strokeWidth="1.5" />
        <path d="M47 76q13-5 26 0l1 28H46z" fill="#fff" />
        <path d="M52 75l8 8 8-8" />
        <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
        <path d="M46 82L34 100l3 14" stroke="#fff" strokeWidth="7" />
        <path
          d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="2"
        />
        <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
        <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
        <path d="M74 82l14 14 19-3" stroke="#fff" strokeWidth="7" />
        <path
          d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="1.9"
        />
        <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
        <path d="M55 60h10v14H55z" fill="#fff" />
        <circle cx="39" cy="45" r="4" fill="#fff" />
        <circle cx="81" cy="45" r="4" fill="#fff" />
        <circle cx="60" cy="43" r="21" fill="#fff" />
        <ellipse cx="47" cy="50" rx="3" ry="1.7" fill="#F9A8D4" stroke="none" opacity=".55" />
        <ellipse cx="73" cy="50" rx="3" ry="1.7" fill="#F9A8D4" stroke="none" opacity=".55" />
        <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
        <circle cx="52" cy="44" r="2.2" fill="#6D28D9" stroke="none" />
        <circle cx="68" cy="44" r="2.2" fill="#6D28D9" stroke="none" />
        <path d="M60 45l-2 6h3" strokeWidth="1.5" />
        <path d="M53 55q7 6 14 0" />
        <circle cx="52" cy="44" r="7" fill="none" />
        <circle cx="68" cy="44" r="7" fill="none" />
        <path d="M59 44h2" />
        <path d="M38 46Q32 14 60 19q28-4 22 27-8-6-11-17-13 11-33 17z" fill="#DDD0FA" />
      </svg>
    );
  }

  if (variant === 'pin') {
    return (
      <svg
        className={posClass}
        viewBox="12 2 118 170"
        aria-hidden="true"
        fill="none"
        stroke="#6D28D9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
        <path d="M46 108h28l5 47H66l-6-33-6 33H41z" fill="#DDD0FA" />
        <path d="M52 155v9h-5v-2h-4v2H33c0-5 5-8 12-8l7-1z" fill="#6D28D9" />
        <path d="M68 155v9h5v-2h4v2h10c0-5-5-8-12-8l-7-1z" fill="#6D28D9" />
        <path d="M38 158v4M82 158v4" stroke="#fff" strokeWidth="1.3" />
        <path d="M44 75q16-5 32 0l-1 35H45z" fill="#fff" />
        <path d="M52 74l8 8 8-8" />
        <path d="M58 82h4l4 22-6 7-6-7z" fill="#DDD0FA" />
        <path d="M45 108h30" strokeWidth="3" />
        <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
        <path d="M46 82L34 100l3 14" stroke="#fff" strokeWidth="7" />
        <path
          d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="2"
        />
        <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
        <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
        <path d="M74 82l14 14 19-3" stroke="#fff" strokeWidth="7" />
        <path
          d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
          fill="#fff"
          stroke="#6D28D9"
          strokeWidth="1.9"
        />
        <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
        <path d="M55 60h10v14H55z" fill="#fff" />
        <circle cx="39" cy="45" r="4" fill="#fff" />
        <circle cx="81" cy="45" r="4" fill="#fff" />
        <circle cx="60" cy="43" r="21" fill="#fff" />
        <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
        <circle cx="52" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="52.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <circle cx="68" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
        <circle cx="68.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
        <path d="M60 45l-2 6h3" strokeWidth="1.5" />
        <path d="M53 55q7 6 14 0" />
        <path d="M48 54q6-6 12 0 6-6 12 0-6 3-12 1-6 2-12-1z" fill="#DDD0FA" />
        <path d="M39 40q-1-18 14-20-5 7-9 9zM81 40q1-18-14-20 5 7 9 9z" fill="#DDD0FA" />
        <path d="M54 24q6-4 12 0" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg
      className={posClass}
      viewBox="12 2 118 170"
      aria-hidden="true"
      fill="none"
      stroke="#6D28D9"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="62" cy="166" rx="44" ry="4" fill="#EDE9FE" stroke="none" />
      <path d="M38 45Q30 14 60 16t22 29l3 20H71V40H49v25H35z" fill="#DDD0FA" />
      <path d="M46 108h28l5 47H66l-6-33-6 33H41z" fill="#fff" />
      <path d="M51 155v8H34c0-5 4-8 11-8h6z" fill="#EDE9FE" />
      <path d="M69 155v8h17c0-5-4-8-11-8h-6z" fill="#EDE9FE" />
      <path d="M41 156h8M71 156h8" strokeWidth="2" />
      <path d="M35 163h16M69 163h16" strokeWidth="2.2" />
      <path d="M47 75q13-5 26 0l9 60H38z" fill="#DDD0FA" />
      <path d="M42 126h36" strokeWidth="1.5" />
      <path d="M46 82L34 100l3 14" strokeWidth="10.5" />
      <path d="M46 82L34 100l3 14" stroke="#DDD0FA" strokeWidth="7" />
      <path
        d="M34.5 113.5c-1.2 2.4-.2 5.4 2.2 6.2 2.2.7 4.4-.8 4.6-3.2.2-1.6-.6-3-1.8-3.6"
        fill="#fff"
        stroke="#6D28D9"
        strokeWidth="2"
      />
      <path d="M37 115.5v2" stroke="#6D28D9" strokeWidth="1.2" />
      <path d="M74 82l14 14 19-3" strokeWidth="10.5" stroke="#6D28D9" />
      <path d="M74 82l14 14 19-3" stroke="#DDD0FA" strokeWidth="7" />
      <path
        d="M106.5 90.5c2.2-.8 4.2-2.6 5.6-3.4 1.2-.7 2.6.2 2 1.5-.5 1-1.5 1.8-1.5 1.8h3.6c1.4 0 2.2.9 2.2 1.9 0 .9-.7 1.7-1.9 1.9.9.3 1.4 1 1.2 1.9-.2.9-1 1.4-2.2 1.5-2.2.2-5 .1-7.4-.4-1.2-.3-2-.9-2.4-1.8z"
        fill="#fff"
        stroke="#6D28D9"
        strokeWidth="1.9"
      />
      <path d="M113.5 92.3h3.2M113.5 94.6h2.8" stroke="#6D28D9" strokeWidth="1.1" />
      <path d="M49 75q11 20 22 0l5 3q-16 30-32 0z" fill="#fff" />
      <path d="M45 80l-3 40 9 2 2-36z" fill="#fff" />
      <path d="M55 60h10v14H55z" fill="#fff" />
      <circle cx="39" cy="45" r="4" fill="#fff" />
      <circle cx="81" cy="45" r="4" fill="#fff" />
      <circle cx="60" cy="43" r="21" fill="#fff" />
      <ellipse cx="47" cy="50" rx="3" ry="1.7" fill="#F9A8D4" stroke="none" opacity=".55" />
      <ellipse cx="73" cy="50" rx="3" ry="1.7" fill="#F9A8D4" stroke="none" opacity=".55" />
      <path d="M48 37q4-3 8 0M64 37q4-3 8 0" />
      <circle cx="52" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
      <circle cx="52.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
      <circle cx="68" cy="44" r="2.3" fill="#6D28D9" stroke="none" />
      <circle cx="68.8" cy="43.2" r=".7" fill="#fff" stroke="none" />
      <path d="M60 45l-2 6h3" strokeWidth="1.5" />
      <path d="M53 55q7 6 14 0" />
      <circle cx="60" cy="32" r="2" fill="#6D28D9" stroke="none" />
      <path d="M39 42q-1-24 21-23t21 23q-18-2-27-15-3 11-15 15z" fill="#DDD0FA" />
    </svg>
  );
};

/* ---------- Preserved 4-Digit OTP Boxes for the Vault PIN Entry Gate ---------- */
interface PinOtpInputProps {
  idPrefix: string;
  label: string;
  digits: string[];
  onChange: (nextDigits: string[]) => void;
  showPin: boolean;
  onToggleShowPin: () => void;
  onComplete?: (pin: string) => void;
  disabled?: boolean;
  autoFocusFirst?: boolean;
  errorHighlight?: boolean;
}

const PinOtpInput: React.FC<PinOtpInputProps> = ({
  idPrefix,
  label,
  digits,
  onChange,
  showPin,
  onToggleShowPin,
  onComplete,
  disabled = false,
  autoFocusFirst = false,
  errorHighlight = false,
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocusFirst && !disabled) {
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 60);
    }
  }, [autoFocusFirst, disabled]);

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/[^0-9]/g, '');
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < 4; i++) {
        next[i] = cleaned[i] || '';
      }
      onChange(next);
      const focusIdx = Math.min(3, cleaned.length - 1);
      inputRefs.current[focusIdx]?.focus();
      if (cleaned.length >= 4 && onComplete) {
        onComplete(next.join('').slice(0, 4));
      }
      return;
    }

    const digit = cleaned.slice(-1);
    const next = [...digits];
    next[index] = digit;
    onChange(next);

    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
    if (digit && next.every((d) => /^[0-9]$/.test(d)) && onComplete) {
      onComplete(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = '';
        onChange(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    onChange(next);
    const lastIdx = Math.min(3, Math.max(0, pasted.length - 1));
    inputRefs.current[lastIdx]?.focus();
    if (pasted.length === 4 && onComplete) {
      onComplete(pasted);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#24304A]">{label}</span>
        <button
          type="button"
          onClick={onToggleShowPin}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3563C9] hover:text-[#14387F] transition-colors cursor-pointer"
        >
          {showPin ? (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
          <span>{showPin ? 'Hide' : 'Show'}</span>
        </button>
      </div>
      <div className="flex items-center gap-2.5 sm:gap-3">
        {[0, 1, 2, 3].map((idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            id={`${idPrefix}-${idx}`}
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete="one-time-code"
            disabled={disabled}
            aria-label={`${label} digit ${idx + 1}`}
            value={digits[idx] || ''}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`w-12 h-14 sm:w-14 sm:h-14 text-center text-xl font-mono font-black tracking-widest rounded-2xl border-[1.5px] bg-[#F7FAFF] text-[#14387F] outline-none focus:ring-3 transition-all tabular-nums disabled:opacity-50 ${
              errorHighlight
                ? 'border-[#B42318] focus:ring-red-500/20 bg-red-50/40'
                : digits[idx]
                  ? 'border-[#12805C] focus:ring-emerald-500/20 bg-emerald-50/30'
                  : 'border-[#D8E0EF] focus:border-[#3563C9] focus:ring-[#3563C9]/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export const PaymentSetupPage: React.FC<PaymentSetupPageProps> = ({
  member,
  onPaymentConfiguredChange,
  onNavigateToPayment,
  onBack,
}) => {
  const [loading, setLoading] = useState(true);
  const [hasSavedRecord, setHasSavedRecord] = useState(Boolean(member.paymentConfigured));

  // ---------- Existing PIN Lock Entry Gate + 7-Attempt Google Reauth Ownership Proof ----------
  const lockedProfileRef = useRef<MemberPaymentProfile | null>(null);
  const savedProfileRef = useRef<MemberPaymentProfile | null>(null);
  const [storedPinHash, setStoredPinHash] = useState('');
  const [pendingNewPin, setPendingNewPin] = useState('');
  const [isPinUnlocked, setIsPinUnlocked] = useState(false);
  const [unlockPinDigits, setUnlockPinDigits] = useState<string[]>(['', '', '', '']);
  const [showUnlockPin, setShowUnlockPin] = useState(false);
  const [unlockChecking, setUnlockChecking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const [wrongStreak, setWrongStreak] = useState(0);
  const lastWrongAtRef = useRef<number | null>(null);

  const [forgotStage, setForgotStage] = useState<ForgotPinStage>('none');
  const [googleReauthed, setGoogleReauthed] = useState(false);
  const [googleReauthedEmail, setGoogleReauthedEmail] = useState('');
  const [googleReauthing, setGoogleReauthing] = useState(false);
  const [verifiedEmailOnFile, setVerifiedEmailOnFile] = useState('');
  const [proofEmail, setProofEmail] = useState('');
  const [proofName, setProofName] = useState('');
  const [proofUpi, setProofUpi] = useState('');
  const [proofBank, setProofBank] = useState('');
  const [proofLast4, setProofLast4] = useState('');
  const [proofChecking, setProofChecking] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [resetPinDigits, setResetPinDigits] = useState<string[]>(['', '', '', '']);
  const [resetConfirmDigits, setResetConfirmDigits] = useState<string[]>(['', '', '', '']);
  const [showResetPin, setShowResetPin] = useState(false);
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // ---------- Exact HTML Form State (Unlocked Inner Page) ----------
  const [holderName, setHolderName] = useState(member.fullName || '');
  const [upiId, setUpiId] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [accountLast4, setAccountLast4] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [savedBankFallback, setSavedBankFallback] = useState('');
  const [savedAppFallback, setSavedAppFallback] = useState('');

  // Live RBI/NPCI IFSC lookup state + cache
  const [ifscHint, setIfscHint] = useState<{ text: string; tone: HintTone }>({
    text: 'Printed on passbook/cheque. Enter 11 chars for live bank check.',
    tone: '',
  });
  const [lastVerifiedIfsc, setLastVerifiedIfsc] = useState<LiveIfscResult | null>(null);
  const ifscCacheRef = useRef<Map<string, LiveIfscResult | 'not_found'>>(new Map());
  const ifscRequestSeqRef = useRef(0);
  const ifscAbortRef = useRef<AbortController | null>(null);

  // Toast & Live Network Alert Pill
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const [netAlert, setNetAlert] = useState<{
    visible: boolean;
    mode: 'offline' | 'online';
    text: string;
  }>({ visible: false, mode: 'offline', text: '' });
  const wasOfflineRef = useRef(false);
  const netTimerRef = useRef<number | null>(null);

  // Step 4 / Step 5 PIN Modal (#pinShade)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalPurpose, setPinModalPurpose] = useState<PinModalPurpose>('change');
  const [pinModalStage, setPinModalStage] = useState<PinModalStage>('current');
  const [pinModalWrongAttempts, setPinModalWrongAttempts] = useState(0);
  const [modalCurrentPin, setModalCurrentPin] = useState('');
  const [modalNewPin, setModalNewPin] = useState('');
  const [modalConfirmPin, setModalConfirmPin] = useState('');
  const [modalForgotUpi, setModalForgotUpi] = useState('');
  const [modalForgotIfsc, setModalForgotIfsc] = useState('');
  const [modalPinError, setModalPinError] = useState('');
  const [modalBusy, setModalBusy] = useState(false);

  // Fullscreen Verification Modal (#verifyShade)
  const [verifyModal, setVerifyModal] = useState<VerifyOverlayState | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const verifyTimerRef = useRef<number | null>(null);
  const successAutoNavRef = useRef<number | null>(null);

  // Refs for smart keyboard focus & error scrolling
  const holderRef = useRef<HTMLInputElement | null>(null);
  const upiRef = useRef<HTMLInputElement | null>(null);
  const ifscRef = useRef<HTMLInputElement | null>(null);
  const last4Ref = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);
  const modalCurrentPinRef = useRef<HTMLInputElement | null>(null);
  const modalNewPinRef = useRef<HTMLInputElement | null>(null);
  const modalForgotUpiRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setToastVisible(true);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 4200);
  }, []);

  const focusAndScrollTo = useCallback(
    (el: HTMLInputElement | null, msg: string) => {
      showToast(msg);
      playPaymentErrorSound();
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => {
          try {
            el.focus({ preventScroll: true });
          } catch {
            // ignore
          }
        }, 320);
      }
    },
    [showToast]
  );

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (netTimerRef.current !== null) window.clearTimeout(netTimerRef.current);
      if (verifyTimerRef.current !== null) window.clearInterval(verifyTimerRef.current);
      if (successAutoNavRef.current !== null) window.clearTimeout(successAutoNavRef.current);
      if (ifscAbortRef.current) ifscAbortRef.current.abort();
    };
  }, []);

  // Expire continuous PIN wrong-streak after 20s inactivity
  useEffect(() => {
    if (isPinUnlocked || forgotStage !== 'none') return;
    if (wrongStreak <= 0 || wrongStreak >= REQUIRED_WRONG_STREAK) return;

    const timer = window.setInterval(() => {
      const last = lastWrongAtRef.current;
      if (last !== null && Date.now() - last > MAX_CONSECUTIVE_GAP_MS) {
        lastWrongAtRef.current = null;
        setWrongStreak(0);
        setUnlockError(null);
        setUnlockNotice(
          'Continuous attempt window expired (gap exceeded 20 seconds). Continuous streak reset to 0.'
        );
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [wrongStreak, isPinUnlocked, forgotStage]);

  // Lookup IFSC via server proxy (/api/payments/ifsc/:code)
  const lookupIfscLive = useCallback(
    async (
      code: string
    ): Promise<
      | { ok: true; data: LiveIfscResult; code: string }
      | { ok: false; notFound?: boolean; aborted?: boolean; networkError?: boolean; code: string }
    > => {
      const clean = code.trim().toUpperCase();
      const cached = ifscCacheRef.current.get(clean);
      if (cached === 'not_found') {
        return { ok: false, notFound: true, code: clean };
      }
      if (cached) {
        return { ok: true, data: cached, code: clean };
      }

      if (ifscAbortRef.current) ifscAbortRef.current.abort();
      const controller = new AbortController();
      ifscAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 6500);

      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          window.clearTimeout(timeoutId);
          return { ok: false, networkError: true, code: clean };
        }
        const idToken = await currentUser.getIdToken();
        const res = await fetch(`/api/payments/ifsc/${encodeURIComponent(clean)}`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);

        if (res.status === 404) {
          ifscCacheRef.current.set(clean, 'not_found');
          return { ok: false, notFound: true, code: clean };
        }
        if (!res.ok) {
          return { ok: false, networkError: true, code: clean };
        }

        const data = (await res.json()) as Partial<LiveIfscResult> & { valid?: boolean };
        if (!data || !data.valid || !data.bank) {
          return { ok: false, networkError: true, code: clean };
        }

        const result: LiveIfscResult = {
          ifsc: String(data.ifsc || clean).toUpperCase(),
          bank: String(data.bank),
          bankCode: String(data.bankCode || clean.slice(0, 4)).toUpperCase(),
          branch: String(data.branch || ''),
          centre: String(data.centre || ''),
          city: String(data.city || ''),
          district: String(data.district || ''),
          state: String(data.state || ''),
          address: String(data.address || ''),
          upi: Boolean(data.upi),
          imps: Boolean(data.imps),
          neft: Boolean(data.neft),
          rtgs: Boolean(data.rtgs),
        };
        ifscCacheRef.current.set(clean, result);
        return { ok: true, data: result, code: clean };
      } catch (err) {
        window.clearTimeout(timeoutId);
        if ((err as { name?: string })?.name === 'AbortError') {
          return { ok: false, aborted: true, code: clean };
        }
        return { ok: false, networkError: true, code: clean };
      }
    },
    []
  );

  const runIfscCheckForCode = useCallback(
    async (rawInput: string) => {
      const raw = rawInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
      setLastVerifiedIfsc(null);

      if (!raw) {
        setIfscHint({
          text: 'Printed on passbook/cheque. Enter 11 chars for live bank check.',
          tone: '',
        });
        return;
      }
      if (raw.length < 11) {
        setIfscHint({
          text: `Typing IFSC (${raw.length}/11)… 5th character must be 0.`,
          tone: '',
        });
        return;
      }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(raw)) {
        setIfscHint({
          text: 'Invalid IFSC format. Example: SBIN0001234.',
          tone: 'err',
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIfscHint({
          text: 'You are offline. Reconnect to verify IFSC with live bank directory.',
          tone: 'warn',
        });
        return;
      }

      const seq = ++ifscRequestSeqRef.current;
      setIfscHint({
        text: `Checking ${raw} with live RBI/NPCI bank directory…`,
        tone: '',
      });
      const result = await lookupIfscLive(raw);
      if (seq !== ifscRequestSeqRef.current) return;

      if (result.ok) {
        const d = result.data;
        setLastVerifiedIfsc(d);
        const rails = (
          [
            d.upi ? 'UPI' : '',
            d.imps ? 'IMPS' : '',
            d.neft ? 'NEFT' : '',
            d.rtgs ? 'RTGS' : '',
          ] as const
        )
          .filter(Boolean)
          .join('/');
        const place = [d.branch, d.city || d.state].filter(Boolean).join(', ');
        setIfscHint({
          text: `Verified: ${d.bank || 'Bank'}${place ? ` (${place})` : ''} • ${rails || 'Active'}`,
          tone: 'ok',
        });
      } else if (result.notFound) {
        setIfscHint({
          text: `IFSC ${raw} not found in live RBI/NPCI directory.`,
          tone: 'err',
        });
      } else if (!result.aborted) {
        setIfscHint({
          text: `Format valid (${raw}). Live directory unreachable right now.`,
          tone: 'warn',
        });
      }
    },
    [lookupIfscLive]
  );

  const applyProfileToForm = useCallback(
    (existing: MemberPaymentProfile) => {
      savedProfileRef.current = existing;
      setHolderName(existing.accountHolderName || member.fullName || '');
      setUpiId(existing.upiId || '');
      const cleanIfsc = (existing.ifscCode || '').trim().toUpperCase();
      setIfscCode(cleanIfsc);
      setAccountLast4((existing.accountLast4 || '').trim().slice(0, 4));
      setSavedBankFallback(existing.bankName || '');
      setSavedAppFallback(
        mapPreferenceToAppLabel(existing.preferredApp, existing.otherUpiApp)
      );
      setConsentChecked(true);
      if (cleanIfsc.length === 11) {
        void runIfscCheckForCode(cleanIfsc);
      }
    },
    [member.fullName, runIfscCheckForCode]
  );

  // Initial load from Firestore private vault
  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchOwnPaymentMethod(member.id)
      .then((existing) => {
        if (!active) return;
        if (existing) {
          setHasSavedRecord(true);
          savedProfileRef.current = existing;
          const hasValidPinHash =
            typeof existing.pinHash === 'string' && /^[a-f0-9]{64}$/.test(existing.pinHash);
          if (hasValidPinHash) {
            lockedProfileRef.current = existing;
            setStoredPinHash(existing.pinHash || '');
            setIsPinUnlocked(false);
          } else {
            lockedProfileRef.current = null;
            setStoredPinHash('');
            setIsPinUnlocked(true);
            applyProfileToForm(existing);
          }
        } else {
          lockedProfileRef.current = null;
          savedProfileRef.current = null;
          setHasSavedRecord(false);
          setStoredPinHash('');
          setIsPinUnlocked(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        showToast(err instanceof Error ? err.message : 'Unable to load payment setup.');
        setIsPinUnlocked(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id]);

  // Live Offline / Online Notification Pill
  const updateNetworkAlert = useCallback(
    (showOnlineRecovery: boolean) => {
      if (netTimerRef.current !== null) window.clearTimeout(netTimerRef.current);
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (offline) {
        wasOfflineRef.current = true;
        setNetAlert({
          visible: true,
          mode: 'offline',
          text: 'You are offline — Live IFSC & bank lookup paused',
        });
      } else if (showOnlineRecovery && wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setNetAlert({
          visible: true,
          mode: 'online',
          text: 'Back online — Live IFSC & bank lookup ready',
        });
        netTimerRef.current = window.setTimeout(() => {
          setNetAlert((prev) => ({ ...prev, visible: false }));
        }, 3500);
        const curIfsc = ifscCode.trim().toUpperCase();
        if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(curIfsc) && !lastVerifiedIfsc) {
          void runIfscCheckForCode(curIfsc);
        }
      } else {
        wasOfflineRef.current = false;
        setNetAlert((prev) => ({ ...prev, visible: false }));
      }
    },
    [ifscCode, lastVerifiedIfsc, runIfscCheckForCode]
  );

  useEffect(() => {
    const onOffline = () => updateNetworkAlert(false);
    const onOnline = () => updateNetworkAlert(true);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    updateNetworkAlert(false);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [updateNetworkAlert]);

  // Escape key closes active inner modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pinModalOpen) setPinModalOpen(false);
      if (verifyModal?.showContinue) setVerifyModal(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [pinModalOpen, verifyModal]);

  // ---------- Computed Real-time Confirmation State (matches HTML refreshBankAndAppConfirmation) ----------
  const upiQuality = useMemo(() => checkUpiInputQuality(upiId), [upiId]);
  const cleanIfsc = ifscCode.trim().toUpperCase();
  const ifscRegexOk = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc);
  const cleanLast4 = accountLast4.trim();
  const last4Ready = /^\d{4}$/.test(cleanLast4);

  const bankAndAppState = useMemo(() => {
    const ifscReady = ifscRegexOk && Boolean(lastVerifiedIfsc && lastVerifiedIfsc.bank);

    if (!upiQuality.valid) {
      if (savedBankFallback && !upiId.trim()) {
        return {
          selectedBank: '',
          selectedApp: '',
          bankPlaceholder: 'Enter UPI ID, IFSC & last 4 digits',
          appPlaceholder: 'Enter UPI ID, IFSC & last 4 digits',
          bankPillText: 'AUTO',
          bankPillTone: 'neutral' as const,
          appPillText: 'AUTO',
          appPillTone: 'neutral' as const,
          bankHintText: 'Waiting for valid UPI ID, Branch IFSC and account last 4 digits.',
          bankHintTone: '' as HintTone,
          appHintText: 'Your UPI app will confirm once IFSC and last 4 digits are entered.',
          appHintTone: '' as HintTone,
        };
      }
      return {
        selectedBank: '',
        selectedApp: '',
        bankPlaceholder: 'Enter UPI ID, IFSC & last 4 digits',
        appPlaceholder: 'Enter UPI ID, IFSC & last 4 digits',
        bankPillText: 'AUTO',
        bankPillTone: 'neutral' as const,
        appPillText: 'AUTO',
        appPillTone: 'neutral' as const,
        bankHintText: 'Waiting for valid UPI ID, Branch IFSC and account last 4 digits.',
        bankHintTone: '' as HintTone,
        appHintText: 'Your UPI app will confirm once IFSC and last 4 digits are entered.',
        appHintTone: '' as HintTone,
      };
    }

    const handle = upiQuality.handle || '';
    const directBank = DIRECT_BANK_HANDLES[handle];
    const aggApp = AGGREGATOR_APP_HANDLES[handle];

    if (!ifscReady || !last4Ready) {
      return {
        selectedBank: '',
        selectedApp: '',
        bankPlaceholder: 'Confirm with IFSC & last 4 digits',
        appPlaceholder: 'Confirm with IFSC & last 4 digits',
        bankPillText: 'LOCKED',
        bankPillTone: 'warn' as const,
        appPillText: 'LOCKED',
        appPillTone: 'warn' as const,
        bankHintText: 'Enter both Branch IFSC and account last 4 digits to confirm bank.',
        bankHintTone: 'warn' as HintTone,
        appHintText: 'Enter both Branch IFSC and account last 4 digits to confirm UPI app.',
        appHintTone: 'warn' as HintTone,
      };
    }

    const verifiedBankName = lastVerifiedIfsc?.bank || savedBankFallback;
    let resolvedApp = 'Custom / Merchant UPI';
    let appHintText = `Confirmed custom/merchant handle @${handle}.`;
    let appHintTone: HintTone = 'warn';

    if (aggApp) {
      resolvedApp = aggApp;
      appHintText = `Confirmed from @${handle}: ${aggApp}.`;
      appHintTone = 'ok';
    } else if (directBank) {
      resolvedApp = 'Bank UPI App';
      appHintText = `Confirmed bank-hosted UPI handle @${handle}.`;
      appHintTone = 'ok';
    } else if (savedAppFallback && !upiId.trim()) {
      resolvedApp = savedAppFallback;
      appHintTone = 'ok';
    }

    return {
      selectedBank: verifiedBankName,
      selectedApp: resolvedApp,
      bankPlaceholder: 'Auto-detected from your UPI ID or IFSC',
      appPlaceholder: 'Auto-detected from your UPI ID',
      bankPillText: 'VERIFIED',
      bankPillTone: 'ok' as const,
      appPillText: 'DETECTED',
      appPillTone: 'ok' as const,
      bankHintText: `Confirmed via IFSC & account ••••${cleanLast4}: ${verifiedBankName}.`,
      bankHintTone: 'ok' as HintTone,
      appHintText,
      appHintTone,
    };
  }, [upiQuality, ifscRegexOk, lastVerifiedIfsc, last4Ready, savedBankFallback, savedAppFallback, upiId, cleanLast4]);

  const resolvedBankEntry = useMemo(
    () =>
      resolveIndianBank(bankAndAppState.selectedBank || lastVerifiedIfsc?.bank || '') || null,
    [bankAndAppState.selectedBank, lastVerifiedIfsc]
  );

  const selectedAppMapped = useMemo(
    () => mapAppLabelToPreference(bankAndAppState.selectedApp),
    [bankAndAppState.selectedApp]
  );

  // 4-dot readiness tracker
  const nameReady = validateHolderName(holderName) === '';
  const upiFormatReady = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId.trim());
  const ifscAndBankReady = ifscRegexOk && Boolean(bankAndAppState.selectedBank);
  const readyCount = [nameReady, upiFormatReady, ifscAndBankReady, last4Ready].filter(Boolean).length;

  // ---------- Existing Vault PIN Gate Handlers ----------
  const verifyEnteredUnlockPin = async (pinOverride?: string) => {
    if (unlockChecking || !storedPinHash) return;
    const candidate = (pinOverride ?? unlockPinDigits.join('')).trim();
    if (!/^[0-9]{4}$/.test(candidate)) {
      setUnlockError('Please enter all 4 digits of your payment security PIN.');
      return;
    }

    setUnlockChecking(true);
    setUnlockError(null);
    setUnlockNotice(null);
    try {
      const candidateHash = await computePaymentPinHash(member.id, candidate);
      if (candidateHash === storedPinHash) {
        const unlockedProfile = lockedProfileRef.current;
        if (unlockedProfile) {
          applyProfileToForm(unlockedProfile);
          lockedProfileRef.current = null;
        }
        lastWrongAtRef.current = null;
        setWrongStreak(0);
        setUnlockPinDigits(['', '', '', '']);
        setIsPinUnlocked(true);
        return;
      }

      playPaymentErrorSound();
      const now = Date.now();
      const withinContinuousWindow =
        lastWrongAtRef.current !== null && now - lastWrongAtRef.current <= MAX_CONSECUTIVE_GAP_MS;
      const nextStreak =
        wrongStreak >= REQUIRED_WRONG_STREAK
          ? REQUIRED_WRONG_STREAK
          : withinContinuousWindow
            ? wrongStreak + 1
            : 1;

      lastWrongAtRef.current = now;
      setWrongStreak(nextStreak);
      setUnlockPinDigits(['', '', '', '']);

      if (nextStreak >= REQUIRED_WRONG_STREAK) {
        setUnlockError(
          '7 continuous incorrect attempts completed. Ownership verification is now available below.'
        );
      } else if (!withinContinuousWindow && wrongStreak > 0) {
        setUnlockError(
          `Incorrect PIN. Previous gap exceeded 20s so continuous streak restarted (${nextStreak}/${REQUIRED_WRONG_STREAK}).`
        );
      } else {
        setUnlockError(
          `Incorrect PIN (${nextStreak}/${REQUIRED_WRONG_STREAK} continuous attempts without delay).`
        );
      }
    } catch (err) {
      playPaymentErrorSound();
      setUnlockError(err instanceof Error ? err.message : 'Unable to verify PIN.');
    } finally {
      setUnlockChecking(false);
    }
  };

  const handleOpenForgotFlow = async () => {
    if (wrongStreak < REQUIRED_WRONG_STREAK) return;
    setForgotStage('proof');
    setProofError(null);
    setResetError(null);
    setGoogleReauthed(false);
    setGoogleReauthedEmail('');
    setProofEmail('');
    setProofName('');
    setProofUpi('');
    setProofBank('');
    setProofLast4('');
    try {
      const emailOnFile = await fetchOwnVerifiedEmail(member.id);
      setVerifiedEmailOnFile(emailOnFile);
    } catch {
      setVerifiedEmailOnFile(auth.currentUser?.email || '');
    }
  };

  const handleLiveGoogleReauth = async () => {
    if (googleReauthing) return;
    setProofError(null);
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setProofError('Active session missing. Please sign in again.');
      return;
    }
    setGoogleReauthing(true);
    try {
      const cred = await reauthenticateWithPopup(currentUser, googleProvider);
      if (cred.user.uid !== member.id) {
        setGoogleReauthed(false);
        playPaymentErrorSound();
        setProofError('Signed-in Google account does not match this BeepBoop profile.');
        return;
      }
      setGoogleReauthed(true);
      setGoogleReauthedEmail(String(cred.user.email || '').trim());
    } catch (err) {
      playPaymentErrorSound();
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setProofError('Google verification popup was closed before completing.');
      } else if (code === 'auth/user-mismatch') {
        setProofError('Selected Google account does not match your account.');
      } else if (code === 'auth/popup-blocked') {
        setProofError('Browser blocked the verification popup. Please allow pop-ups and retry.');
      } else {
        setProofError('Unable to complete live Google re-authentication. Please try again.');
      }
    } finally {
      setGoogleReauthing(false);
    }
  };

  const handleVerifyOwnershipProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (proofChecking) return;
    setProofError(null);

    if (!googleReauthed) {
      playPaymentErrorSound();
      setProofError('Please complete live Google account verification first.');
      return;
    }

    const locked = lockedProfileRef.current;
    if (!locked) {
      setProofError('Locked vault snapshot unavailable. Please reopen the page and try again.');
      return;
    }

    setProofChecking(true);
    try {
      const targetEmail = normalizeTextCompare(
        verifiedEmailOnFile || googleReauthedEmail || auth.currentUser?.email || ''
      );
      const enteredEmail = normalizeTextCompare(proofEmail);
      if (!targetEmail || enteredEmail !== targetEmail) {
        playPaymentErrorSound();
        setProofError('Ownership proof failed: registered Google email does not match.');
        return;
      }

      const targetName = normalizeTextCompare(member.fullName || '');
      const enteredName = normalizeTextCompare(proofName);
      if (!enteredName || enteredName !== targetName) {
        playPaymentErrorSound();
        setProofError('Ownership proof failed: account display name does not match.');
        return;
      }

      const targetUpi = normalizeTextCompare(locked.upiId || '');
      const enteredUpi = normalizeTextCompare(proofUpi);
      if (!targetUpi || enteredUpi !== targetUpi) {
        playPaymentErrorSound();
        setProofError('Ownership proof failed: saved UPI ID does not match private vault records.');
        return;
      }

      const savedResolved = resolveIndianBank(locked.bankName || '');
      const enteredResolved = resolveIndianBank(proofBank || '');
      const bankTextMatch =
        normalizeBankCompare(proofBank) !== '' &&
        normalizeBankCompare(proofBank) === normalizeBankCompare(locked.bankName || '');
      const bankCodeMatch =
        Boolean(savedResolved) &&
        Boolean(enteredResolved) &&
        savedResolved!.code === enteredResolved!.code;

      if (!bankTextMatch && !bankCodeMatch) {
        playPaymentErrorSound();
        setProofError('Ownership proof failed: saved bank name does not match private vault records.');
        return;
      }

      if (locked.accountLast4 && locked.accountLast4.trim().length === 4) {
        if (proofLast4.trim() !== locked.accountLast4.trim()) {
          playPaymentErrorSound();
          setProofError('Ownership proof failed: saved account last 4 digits do not match.');
          return;
        }
      }

      setResetPinDigits(['', '', '', '']);
      setResetConfirmDigits(['', '', '', '']);
      setResetError(null);
      setForgotStage('reset_pin');
    } finally {
      setProofChecking(false);
    }
  };

  const handleSaveResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetSaving) return;
    setResetError(null);

    const newPin = resetPinDigits.join('').trim();
    const confirmPin = resetConfirmDigits.join('').trim();
    if (!/^[0-9]{4}$/.test(newPin)) {
      playPaymentErrorSound();
      setResetError('New PIN must be exactly 4 numeric digits.');
      return;
    }
    if (newPin !== confirmPin) {
      playPaymentErrorSound();
      setResetError('Both 4-digit PIN entries must match.');
      return;
    }

    setResetSaving(true);
    try {
      const nextHash = await updateOwnPaymentPin({ uid: member.id, newPin });
      setStoredPinHash(nextHash);
      if (lockedProfileRef.current) {
        applyProfileToForm({ ...lockedProfileRef.current, pinHash: nextHash });
        lockedProfileRef.current = null;
      }
      lastWrongAtRef.current = null;
      setWrongStreak(0);
      setForgotStage('none');
      setUnlockPinDigits(['', '', '', '']);
      setIsPinUnlocked(true);
      showToast('Ownership verified and your new 4-digit app PIN is active.');
    } catch (err) {
      playPaymentErrorSound();
      setResetError(err instanceof Error ? err.message : 'Unable to update payment PIN.');
    } finally {
      setResetSaving(false);
    }
  };

  // ---------- Step 4 / Step 5 PIN Modal Handlers ----------
  const openPinModal = (purpose: PinModalPurpose) => {
    setPinModalPurpose(purpose);
    setPinModalWrongAttempts(0);
    setModalPinError('');
    setModalCurrentPin('');
    setModalNewPin('');
    setModalConfirmPin('');
    setModalForgotUpi('');
    setModalForgotIfsc('');

    if (purpose === 'change' && !storedPinHash) {
      setPinModalStage('new');
      setPinModalOpen(true);
      window.setTimeout(() => modalNewPinRef.current?.focus(), 80);
    } else {
      setPinModalStage('current');
      setPinModalOpen(true);
      window.setTimeout(() => modalCurrentPinRef.current?.focus(), 80);
    }
  };

  const performRemoveSavedDetails = async () => {
    if (removing || saving) return;
    setRemoving(true);
    try {
      await clearOwnPaymentMethod(member.id);
      lockedProfileRef.current = null;
      savedProfileRef.current = null;
      setStoredPinHash('');
      setPendingNewPin('');
      setIsPinUnlocked(true);
      setWrongStreak(0);
      lastWrongAtRef.current = null;
      setForgotStage('none');
      setHolderName('');
      setUpiId('');
      setIfscCode('');
      setAccountLast4('');
      setSavedBankFallback('');
      setSavedAppFallback('');
      setLastVerifiedIfsc(null);
      setIfscHint({
        text: 'Printed on passbook/cheque. Enter 11 chars for live bank check.',
        tone: '',
      });
      setConsentChecked(false);
      setHasSavedRecord(false);
      onPaymentConfiguredChange(false, '');
      showToast(
        storedPinHash
          ? 'PIN verified. Saved payout details have been removed.'
          : 'Saved payout details have been removed.'
      );
    } catch (err) {
      playPaymentErrorSound();
      showToast(err instanceof Error ? err.message : 'Unable to remove saved payout details.');
    } finally {
      setRemoving(false);
    }
  };

  const handlePinModalContinue = async () => {
    if (modalBusy) return;
    setModalPinError('');

    if (pinModalStage === 'current') {
      if (!/^\d{4}$/.test(modalCurrentPin)) {
        setModalPinError('Enter a valid 4-digit PIN.');
        return;
      }
      setModalBusy(true);
      try {
        const candidateHash = await computePaymentPinHash(member.id, modalCurrentPin);
        if (candidateHash !== storedPinHash) {
          const nextWrong = pinModalWrongAttempts + 1;
          setPinModalWrongAttempts(nextWrong);
          setModalCurrentPin('');
          window.setTimeout(() => modalCurrentPinRef.current?.focus(), 20);
          playPaymentErrorSound();
          if (nextWrong >= 7) {
            setModalPinError(
              `Incorrect PIN (${nextWrong} wrong attempts). Use Forgot PIN below.`
            );
          } else {
            setModalPinError(
              `That PIN is incorrect (${nextWrong}/7). Please try again.`
            );
          }
          return;
        }

        setPinModalWrongAttempts(0);
        if (pinModalPurpose === 'remove') {
          setPinModalOpen(false);
          await performRemoveSavedDetails();
          return;
        }
        setPinModalStage('new');
        setModalNewPin('');
        setModalConfirmPin('');
        window.setTimeout(() => modalNewPinRef.current?.focus(), 60);
      } catch (err) {
        setModalPinError(err instanceof Error ? err.message : 'Unable to verify PIN.');
      } finally {
        setModalBusy(false);
      }
      return;
    }

    if (pinModalStage === 'forgot') {
      const u = modalForgotUpi.trim().toLowerCase();
      const i = modalForgotIfsc.trim().toUpperCase();
      if (!u || !i) {
        setModalPinError('Enter both your saved UPI ID and Branch IFSC code.');
        return;
      }
      const saved = savedProfileRef.current;
      const savedUpi = (saved?.upiId || upiId).trim().toLowerCase();
      const savedIfsc = (saved?.ifscCode || ifscCode).trim().toUpperCase();
      if (!savedUpi || !savedIfsc) {
        setModalPinError('Saved payout details are incomplete (UPI ID or IFSC missing).');
        return;
      }
      if (u !== savedUpi || i !== savedIfsc) {
        playPaymentErrorSound();
        setModalPinError('UPI ID or IFSC code does not match your saved payout details.');
        return;
      }
      setPinModalStage('new');
      setModalNewPin('');
      setModalConfirmPin('');
      window.setTimeout(() => modalNewPinRef.current?.focus(), 60);
      return;
    }

    // stage === 'new'
    if (!/^\d{4}$/.test(modalNewPin)) {
      setModalPinError('Your new PIN must contain exactly 4 digits.');
      return;
    }
    if (modalNewPin !== modalConfirmPin) {
      setModalPinError('The PINs do not match. Please try again.');
      return;
    }

    if (hasSavedRecord) {
      setModalBusy(true);
      try {
        const nextHash = await updateOwnPaymentPin({ uid: member.id, newPin: modalNewPin });
        setStoredPinHash(nextHash);
        setPendingNewPin('');
        setPinModalOpen(false);
        showToast(`Your PIN is saved. Your new PIN is ${modalNewPin}.`);
      } catch (err) {
        playPaymentErrorSound();
        setModalPinError(err instanceof Error ? err.message : 'Unable to save new PIN.');
      } finally {
        setModalBusy(false);
      }
    } else {
      setPendingNewPin(modalNewPin);
      setPinModalOpen(false);
      showToast(`App PIN ${modalNewPin} ready — it will lock once you save details.`);
    }
  };

  // ---------- Consent Checkbox Strict Validation (Exact HTML Behavior) ----------
  const handleConsentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const wantsCheck = e.target.checked;
    if (!wantsCheck) {
      setConsentChecked(false);
      return;
    }
    const nameErr = validateHolderName(holderName);
    if (nameErr) {
      setConsentChecked(false);
      focusAndScrollTo(holderRef.current, nameErr);
      return;
    }
    if (!upiQuality.valid) {
      setConsentChecked(false);
      focusAndScrollTo(
        upiRef.current,
        upiQuality.reason || 'Please enter a valid UPI ID (e.g. name@oksbi) before confirming.'
      );
      return;
    }
    if (!ifscRegexOk) {
      setConsentChecked(false);
      focusAndScrollTo(
        ifscRef.current,
        'Please enter your 11-character Branch IFSC code (e.g. SBIN0001234).'
      );
      return;
    }
    if (!last4Ready) {
      setConsentChecked(false);
      focusAndScrollTo(
        last4Ref.current,
        'Please enter the last 4 digits of your bank account.'
      );
      return;
    }
    if (!bankAndAppState.selectedBank) {
      setConsentChecked(false);
      focusAndScrollTo(
        ifscRef.current,
        'Waiting for live bank detection from your Branch IFSC.'
      );
      return;
    }
    setConsentChecked(true);
  };

  // ---------- Verify & Save Handler (Exact HTML Flow + Real Backend & Firestore Save) ----------
  const handleVerifyAndSave = async () => {
    if (!consentChecked || saving || removing) return;
    unlockCueAudio();

    const name = holderName.trim();
    const upi = upiId.trim();
    const bank = bankAndAppState.selectedBank;
    const app = bankAndAppState.selectedApp;
    const ifsc = cleanIfsc;
    const last4 = cleanLast4;

    setSaving(true);
    if (verifyTimerRef.current !== null) window.clearInterval(verifyTimerRef.current);
    if (successAutoNavRef.current !== null) window.clearTimeout(successAutoNavRef.current);

    setVerifyModal({
      stage: 'verifying',
      percent: 0,
      titleText: 'Verifying your payout details',
      statusText: ifsc
        ? 'Verifying Branch IFSC, bank, UPI ID and name…'
        : 'Verifying bank, UPI ID and account holder name…',
      bankNameForLogo: bank,
      bankCodeForLogo: lastVerifiedIfsc?.bankCode || '',
      showContinue: false,
    });

    let progress = 0;
    const ifscPromise = ifscRegexOk ? lookupIfscLive(ifsc) : Promise.resolve(null);

    const failVerify = (statusText: string, titleText: string) => {
      playPaymentErrorSound();
      setSaving(false);
      setVerifyModal((prev) => ({
        stage: 'failed',
        percent: 100,
        titleText,
        statusText,
        bankNameForLogo: prev?.bankNameForLogo || bank,
        bankCodeForLogo: prev?.bankCodeForLogo || '',
        showContinue: true,
      }));
    };

    verifyTimerRef.current = window.setInterval(() => {
      progress = Math.min(88, progress + 8);
      setVerifyModal((prev) =>
        prev && prev.stage === 'verifying' ? { ...prev, percent: progress } : prev
      );
      if (progress >= 88) {
        if (verifyTimerRef.current !== null) {
          window.clearInterval(verifyTimerRef.current);
          verifyTimerRef.current = null;
        }
        void (async () => {
          try {
            // Stage 1: Format & network checks
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
              failVerify(
                'No internet connection. Please check your network and try again.',
                'Connection failed'
              );
              return;
            }
            if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
              failVerify(
                'Branch IFSC is required. Enter an 11-character IFSC code (e.g. SBIN0001234).',
                'Branch IFSC required'
              );
              return;
            }
            if (!/^\d{4}$/.test(last4)) {
              failVerify(
                'Account last 4 digits are required. Please enter exactly 4 digits.',
                'Account digits required'
              );
              return;
            }
            if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upi)) {
              failVerify(
                'Invalid UPI ID format. Please check your UPI ID (e.g. name@oksbi).',
                'Invalid UPI ID'
              );
              return;
            }
            const nameErr = validateHolderName(name);
            if (nameErr) {
              failVerify(nameErr, 'Invalid holder name');
              return;
            }

            const handle = (upi.split('@')[1] || '').split('.')[0].toLowerCase();
            const directBank = DIRECT_BANK_HANDLES[handle];

            // Live IFSC registry check
            const ifscResult = await ifscPromise;
            let resolvedBankName = bank;

            if (ifsc) {
              if (ifscResult && 'notFound' in ifscResult && ifscResult.notFound) {
                failVerify(
                  `Branch IFSC ${ifsc} was not found in the live RBI/NPCI bank directory.`,
                  'IFSC not found'
                );
                return;
              }
              if (!ifscResult || !ifscResult.ok) {
                failVerify(
                  `Unable to verify Branch IFSC ${ifsc} due to an internet or registry connection issue.`,
                  'Network error'
                );
                return;
              }
              const d = ifscResult.data;
              setLastVerifiedIfsc(d);
              resolvedBankName = d.bank || bank;

              if (directBank) {
                const expectedPrefix = BANK_PREFIX_MAP[directBank];
                if (
                  expectedPrefix &&
                  d.bankCode &&
                  d.bankCode !== expectedPrefix &&
                  !d.bank.toLowerCase().includes(directBank.toLowerCase())
                ) {
                  failVerify(
                    `Bank mismatch: Your bank handle @${handle} belongs to ${directBank}, whereas IFSC ${ifsc} belongs to ${d.bank || d.bankCode}.`,
                    'Bank mismatch'
                  );
                  return;
                }
              }
            }

            // Stage 2b: Cross-check account holder name vs UPI ID
            const mismatchErr = checkNameUpiConsistency(name, upi);
            if (mismatchErr) {
              failVerify(mismatchErr, 'Name & UPI mismatch');
              return;
            }

            // Stage 3: Backend Cashfree/Bank Verification + Firestore Private Vault Save
            const currentUser = auth.currentUser;
            if (!currentUser) {
              failVerify(
                'Please sign in again to verify and save your payout details.',
                'Session expired'
              );
              return;
            }
            const idToken = await currentUser.getIdToken();
            const canonicalMatchedBank = resolveIndianBank(resolvedBankName);
            const backendBankName = canonicalMatchedBank?.canonicalName || resolvedBankName;
            const { preferredApp, otherUpiApp } = mapAppLabelToPreference(app);

            const verifyRes = await fetch('/api/verify-payment-method', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                accountHolderName: name,
                upiId: upi,
                bankName: backendBankName,
                accountLast4: last4,
                ifscCode: ifsc,
                preferredApp,
                otherUpiApp,
              }),
            });

            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              valid?: boolean;
              resolvedBankName?: string;
              reason?: string;
              nameAtBank?: string;
            };

            if (!verifyRes.ok || !verifyData.valid) {
              failVerify(
                verifyData.reason ||
                  'Verification failed. Please check your details and try again.',
                'Live VPA check failed'
              );
              return;
            }

            const finalBankName =
              verifyData.resolvedBankName && verifyData.resolvedBankName.trim().length >= 2
                ? verifyData.resolvedBankName.trim()
                : backendBankName;

            const pinHashToSave =
              !storedPinHash && /^\d{4}$/.test(pendingNewPin)
                ? await computePaymentPinHash(member.id, pendingNewPin)
                : undefined;

            const saved = await saveOwnPaymentMethod({
              uid: member.id,
              accountHolderName: name,
              upiId: upi,
              bankName: finalBankName,
              accountLast4: last4,
              ifscCode: ifsc,
              preferredApp,
              otherUpiApp,
              ...(pinHashToSave ? { pinHash: pinHashToSave } : {}),
            });

            savedProfileRef.current = saved;
            if (pinHashToSave) {
              setStoredPinHash(pinHashToSave);
              setPendingNewPin('');
            }
            setSavedBankFallback(finalBankName);
            setSavedAppFallback(app);
            setHasSavedRecord(true);
            onPaymentConfiguredChange(true, saved.paymentIntegrityHash);

            const verifiedBankInfo =
              ifscResult && ifscResult.ok ? ifscResult.data : lastVerifiedIfsc;
            const branchNote = verifiedBankInfo
              ? `Live branch verified: ${verifiedBankInfo.bank || finalBankName}, ${verifiedBankInfo.branch || 'Branch'} (${verifiedBankInfo.city || verifiedBankInfo.state || 'India'}). `
              : '';
            const bankNameNote = verifyData.nameAtBank
              ? `Live NPCI VPA & passbook name verified (${verifyData.nameAtBank}).`
              : 'Protected by BeepBoop Vault & Cashfree Gateway.';

            setSaving(false);
            setVerifyModal({
              stage: 'success',
              percent: 100,
              titleText: 'Verified & saved',
              statusText: `${branchNote}Details saved (${finalBankName} via ${app || 'UPI'}). ${bankNameNote}`,
              bankNameForLogo: finalBankName,
              bankCodeForLogo: verifiedBankInfo?.bankCode || '',
              showContinue: true,
            });
            playPaymentSavedSuccessSound();
          } catch (err) {
            failVerify(
              err instanceof Error
                ? err.message
                : 'Unable to verify and save your payout details.',
              'Verification failed'
            );
          }
        })();
      }
    }, 60);
  };

  // Smart Enter key advancement across form inputs
  const handleFormEnterAdvance = (
    e: React.KeyboardEvent<HTMLInputElement>,
    nextTarget: 'upi' | 'ifsc' | 'last4' | 'consent'
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const map: Record<typeof nextTarget, HTMLElement | null> = {
      upi: upiRef.current,
      ifsc: ifscRef.current,
      last4: last4Ref.current,
      consent: consentRef.current,
    };
    const nextEl = map[nextTarget];
    if (nextEl) {
      nextEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        try {
          nextEl.focus({ preventScroll: true });
        } catch {
          // ignore
        }
      }, 60);
    }
  };

  const pinLocked = !loading && Boolean(storedPinHash) && !isPinUnlocked;
  const requiresLast4Proof = Boolean(
    lockedProfileRef.current?.accountLast4 &&
      lockedProfileRef.current.accountLast4.trim().length === 4
  );

  const memberRefCode = member.id.slice(0, 10).toUpperCase();
  const branchLocationText = lastVerifiedIfsc
    ? [lastVerifiedIfsc.branch, lastVerifiedIfsc.city || lastVerifiedIfsc.state]
        .filter(Boolean)
        .join(', ') || 'Verified RBI/NPCI branch'
    : 'Branch & rails appear after IFSC verification';

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full overflow-y-auto scroll-smooth bg-[linear-gradient(160deg,#E8F0FC_0%,#F3F7FD_52%,#E5EDF9_100%)] text-[#0F172A] antialiased">
      {/* Ambient radial washes matching reference body::before */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 12% 10%, #DCE8FF 0%, transparent 45%), radial-gradient(circle at 88% 85%, #DDF4EE 0%, transparent 42%)',
        }}
      />

      <main className="relative z-[1] max-w-[492px] mx-auto w-full px-3.5 py-[18px] pb-7">
        {/* Discreet SPA Back Button (outside cards so inner page cards stay 100% pure) */}
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/75 bg-white/65 backdrop-blur-sm text-xs font-semibold text-[#0F2C6B] hover:bg-white/90 transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#2856A6]" />
            <span>Back</span>
          </button>
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#2856A6] bg-white/65 backdrop-blur-sm border border-white/75 px-2.5 py-1 rounded-lg">
            REF #{memberRefCode}
          </span>
        </div>

        {loading ? (
          <section className="relative isolate overflow-hidden rounded-[20px] p-10 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#2856A6]" />
            <p className="text-xs font-semibold text-[#475569]">
              Loading your secured payout vault…
            </p>
          </section>
        ) : pinLocked ? (
          /* ================= PRESERVED PIN ENTRY GATE ================= */
          <section className="relative isolate overflow-hidden rounded-[20px] p-5 sm:p-6 bg-white/80 backdrop-blur-md border border-white/80 shadow-[0_8px_28px_rgba(20,56,127,0.08)] space-y-5">
            {forgotStage === 'none' && (
              <div className="space-y-5 py-1">
                <div className="flex items-start justify-between gap-3.5">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-[#EAF0FE] border border-[#D4E2FC] text-[#3563C9] flex items-center justify-center shrink-0">
                      <Lock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-lg font-bold text-[#14387F] tracking-tight">
                        Unlock Payout Details
                      </h2>
                      <p className="text-xs text-[#66728C] leading-relaxed">
                        Enter your 4-digit app PIN to open this page and view or edit your payout details.
                      </p>
                    </div>
                  </div>
                  <img
                    src="/brand_mark.png"
                    alt="BeepBoop application icon"
                    className="brand-mark w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-[9px] shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(40,86,166,0.16)]"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/payout_brand_mark.png';
                    }}
                  />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void verifyEnteredUnlockPin();
                  }}
                  className="space-y-4"
                >
                  <PinOtpInput
                    idPrefix="unlock-pin"
                    label="Enter 4-Digit App PIN"
                    digits={unlockPinDigits}
                    onChange={(next) => {
                      setUnlockPinDigits(next);
                      setUnlockError(null);
                      setUnlockNotice(null);
                    }}
                    showPin={showUnlockPin}
                    onToggleShowPin={() => setShowUnlockPin((prev) => !prev)}
                    onComplete={(pin) => void verifyEnteredUnlockPin(pin)}
                    disabled={unlockChecking}
                    autoFocusFirst
                    errorHighlight={Boolean(unlockError)}
                  />

                  {unlockError && (
                    <div className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-[#B42318] flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                      <span>{unlockError}</span>
                    </div>
                  )}

                  {unlockNotice && (
                    <div className="px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 text-xs font-medium text-amber-900 flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{unlockNotice}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={unlockChecking || unlockPinDigits.join('').length < 4}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[14px] text-sm font-bold bg-[#0F766E] hover:bg-[#0D655E] text-white disabled:opacity-45 transition-all cursor-pointer shadow-md"
                  >
                    {unlockChecking ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying PIN…</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Unlock Page</span>
                      </>
                    )}
                  </button>
                </form>

                <AnimatePresence>
                  {wrongStreak >= REQUIRED_WRONG_STREAK && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="pt-3 border-t border-[#E2E8F5] flex items-center justify-between gap-3"
                    >
                      <span className="text-[11px] text-[#66728C]">
                        Need to reset your forgotten PIN?
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleOpenForgotFlow()}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3563C9] hover:text-[#14387F] underline underline-offset-4 cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Forgot PIN?</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {forgotStage === 'proof' && (
              <form onSubmit={handleVerifyOwnershipProof} className="space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-amber-700 font-bold">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>STEP 1 OF 2 · REAL-TIME ACCOUNT OWNERSHIP PROOF</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#14387F]">
                    Verify Account &amp; Vault Ownership
                  </h2>
                  <p className="text-xs text-[#66728C] leading-relaxed">
                    Complete live Google re-authentication and confirm your saved payout details before resetting your PIN.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl border border-[#D8E0EF] bg-[#F7FAFF] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        googleReauthed
                          ? 'bg-emerald-100 text-[#12805C]'
                          : 'bg-[#EAF0FE] text-[#3563C9]'
                      }`}
                    >
                      <BadgeCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#14387F]">
                        {googleReauthed
                          ? 'Live Google Account Re-Authenticated'
                          : 'Live Google Account Check'}
                      </div>
                      <div className="text-[11px] text-[#66728C] truncate">
                        {googleReauthed && googleReauthedEmail
                          ? googleReauthedEmail
                          : 'Confirm active Google session belongs to this account'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLiveGoogleReauth()}
                    disabled={googleReauthing}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                      googleReauthed
                        ? 'bg-emerald-100 border border-emerald-300 text-[#12805C]'
                        : 'bg-[#3563C9] hover:bg-[#2851AE] text-white'
                    }`}
                  >
                    {googleReauthing
                      ? 'Verifying…'
                      : googleReauthed
                        ? 'Verified'
                        : 'Verify Live Google Account'}
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="proof-email" className="block text-xs font-bold text-[#24304A]">
                      Registered Google Email *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#7D8AA5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-email"
                        type="email"
                        required
                        value={proofEmail}
                        onChange={(e) => setProofEmail(e.target.value)}
                        placeholder="Enter your Google account email"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8E0EF] bg-white text-sm text-[#24304A] outline-none focus:border-[#3563C9] focus:ring-3 focus:ring-[#3563C9]/15"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="proof-name" className="block text-xs font-bold text-[#24304A]">
                      Account Display Name *
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-[#7D8AA5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-name"
                        type="text"
                        required
                        value={proofName}
                        onChange={(e) => setProofName(e.target.value)}
                        placeholder="Enter your BeepBoop profile name"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8E0EF] bg-white text-sm text-[#24304A] outline-none focus:border-[#3563C9] focus:ring-3 focus:ring-[#3563C9]/15"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="proof-upi" className="block text-xs font-bold text-[#24304A]">
                      Saved UPI ID *
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-[#7D8AA5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-upi"
                        type="text"
                        required
                        value={proofUpi}
                        onChange={(e) => setProofUpi(e.target.value)}
                        placeholder="Enter exact saved UPI ID (e.g. name@oksbi)"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8E0EF] bg-white text-sm font-mono text-[#24304A] outline-none focus:border-[#3563C9] focus:ring-3 focus:ring-[#3563C9]/15"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="proof-bank" className="block text-xs font-bold text-[#24304A]">
                      Saved Issuing Bank *
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[#7D8AA5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-bank"
                        type="text"
                        required
                        value={proofBank}
                        onChange={(e) => setProofBank(e.target.value)}
                        placeholder="e.g. State Bank of India or SBI"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8E0EF] bg-white text-sm text-[#24304A] outline-none focus:border-[#3563C9] focus:ring-3 focus:ring-[#3563C9]/15"
                      />
                    </div>
                  </div>

                  {requiresLast4Proof && (
                    <div className="space-y-1">
                      <label htmlFor="proof-last4" className="block text-xs font-bold text-[#24304A]">
                        Saved Account Last 4 Digits *
                      </label>
                      <input
                        id="proof-last4"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        required
                        value={proofLast4}
                        onChange={(e) =>
                          setProofLast4(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        placeholder="4 digits"
                        className="w-44 px-3.5 py-2.5 rounded-xl border border-[#D8E0EF] bg-white text-sm font-mono tabular-nums text-[#24304A] outline-none focus:border-[#3563C9] focus:ring-3 focus:ring-[#3563C9]/15"
                      />
                    </div>
                  )}
                </div>

                {proofError && (
                  <div className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-[#B42318] flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                    <span>{proofError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStage('none');
                      setProofError(null);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#66728C] hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Back to PIN Entry
                  </button>

                  <button
                    type="submit"
                    disabled={proofChecking}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] text-xs sm:text-sm font-bold bg-[#3563C9] hover:bg-[#2851AE] text-white disabled:opacity-50 transition-all cursor-pointer shadow-md"
                  >
                    {proofChecking ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify Ownership &amp; Continue</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {forgotStage === 'reset_pin' && (
              <form onSubmit={handleSaveResetPin} className="space-y-5 py-1">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#12805C] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>STEP 2 OF 2 · OWNERSHIP VERIFIED</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#14387F]">Set New App PIN</h2>
                  <p className="text-xs text-[#66728C] leading-relaxed">
                    Security check passed! Enter your new 4-digit PIN twice to unlock your payout details.
                  </p>
                </div>

                <PinOtpInput
                  idPrefix="reset-new-pin"
                  label="New 4-Digit PIN *"
                  digits={resetPinDigits}
                  onChange={(next) => {
                    setResetPinDigits(next);
                    setResetError(null);
                  }}
                  showPin={showResetPin}
                  onToggleShowPin={() => setShowResetPin((prev) => !prev)}
                  disabled={resetSaving}
                  autoFocusFirst
                />

                <PinOtpInput
                  idPrefix="reset-confirm-pin"
                  label="Confirm New PIN *"
                  digits={resetConfirmDigits}
                  onChange={(next) => {
                    setResetConfirmDigits(next);
                    setResetError(null);
                  }}
                  showPin={showResetPin}
                  onToggleShowPin={() => setShowResetPin((prev) => !prev)}
                  disabled={resetSaving}
                />

                {resetError && (
                  <div className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-[#B42318] flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                    <span>{resetError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotStage('proof')}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#66728C] hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Back
                  </button>

                  <button
                    type="submit"
                    disabled={resetSaving}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] text-xs sm:text-sm font-bold bg-[#0F766E] hover:bg-[#0D655E] text-white disabled:opacity-50 transition-all cursor-pointer shadow-md"
                  >
                    {resetSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Save New PIN &amp; Open</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : (
          /* ================= UNLOCKED INNER PAGE — 1:1 MATCH TO HTML ================= */
          <>
            {/* HERO SECTION */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 border border-white/72 border-t-[3px] border-t-[#2856A6] bg-[linear-gradient(180deg,rgba(226,237,255,0.46)_0%,rgba(255,255,255,0.28)_100%)] backdrop-blur-md shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="hero" />
              <div className="relative z-[1]">
                <h1 className="flex items-center justify-between gap-2.5 text-[24px] leading-[1.2] tracking-[-0.02em] font-bold text-[#0F2C6B]">
                  <span className="flex-1">Add your payout details</span>
                  <img
                    src="/brand_mark.png"
                    alt="BeepBoop application icon"
                    className="brand-mark w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-[9px] shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(40,86,166,0.16)]"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/payout_brand_mark.png';
                    }}
                  />
                </h1>

                <div className="flex items-center gap-0 my-3 flex-row-reverse">
                  <MascotCharacter variant="hero" flipped />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-[18px] pl-3.5 text-[13.5px] leading-[1.5] text-[#24304A]">
                    <b>Hi!</b> Tell me where to send your money. It takes about 2 minutes.
                  </div>
                </div>

                <div className="flex items-center gap-2.5 mt-2.5 text-[13.5px] text-[#0F172A]">
                  <svg
                    className="w-[21px] h-[21px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#12805C"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6" />
                  </svg>
                  <span>
                    Protected by <b>Google Firebase</b> &amp; Cloud Firewall. We never ask for your
                    UPI PIN, OTP or card number.
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2.5 mt-3 px-3 py-[9px] rounded-[12px] bg-white/42 border border-white/72 text-[12px] text-[#475569]">
                  <span>
                    {readyCount === 4
                      ? 'All 4 required fields ready for verification'
                      : `${readyCount} of 4 required fields ready`}
                  </span>
                  <span className="flex items-center gap-[5px]" aria-hidden="true">
                    {[nameReady, upiFormatReady, ifscAndBankReady, last4Ready].map((ok, i) => (
                      <span
                        key={i}
                        className={`w-2 h-2 rounded-full transition-all duration-200 ${
                          ok ? 'bg-[#12805C] scale-120' : 'bg-[#CBD5E1]'
                        }`}
                      />
                    ))}
                  </span>
                </div>
              </div>
            </section>

            {/* STEP 1 OF 5: ACCOUNT HOLDER */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="holder" />
              <div className="relative z-[1]">
                <h2 className="flex gap-[11px] items-center text-[17px] leading-[1.3] tracking-[-0.01em] font-bold text-[#0F172A]">
                  <span className="grid place-items-center w-[42px] h-[42px] rounded-[12px] bg-[#EFF4FF] border border-[#D8E4FA] shrink-0">
                    <svg
                      className="w-[21px] h-[21px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#3563C9"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3.5-7 8-7s8 2 8 7" />
                    </svg>
                  </span>
                  <span>
                    <small className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B6496] mb-[1px]">
                      Step 1 of 5
                    </small>
                    Account holder
                  </span>
                </h2>

                <label
                  htmlFor="holderName"
                  className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]"
                >
                  Full name (required)
                  <span className="flex items-center gap-[9px] h-[48px] min-h-[48px] max-h-[48px] px-3 mt-1.5 rounded-[12px] border-[1.5px] border-[#CBD5E1] hover:border-[#94A3B8] bg-white/82 transition-[border-color,box-shadow] focus-within:border-[#2856A6] focus-within:shadow-[0_0_0_3.5px_rgba(40,86,166,0.14)]">
                    <svg
                      className="w-[21px] h-[21px] shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7D8AA5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3.5-7 8-7s8 2 8 7" />
                    </svg>
                    <input
                      ref={holderRef}
                      id="holderName"
                      type="text"
                      enterKeyHint="next"
                      placeholder="e.g. Asha Sharma"
                      autoComplete="name"
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value)}
                      onKeyDown={(e) => handleFormEnterAdvance(e, 'upi')}
                      className="w-full border-0 outline-0 py-3 bg-transparent text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8]"
                    />
                  </span>
                </label>

                <div className="flex items-center gap-0 my-3">
                  <MascotCharacter variant="holder" />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-3.5 pl-[18px] text-[13.5px] leading-[1.5] text-[#24304A]">
                    Type your name <b>exactly as in your bank passbook</b>.
                  </div>
                </div>

                <div className="mt-3 px-3 py-2.5 rounded-[11px] bg-white/42 border border-white/72 border-l-[3px] border-l-[#2856A6] text-[12px] text-[#334155] leading-[1.45]">
                  <b>KYC Standard:</b> Your name must match your bank passbook or PAN/KYC record for
                  seamless IMPS, NEFT &amp; UPI settlement.
                </div>
              </div>
            </section>

            {/* STEP 2 OF 5: BANK AND UPI ID */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="bank" />
              <div className="relative z-[1]">
                <h2 className="flex gap-[11px] items-center text-[17px] leading-[1.3] tracking-[-0.01em] font-bold text-[#0F172A]">
                  <span className="grid place-items-center w-[42px] h-[42px] rounded-[12px] bg-[#EFF4FF] border border-[#D8E4FA] shrink-0">
                    <svg
                      className="w-[21px] h-[21px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#3563C9"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 9l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" />
                    </svg>
                  </span>
                  <span>
                    <small className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B6496] mb-[1px]">
                      Step 2 of 5
                    </small>
                    Bank and UPI ID
                  </span>
                </h2>

                <div className="flex items-center gap-0 my-3 flex-row-reverse">
                  <MascotCharacter variant="bank" flipped />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-[18px] pl-3.5 text-[13.5px] leading-[1.5] text-[#24304A]">
                    Your money arrives here. Find your UPI ID in your UPI app profile.
                  </div>
                </div>

                {/* UPI ID */}
                <label
                  htmlFor="upiId"
                  className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]"
                >
                  UPI ID (required)
                  <span
                    className={`flex items-center gap-[9px] h-[48px] min-h-[48px] max-h-[48px] px-3 mt-1.5 rounded-[12px] border-[1.5px] bg-white/82 transition-[border-color,box-shadow] ${
                      upiQuality.inputClass === 'err'
                        ? 'border-[#DC2626] shadow-[0_0_0_3px_rgba(220,38,38,0.12)]'
                        : upiQuality.inputClass === 'warn'
                          ? 'border-[#D97706] shadow-[0_0_0_3px_rgba(217,119,6,0.12)]'
                          : upiQuality.inputClass === 'ok'
                            ? 'border-[#12805C] focus-within:shadow-[0_0_0_3.5px_rgba(40,86,166,0.14)]'
                            : 'border-[#CBD5E1] hover:border-[#94A3B8] focus-within:border-[#2856A6] focus-within:shadow-[0_0_0_3.5px_rgba(40,86,166,0.14)]'
                    }`}
                  >
                    <svg
                      className="w-[21px] h-[21px] shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7D8AA5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M16 12a4 4 0 10-4 4c2 0 4-1.5 4-4v1.5a2.5 2.5 0 005 0V12a9 9 0 10-4 7.5" />
                    </svg>
                    <input
                      ref={upiRef}
                      id="upiId"
                      type="text"
                      enterKeyHint="next"
                      placeholder="e.g. asha@oksbi"
                      autoComplete="off"
                      inputMode="email"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      onKeyDown={(e) => handleFormEnterAdvance(e, 'ifsc')}
                      className="w-full border-0 outline-0 py-3 bg-transparent text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8]"
                    />
                  </span>
                </label>
                <em
                  className={`block h-[36px] min-h-[36px] max-h-[36px] leading-[18px] overflow-hidden mt-1.5 not-italic text-[12.5px] ${hintToneClass(
                    upiQuality.tone
                  )}`}
                >
                  {upiQuality.hintText}
                </em>

                {/* Bank account (READ-ONLY card locked behind IFSC + Last 4) */}
                <label className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]">
                  Bank account
                  <div className="flex items-center gap-2.5 h-[48px] min-h-[48px] max-h-[48px] mt-1.5 px-3 border-[1.5px] border-[#E2E8F0] rounded-[12px] bg-white/82">
                    <span
                      className="w-[30px] h-[30px] min-w-[30px] rounded-full overflow-hidden grid place-items-center shrink-0"
                      style={{
                        background: bankAndAppState.selectedBank ? '#FFFFFF' : '#64748B',
                        border: bankAndAppState.selectedBank
                          ? '1px solid #D8E0EF'
                          : '1px solid transparent',
                      }}
                      aria-hidden="true"
                    >
                      {bankAndAppState.selectedBank ? (
                        <BankBrandIcon
                          bank={resolvedBankEntry}
                          fallbackLabel={lastVerifiedIfsc?.bankCode || bankAndAppState.selectedBank}
                          size="sm"
                        />
                      ) : (
                        <Landmark className="w-[17px] h-[17px] text-white stroke-[2.1]" />
                      )}
                    </span>
                    <span
                      className={`flex-1 whitespace-nowrap overflow-hidden text-ellipsis ${
                        bankAndAppState.selectedBank
                          ? 'text-[14.5px] font-semibold text-[#24304A]'
                          : 'text-[13.5px] font-normal text-[#66728C]'
                      }`}
                    >
                      {bankAndAppState.selectedBank || bankAndAppState.bankPlaceholder}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold tracking-[0.04em] uppercase px-2 py-[3px] rounded-full shrink-0 transition-colors duration-200 ${
                        bankAndAppState.bankPillTone === 'ok'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : bankAndAppState.bankPillTone === 'warn'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {bankAndAppState.bankPillText}
                    </span>
                  </div>
                </label>

                {/* Branch & Supported Payment Rails Row */}
                <div className="flex items-center justify-between gap-2 h-[30px] min-h-[30px] max-h-[30px] mt-1.5 px-0.5 overflow-hidden">
                  <span className="text-[11.5px] text-[#475569] whitespace-nowrap overflow-hidden text-ellipsis flex-1">
                    {branchLocationText}
                  </span>
                  <span
                    className="flex items-center gap-1 shrink-0"
                    aria-label="Supported payment rails"
                  >
                    {(
                      [
                        { label: 'UPI', on: Boolean(lastVerifiedIfsc?.upi) },
                        { label: 'IMPS', on: Boolean(lastVerifiedIfsc?.imps) },
                        { label: 'NEFT', on: Boolean(lastVerifiedIfsc?.neft) },
                        { label: 'RTGS', on: Boolean(lastVerifiedIfsc?.rtgs) },
                      ] as const
                    ).map((rail) => (
                      <span
                        key={rail.label}
                        className={`text-[10px] font-bold tracking-[0.03em] px-1.5 py-[2px] rounded-[6px] border transition-colors duration-200 ${
                          rail.on
                            ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
                            : 'bg-[#E2E8F0]/70 text-[#64748B] border-[#CBD5E1]/80'
                        }`}
                      >
                        {rail.label}
                      </span>
                    ))}
                  </span>
                </div>
                <em
                  className={`block h-[36px] min-h-[36px] max-h-[36px] leading-[18px] overflow-hidden mt-1.5 not-italic text-[12.5px] ${hintToneClass(
                    bankAndAppState.bankHintTone
                  )}`}
                >
                  {bankAndAppState.bankHintText}
                </em>

                {/* Branch IFSC */}
                <label
                  htmlFor="ifsc"
                  className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]"
                >
                  Branch IFSC (required)
                  <span className="flex items-center gap-[9px] h-[48px] min-h-[48px] max-h-[48px] px-3 mt-1.5 rounded-[12px] border-[1.5px] border-[#CBD5E1] hover:border-[#94A3B8] bg-white/82 transition-[border-color,box-shadow] focus-within:border-[#2856A6] focus-within:shadow-[0_0_0_3.5px_rgba(40,86,166,0.14)]">
                    <svg
                      className="w-[21px] h-[21px] shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7D8AA5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4z" />
                    </svg>
                    <input
                      ref={ifscRef}
                      id="ifsc"
                      type="text"
                      enterKeyHint="next"
                      placeholder="e.g. SBIN0001234"
                      autoComplete="off"
                      maxLength={11}
                      value={ifscCode}
                      onChange={(e) => {
                        const raw = e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 11);
                        setIfscCode(raw);
                        void runIfscCheckForCode(raw);
                      }}
                      onKeyDown={(e) => handleFormEnterAdvance(e, 'last4')}
                      className="w-full border-0 outline-0 py-3 bg-transparent text-[15px] font-normal text-[#0F172A] tabular-nums placeholder:text-[#94A3B8]"
                    />
                  </span>
                </label>
                <em
                  className={`block h-[36px] min-h-[36px] max-h-[36px] leading-[18px] overflow-hidden mt-1.5 not-italic text-[12.5px] ${hintToneClass(
                    ifscHint.tone
                  )}`}
                >
                  {ifscHint.text}
                </em>

                {/* Account last 4 digits */}
                <label
                  htmlFor="accountLast4"
                  className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]"
                >
                  Account last 4 digits (required)
                  <span className="flex items-center gap-[9px] h-[48px] min-h-[48px] max-h-[48px] px-3 mt-1.5 rounded-[12px] border-[1.5px] border-[#CBD5E1] hover:border-[#94A3B8] bg-white/82 transition-[border-color,box-shadow] focus-within:border-[#2856A6] focus-within:shadow-[0_0_0_3.5px_rgba(40,86,166,0.14)]">
                    <svg
                      className="w-[21px] h-[21px] shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#7D8AA5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17" />
                    </svg>
                    <input
                      ref={last4Ref}
                      id="accountLast4"
                      type="text"
                      enterKeyHint="done"
                      placeholder="e.g. 4821"
                      inputMode="numeric"
                      maxLength={4}
                      value={accountLast4}
                      onChange={(e) =>
                        setAccountLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      onKeyDown={(e) => handleFormEnterAdvance(e, 'consent')}
                      className="w-full border-0 outline-0 py-3 bg-transparent text-[15px] font-normal text-[#0F172A] tabular-nums placeholder:text-[#94A3B8]"
                    />
                  </span>
                </label>
                <em className="block h-[36px] min-h-[36px] max-h-[36px] leading-[18px] overflow-hidden mt-1.5 not-italic text-[12.5px] text-[#66728C]">
                  Matches your payout to the right account safely—never enter your full account number.
                </em>

                <div className="mt-3 px-3 py-2.5 rounded-[11px] bg-white/42 border border-white/72 border-l-[3px] border-l-[#2856A6] text-[12px] text-[#334155] leading-[1.45]">
                  <b>Verification Scope:</b> Branch IFSC is verified live via the RBI/NPCI directory.
                  Both IFSC and last 4 digits are required to unlock bank &amp; UPI app confirmation.
                </div>
              </div>
            </section>

            {/* STEP 3 OF 5: YOUR UPI APP */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="app" />
              <div className="relative z-[1]">
                <h2 className="flex gap-[11px] items-center text-[17px] leading-[1.3] tracking-[-0.01em] font-bold text-[#0F172A]">
                  <span className="grid place-items-center w-[42px] h-[42px] rounded-[12px] bg-[#EFF4FF] border border-[#D8E4FA] shrink-0">
                    <svg
                      className="w-[21px] h-[21px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#3563C9"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M7 2h10v20H7zM11 18h2" />
                    </svg>
                  </span>
                  <span>
                    <small className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B6496] mb-[1px]">
                      Step 3 of 5
                    </small>
                    Your UPI app
                  </span>
                </h2>

                <label className="block font-semibold text-[13.5px] text-[#1E293B] mt-[15px]">
                  Detected UPI app
                  <div className="flex items-center gap-2.5 h-[48px] min-h-[48px] max-h-[48px] mt-1.5 px-3 border-[1.5px] border-[#E2E8F0] rounded-[12px] bg-white/82">
                    <span
                      className="w-[30px] h-[30px] min-w-[30px] rounded-full overflow-hidden grid place-items-center shrink-0"
                      style={{
                        background:
                          bankAndAppState.selectedApp === 'Google Pay'
                            ? '#4285F4'
                            : bankAndAppState.selectedApp === 'PhonePe'
                              ? '#5F259F'
                              : bankAndAppState.selectedApp === 'Paytm'
                                ? '#00BAF2'
                                : bankAndAppState.selectedApp === 'Amazon Pay'
                                  ? '#232F3E'
                                  : bankAndAppState.selectedApp === 'BHIM'
                                    ? '#F37021'
                                    : bankAndAppState.selectedApp === 'Bank UPI App'
                                      ? '#3563C9'
                                      : bankAndAppState.selectedApp
                                        ? '#475569'
                                        : '#64748B',
                      }}
                      aria-hidden="true"
                    >
                      {bankAndAppState.selectedApp ? (
                        <UpiAppLogo
                          appId={selectedAppMapped.preferredApp}
                          customAppName={selectedAppMapped.otherUpiApp}
                          className="w-5 h-5"
                        />
                      ) : (
                        <Smartphone className="w-[17px] h-[17px] text-white stroke-[2.1]" />
                      )}
                    </span>
                    <span
                      className={`flex-1 whitespace-nowrap overflow-hidden text-ellipsis ${
                        bankAndAppState.selectedApp
                          ? 'text-[14.5px] font-semibold text-[#24304A]'
                          : 'text-[13.5px] font-normal text-[#66728C]'
                      }`}
                    >
                      {bankAndAppState.selectedApp || bankAndAppState.appPlaceholder}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold tracking-[0.04em] uppercase px-2 py-[3px] rounded-full shrink-0 transition-colors duration-200 ${
                        bankAndAppState.appPillTone === 'ok'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : bankAndAppState.appPillTone === 'warn'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {bankAndAppState.appPillText}
                    </span>
                  </div>
                </label>
                <em
                  className={`block h-[36px] min-h-[36px] max-h-[36px] leading-[18px] overflow-hidden mt-1.5 not-italic text-[12.5px] ${hintToneClass(
                    bankAndAppState.appHintTone
                  )}`}
                >
                  {bankAndAppState.appHintText}
                </em>

                <div className="flex items-center gap-0 my-3">
                  <MascotCharacter variant="app" />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-3.5 pl-[18px] text-[13.5px] leading-[1.5] text-[#24304A]">
                    Pick the app where your UPI ID above is active.
                  </div>
                </div>
              </div>
            </section>

            {/* STEP 4 OF 5: APP PIN LOCK */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="pin" />
              <div className="relative z-[1]">
                <h2 className="flex gap-[11px] items-center text-[17px] leading-[1.3] tracking-[-0.01em] font-bold text-[#0F172A]">
                  <span className="grid place-items-center w-[42px] h-[42px] rounded-[12px] bg-[#EFF4FF] border border-[#D8E4FA] shrink-0">
                    <svg
                      className="w-[21px] h-[21px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#3563C9"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4" />
                    </svg>
                  </span>
                  <span>
                    <small className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B6496] mb-[1px]">
                      Step 4 of 5
                    </small>
                    App PIN lock
                  </span>
                </h2>

                <div className="flex items-center gap-0 my-3 flex-row-reverse">
                  <MascotCharacter variant="pin" flipped />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-[18px] pl-3.5 text-[13.5px] leading-[1.5] text-[#24304A]">
                    This 4-digit PIN guards your saved details. It is <b>not your UPI PIN</b>, so
                    keep it different.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openPinModal('change')}
                  className="flex gap-2 items-center justify-center w-full min-h-[50px] mt-2.5 rounded-[12px] border-[1.5px] border-[#D8E0EF] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC] active:scale-[0.982] text-[#24304A] font-semibold text-[15px] transition-all cursor-pointer"
                >
                  <svg
                    className="w-[21px] h-[21px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#3563C9"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4" />
                  </svg>
                  <span>
                    {storedPinHash || pendingNewPin ? 'Change app PIN' : 'Set app PIN'}
                  </span>
                </button>

                <div className="mt-3 px-3 py-2.5 rounded-[11px] bg-white/42 border border-white/72 border-l-[3px] border-l-[#2856A6] text-[12px] text-[#334155] leading-[1.45]">
                  <b>Vault Security Lock:</b> Protects your saved payout details. Always keep it
                  different from your 4/6-digit UPI transaction PIN.
                </div>
              </div>
            </section>

            {/* STEP 5 OF 5: CONFIRM AND SAVE */}
            <section className="relative isolate overflow-hidden rounded-[20px] p-5 mb-4 bg-white/55 backdrop-blur-md border border-white/72 shadow-[0_8px_28px_rgba(20,56,127,0.07),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color] duration-200 focus-within:border-[#CBD5E1] focus-within:shadow-[0_4px_12px_rgba(15,23,42,0.05),0_14px_32px_rgba(20,56,127,0.08)]">
              <SectionWatermark kind="confirm" />
              <div className="relative z-[1]">
                <h2 className="flex gap-[11px] items-center text-[17px] leading-[1.3] tracking-[-0.01em] font-bold text-[#0F172A]">
                  <span className="grid place-items-center w-[42px] h-[42px] rounded-[12px] bg-[#EFF4FF] border border-[#D8E4FA] shrink-0">
                    <svg
                      className="w-[21px] h-[21px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#3563C9"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12l5 5L20 6" />
                    </svg>
                  </span>
                  <span>
                    <small className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B6496] mb-[1px]">
                      Step 5 of 5
                    </small>
                    Confirm and save
                  </span>
                </h2>

                <div className="flex items-center gap-0 my-3">
                  <MascotCharacter variant="confirm" />
                  <div className="relative z-[1] flex-1 bg-transparent border border-[#3563C9]/16 rounded-[16px] py-3 pr-3.5 pl-[18px] text-[13.5px] leading-[1.5] text-[#24304A]">
                    Almost done! Check your details once more.
                  </div>
                </div>

                {/* Live Payout Verification Summary Card */}
                <div className="mt-3 px-3.5 py-3 rounded-[13px] bg-white/42 border border-white/72">
                  <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#475569] mb-2">
                    Payout Verification Summary
                  </div>
                  <div className="flex items-center justify-between gap-3 h-[24px] leading-[24px] text-[12.5px] border-b border-dashed border-[#E2E8F0]">
                    <span className="text-[#64748B] shrink-0">Account holder</span>
                    <span
                      className={`text-right whitespace-nowrap overflow-hidden text-ellipsis tabular-nums ${
                        holderName.trim()
                          ? 'text-[#0F172A] font-semibold'
                          : 'text-[#94A3B8] font-medium'
                      }`}
                    >
                      {holderName.trim() || 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 h-[24px] leading-[24px] text-[12.5px] border-b border-dashed border-[#E2E8F0]">
                    <span className="text-[#64748B] shrink-0">UPI ID &amp; app</span>
                    <span
                      className={`text-right whitespace-nowrap overflow-hidden text-ellipsis tabular-nums ${
                        upiId.trim()
                          ? 'text-[#0F172A] font-semibold'
                          : 'text-[#94A3B8] font-medium'
                      }`}
                    >
                      {upiId.trim()
                        ? bankAndAppState.selectedApp
                          ? `${upiId.trim()} • ${bankAndAppState.selectedApp}`
                          : upiId.trim()
                        : 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 h-[24px] leading-[24px] text-[12.5px] border-b border-dashed border-[#E2E8F0]">
                    <span className="text-[#64748B] shrink-0">Bank &amp; IFSC</span>
                    <span
                      className={`text-right whitespace-nowrap overflow-hidden text-ellipsis tabular-nums ${
                        bankAndAppState.selectedBank || cleanIfsc
                          ? 'text-[#0F172A] font-semibold'
                          : 'text-[#94A3B8] font-medium'
                      }`}
                    >
                      {bankAndAppState.selectedBank
                        ? cleanIfsc
                          ? `${bankAndAppState.selectedBank} • ${cleanIfsc}`
                          : bankAndAppState.selectedBank
                        : cleanIfsc || 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 h-[24px] leading-[24px] text-[12.5px]">
                    <span className="text-[#64748B] shrink-0">Account digits</span>
                    <span
                      className={`text-right whitespace-nowrap overflow-hidden text-ellipsis tabular-nums ${
                        accountLast4.trim()
                          ? 'text-[#0F172A] font-semibold'
                          : 'text-[#94A3B8] font-medium'
                      }`}
                    >
                      {accountLast4.trim() ? `•••• ${accountLast4.trim()}` : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Declaration checkbox */}
                <label className="flex gap-2.5 items-center mt-[15px] text-[13.5px] font-semibold text-[#1E293B] cursor-pointer">
                  <input
                    ref={consentRef}
                    id="consentCheck"
                    type="checkbox"
                    checked={consentChecked}
                    onChange={handleConsentChange}
                    className="w-4 h-4 shrink-0 accent-[#0F766E] cursor-pointer"
                  />
                  <span>
                    These details are mine. I allow BeepBoop and Cashfree to verify them for payouts.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!consentChecked || saving || removing}
                  onClick={() => void handleVerifyAndSave()}
                  className="flex gap-2 items-center justify-center w-full min-h-[50px] mt-2.5 rounded-[12px] border-[1.5px] border-[#0F766E] bg-[#0F766E] hover:bg-[#0D655E] hover:border-[#0D655E] disabled:bg-[#91A99F] disabled:border-[#91A99F] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.982] text-white font-semibold text-[15px] shadow-[0_4px_12px_rgba(15,118,110,0.22)] transition-all cursor-pointer"
                >
                  <svg
                    className="w-[21px] h-[21px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6" />
                  </svg>
                  <span>{saving ? 'Verifying details…' : 'Verify and save details'}</span>
                </button>

                <button
                  type="button"
                  disabled={!hasSavedRecord || saving || removing}
                  onClick={() => {
                    if (storedPinHash) {
                      openPinModal('remove');
                    } else {
                      void performRemoveSavedDetails();
                    }
                  }}
                  className="flex gap-2 items-center justify-center w-full min-h-[50px] mt-2.5 rounded-[12px] border-[1.5px] border-[#F3CBC7] bg-white hover:bg-[#FEF2F2] hover:border-[#FCA5A5] disabled:opacity-42 disabled:cursor-not-allowed active:scale-[0.982] text-[#B42318] font-semibold text-[15px] transition-all cursor-pointer"
                >
                  <svg
                    className="w-[21px] h-[21px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#B42318"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14" />
                  </svg>
                  <span>{removing ? 'Removing…' : 'Remove saved details'}</span>
                </button>
              </div>
            </section>

            {/* TRUST FOOTER */}
            <footer className="text-center text-[11.5px] text-[#64748B] pt-1 px-2 pb-2.5 leading-[1.5]">
              <b>BeepBoop Payouts</b> • Cashfree Verification Partner • Protected by Google Firebase
              &amp; Cloud Firewall
              <br />
              Live RBI/NPCI IFSC verification • Never share your UPI PIN, OTP, CVV, or full bank
              account number
            </footer>

            <PoweredByEcoFooter tone="on-light" className="pb-2" />
          </>
        )}
      </main>

      {/* ================= PIN MODAL (#pinShade from HTML) ================= */}
      {pinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pinModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalBusy) setPinModalOpen(false);
          }}
          className="fixed inset-0 z-[1000] bg-[#0C162B]/58 flex items-center justify-center p-[18px]"
        >
          <div className="w-[min(100%,390px)] bg-white rounded-[22px] p-[22px] shadow-[0_24px_80px_rgba(7,21,43,0.34)] relative">
            <button
              type="button"
              aria-label="Close"
              onClick={() => !modalBusy && setPinModalOpen(false)}
              className="absolute right-3.5 top-3 w-[34px] h-[34px] rounded-lg flex items-center justify-center text-[22px] text-[#24304A] hover:bg-slate-100 cursor-pointer"
            >
              ×
            </button>
            <h3 id="pinModalTitle" className="text-[20px] font-bold text-[#14387F] mb-[7px] pr-8">
              {pinModalStage === 'current'
                ? pinModalPurpose === 'remove'
                  ? 'Confirm with your app PIN'
                  : 'Unlock your app PIN'
                : pinModalStage === 'forgot'
                  ? 'Verify Security Details'
                  : 'Set your new app PIN'}
            </h3>
            <p className="text-[13px] text-[#66728C] mb-3.5">
              {pinModalStage === 'current'
                ? pinModalPurpose === 'remove'
                  ? 'Enter your 4-digit app PIN to remove saved payout details.'
                  : 'Enter your current 4-digit PIN to unlock PIN settings.'
                : pinModalStage === 'forgot'
                  ? 'Enter your saved UPI ID and Branch IFSC code to reset your PIN.'
                  : 'Choose a new 4-digit PIN. Do not use your UPI PIN.'}
            </p>

            {pinModalStage === 'current' && (
              <div>
                <label htmlFor="modalCurrentPin" className="block text-[13.5px] font-semibold text-[#1E293B]">
                  Current PIN
                </label>
                <input
                  ref={modalCurrentPinRef}
                  id="modalCurrentPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="current-password"
                  placeholder="••••"
                  value={modalCurrentPin}
                  onChange={(e) =>
                    setModalCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePinModalContinue();
                    }
                  }}
                  className="w-full p-[13px] border-[1.5px] border-[#D8E0EF] rounded-[12px] mt-[5px] mb-[11px] font-inherit tracking-[5px] text-center outline-none focus:border-[#3563C9]"
                />
              </div>
            )}

            {pinModalStage === 'new' && (
              <div>
                <label htmlFor="modalNewPin" className="block text-[13.5px] font-semibold text-[#1E293B]">
                  New 4-digit PIN
                </label>
                <input
                  ref={modalNewPinRef}
                  id="modalNewPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  placeholder="••••"
                  value={modalNewPin}
                  onChange={(e) =>
                    setModalNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePinModalContinue();
                    }
                  }}
                  className="w-full p-[13px] border-[1.5px] border-[#D8E0EF] rounded-[12px] mt-[5px] mb-[11px] font-inherit tracking-[5px] text-center outline-none focus:border-[#3563C9]"
                />
                <label htmlFor="modalConfirmPin" className="block text-[13.5px] font-semibold text-[#1E293B]">
                  Confirm new PIN
                </label>
                <input
                  id="modalConfirmPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  placeholder="••••"
                  value={modalConfirmPin}
                  onChange={(e) =>
                    setModalConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePinModalContinue();
                    }
                  }}
                  className="w-full p-[13px] border-[1.5px] border-[#D8E0EF] rounded-[12px] mt-[5px] mb-[11px] font-inherit tracking-[5px] text-center outline-none focus:border-[#3563C9]"
                />
              </div>
            )}

            {pinModalStage === 'forgot' && (
              <div>
                <label htmlFor="modalForgotUpi" className="block text-[13.5px] font-semibold text-[#1E293B]">
                  Saved UPI ID
                </label>
                <input
                  ref={modalForgotUpiRef}
                  id="modalForgotUpi"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. asha@oksbi"
                  value={modalForgotUpi}
                  onChange={(e) => setModalForgotUpi(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePinModalContinue();
                    }
                  }}
                  className="w-full p-[13px] border-[1.5px] border-[#D8E0EF] rounded-[12px] mt-[5px] mb-[11px] font-inherit text-left outline-none focus:border-[#3563C9]"
                />
                <label htmlFor="modalForgotIfsc" className="block text-[13.5px] font-semibold text-[#1E293B]">
                  Saved Branch IFSC
                </label>
                <input
                  id="modalForgotIfsc"
                  type="text"
                  autoComplete="off"
                  maxLength={11}
                  placeholder="e.g. SBIN0001234"
                  value={modalForgotIfsc}
                  onChange={(e) =>
                    setModalForgotIfsc(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11)
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePinModalContinue();
                    }
                  }}
                  className="w-full p-[13px] border-[1.5px] border-[#D8E0EF] rounded-[12px] mt-[5px] mb-[11px] font-inherit text-left uppercase outline-none focus:border-[#3563C9]"
                />
              </div>
            )}

            <div className="text-[#B42318] min-h-[20px] text-[12px]" aria-live="polite">
              {modalPinError}
            </div>

            <button
              type="button"
              disabled={modalBusy}
              onClick={() => void handlePinModalContinue()}
              className={`w-full min-h-[50px] mt-2.5 rounded-[12px] font-semibold text-[15px] text-white transition-colors cursor-pointer disabled:opacity-50 ${
                pinModalStage === 'current' && pinModalPurpose === 'remove'
                  ? 'bg-[#B42318] hover:bg-[#991B1B] border-[#B42318]'
                  : 'bg-[#12805C] hover:bg-[#0E6B4C] border-[#12805C]'
              }`}
            >
              {modalBusy
                ? 'Please wait…'
                : pinModalStage === 'current'
                  ? pinModalPurpose === 'remove'
                    ? 'Remove details'
                    : 'Unlock'
                  : pinModalStage === 'forgot'
                    ? 'Verify UPI & IFSC'
                    : 'Save new PIN'}
            </button>

            {pinModalStage === 'current' && pinModalWrongAttempts >= 7 && (
              <button
                type="button"
                onClick={() => {
                  setPinModalStage('forgot');
                  setModalPinError('');
                  window.setTimeout(() => modalForgotUpiRef.current?.focus(), 60);
                }}
                className="w-full min-h-[36px] mt-2 bg-transparent border-0 text-[#2856A6] text-[13px] font-semibold underline cursor-pointer"
              >
                Forgot PIN?
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= FULLSCREEN VERIFICATION MODAL (#verifyShade from HTML) ================= */}
      {verifyModal && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[1100] bg-[#07120F]/94 flex flex-col items-center justify-center p-[18px] text-white select-none"
        >
          <div className="w-[min(100%,360px)] text-center">
            <div
              className={`w-[190px] h-[190px] border-8 rounded-full mx-auto mb-[22px] grid place-items-center relative ${
                verifyModal.stage === 'verifying'
                  ? 'border-[#24543f] border-t-[#29d17d] animate-[spin_1s_linear_infinite]'
                  : verifyModal.stage === 'success'
                    ? 'border-[#12805C]'
                    : 'border-[#DC2626]'
              }`}
            >
              <div
                className={`w-[118px] h-[118px] rounded-full grid place-items-center overflow-hidden p-2.5 transition-colors duration-200 ${
                  verifyModal.stage === 'verifying'
                    ? 'bg-white text-[#12805C] shadow-[inset_0_0_0_2px_rgba(18,128,92,0.12)] animate-[spin_1s_linear_infinite_reverse]'
                    : verifyModal.stage === 'success'
                      ? 'bg-[#12805C] text-white'
                      : 'bg-[#DC2626] text-white'
                }`}
              >
                {verifyModal.stage === 'success' ? (
                  <span className="text-[64px] leading-none font-bold text-white">✓</span>
                ) : verifyModal.stage === 'failed' ? (
                  <span className="text-[66px] leading-none font-bold text-white">×</span>
                ) : (
                  <span className="w-[94px] h-[94px] rounded-full grid place-items-center bg-white shadow-[inset_0_0_0_1px_rgba(20,56,127,0.08)]">
                    <BankBrandIcon
                      bank={resolveIndianBank(verifyModal.bankNameForLogo)}
                      fallbackLabel={verifyModal.bankCodeForLogo || verifyModal.bankNameForLogo}
                      size="lg"
                    />
                  </span>
                )}
              </div>
            </div>

            <h2 className="text-[17px] font-bold text-white flex justify-center">
              {verifyModal.titleText}
            </h2>

            <div className="h-2 bg-[#244336] rounded-[20px] overflow-hidden mt-[18px] mb-2.5">
              <span
                className={`block h-full transition-[width] duration-150 linear ${
                  verifyModal.stage === 'failed' ? 'bg-[#EF4444]' : 'bg-[#29d17d]'
                }`}
                style={{ width: `${verifyModal.percent}%` }}
              />
            </div>

            <div
              className={`text-[14px] min-h-[44px] tabular-nums ${
                verifyModal.stage === 'failed' ? 'text-[#FCA5A5] font-semibold' : 'text-[#d7eee2]'
              }`}
            >
              {verifyModal.statusText}
            </div>

            {verifyModal.showContinue && (
              <button
                type="button"
                onClick={() => {
                  const wasSuccess = verifyModal.stage === 'success';
                  setVerifyModal(null);
                  if (wasSuccess && onNavigateToPayment) {
                    onNavigateToPayment();
                  }
                }}
                className="w-full max-w-[180px] min-h-[50px] mx-auto mt-5 rounded-[12px] bg-white text-[#173B31] font-semibold text-[15px] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Continue
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= FLOATING TOAST ================= */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed left-1/2 bottom-[22px] z-[1200] bg-[#173B31] text-white px-4 py-3 rounded-[13px] shadow-[0_8px_30px_rgba(0,0,0,0.16)] text-[13px] max-w-[calc(100%-30px)] transition-all duration-250 pointer-events-none ${
          toastVisible
            ? 'opacity-100 -translate-x-1/2 translate-y-0'
            : 'opacity-0 -translate-x-1/2 translate-y-5'
        }`}
      >
        {toastMsg}
      </div>

      {/* ================= LIVE OFFLINE / ONLINE PILL ================= */}
      <div
        role="status"
        aria-live="assertive"
        aria-hidden={!netAlert.visible}
        className={`fixed top-3 left-1/2 z-[1150] flex items-center gap-2 max-w-[calc(100%-24px)] px-3.5 py-[9px] rounded-full text-[12.5px] font-semibold leading-[1.3] shadow-[0_10px_28px_rgba(15,23,42,0.18)] backdrop-blur-md border transition-all duration-250 ${
          netAlert.visible
            ? 'opacity-100 -translate-x-1/2 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-x-1/2 -translate-y-6 pointer-events-none'
        } ${
          netAlert.mode === 'offline'
            ? 'bg-[#991B1B]/94 text-[#FEF2F2] border-[#FCA5A5]/45'
            : 'bg-[#12805C]/95 text-[#ECFDF5] border-[#86EFAC]/45'
        }`}
      >
        {netAlert.mode === 'offline' ? (
          <WifiOff className="w-4 h-4 shrink-0" />
        ) : (
          <Wifi className="w-4 h-4 shrink-0" />
        )}
        <span>{netAlert.text}</span>
      </div>
    </div>
  );
};
