import React, { useEffect, useMemo, useRef, useState } from 'react';
import { reauthenticateWithPopup } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Landmark,
  Languages,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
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
import {
  getBankSuggestions,
  getOtherUpiSuggestions,
  resolveIndianBank,
  resolveOtherUpiApp,
  UPI_APP_CATALOG,
  validateBankNameLocal,
  validateHolderNameLocal,
  validateUpiIdLocal,
} from '../data/indianBanks';
import { BankBrandIcon, UpiAppLogo } from './PaymentBrandIcons';
import { playPaymentSavedSuccessSound, unlockCueAudio } from '../utils/callSounds';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface PaymentSetupPageProps {
  member: MemberProfile;
  onPaymentConfiguredChange: (configured: boolean, integrityHash?: string) => void;
  onNavigateToPayment?: () => void;
  onBack: () => void;
}

type Lang = 'en' | 'hi';

type SaveOverlayPhase =
  | null
  | {
      stage: 'verifying' | 'success';
      percent: number;
      themeColor: string;
      bankLabel: string;
      statusText: string;
    };

type ForgotPinStage = 'none' | 'proof' | 'reset_pin';

const MAX_CONSECUTIVE_GAP_MS = 20_000;
const REQUIRED_WRONG_STREAK = 7;

const ValidationCircle: React.FC<{
  state: 'idle' | 'valid' | 'invalid';
  title?: string;
}> = ({ state, title }) => {
  if (state === 'idle') return null;
  if (state === 'valid') {
    return (
      <span
        title={title || 'Verified format'}
        aria-label={title || 'Verified format'}
        className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0"
      >
        <Check className="w-3 h-3 stroke-[3]" />
      </span>
    );
  }
  return (
    <span
      title={title || 'Invalid details'}
      aria-label={title || 'Invalid details'}
      className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs shrink-0"
    >
      <X className="w-3 h-3 stroke-[3]" />
    </span>
  );
};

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
        <span className="text-xs font-bold text-white">{label}</span>
        <button
          type="button"
          onClick={onToggleShowPin}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-300 hover:text-white transition-colors cursor-pointer"
        >
          {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{showPin ? 'Hide' : 'Show'}</span>
        </button>
      </div>
      <div className="flex items-center gap-3">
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
            className={`w-13 h-14 text-center text-xl font-mono font-black tracking-widest rounded-2xl border bg-[#21133F] text-white outline-none focus:ring-2 transition-all tabular-nums disabled:opacity-50 ${
              errorHighlight
                ? 'border-red-500 focus:ring-red-500/40'
                : digits[idx]
                  ? 'border-emerald-500/75 focus:ring-emerald-500/35'
                  : 'border-purple-500/45 focus:ring-purple-500/50'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

function normalizeBankCompare(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeTextCompare(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

const COPY: Record<
  Lang,
  {
    toggleLabel: string;
    formTag: string;
    title: string;
    subtitle: string;
    statusActive: string;
    statusInactive: string;
    vaultNoticeTitle: string;
    vaultNoticeBody: string;
    gatewayNoticeTitle: string;
    gatewayNoticeBody: string;
    loading: string;
    sec1Title: string;
    sec1Desc: string;
    holderLabel: string;
    holderPlaceholder: string;
    holderHint: string;
    sec2Title: string;
    sec2Desc: string;
    upiLabel: string;
    upiPlaceholder: string;
    upiHint: string;
    bankLabel: string;
    bankPlaceholder: string;
    bankHint: string;
    ifscLabel: string;
    ifscPlaceholder: string;
    last4Label: string;
    last4Placeholder: string;
    sec3Title: string;
    sec3Desc: string;
    appLabel: string;
    otherAppLabel: string;
    otherAppPlaceholder: string;
    otherAppHint: string;
    pinSectionTitle: string;
    pinSectionDescCreate: string;
    pinSectionDescActive: string;
    pinCreateLabel: string;
    pinConfirmLabel: string;
    pinQuickSaveBtn: string;
    pinQuickSavingBtn: string;
    pinChangeBtn: string;
    pinCancelChangeBtn: string;
    pinActiveBadge: string;
    pinGateTitle: string;
    pinGateSubtitle: string;
    pinGateInputLabel: string;
    pinUnlockBtn: string;
    pinVerifyingBtn: string;
    pinWrongAttempt: string;
    pinGapResetNotice: string;
    pinStreakReadyNotice: string;
    forgotPinBtn: string;
    proofStepTag: string;
    proofTitle: string;
    proofSubtitle: string;
    proofGoogleBtn: string;
    proofGoogleDone: string;
    proofEmailLabel: string;
    proofEmailPlaceholder: string;
    proofNameLabel: string;
    proofNamePlaceholder: string;
    proofUpiLabel: string;
    proofUpiPlaceholder: string;
    proofBankLabel: string;
    proofBankPlaceholder: string;
    proofLast4Label: string;
    proofLast4Placeholder: string;
    proofVerifyBtn: string;
    proofBackToPinBtn: string;
    resetStepTag: string;
    resetTitle: string;
    resetSubtitle: string;
    resetNewPinLabel: string;
    resetConfirmPinLabel: string;
    resetSaveBtn: string;
    sec5Title: string;
    declarationText: string;
    saveBtn: string;
    savingBtn: string;
    removeBtn: string;
    removingBtn: string;
    backBtn: string;
    verifyingStep: string;
    successStep: string;
    removedToast: string;
    trustTitle: string;
    cashfreeBadge: string;
    firebaseBadge: string;
    privacyBadge: string;
    termsHeader: string;
    termsTitle: string;
    term1: string;
    term2: string;
    term3: string;
    term4: string;
  }
> = {
  en: {
    toggleLabel: 'हिंदी',
    formTag: 'FORM BB-UPI-KYC · COMPLIANCE 2026',
    title: 'UPI & Banking Settlement Mandate',
    subtitle:
      'Official banking compliance declaration for real-time Cashfree gateway verification and secure community payouts.',
    statusActive: 'MANDATE VERIFIED',
    statusInactive: 'PENDING MANDATE',
    vaultNoticeTitle: 'Confidential Vault Isolation',
    vaultNoticeBody:
      'Stored under strict owner-only Firebase security rules. Members only see your verified badge—never raw VPA, IFSC, or account digits.',
    gatewayNoticeTitle: 'Real-Time Cashfree & NPCI Check',
    gatewayNoticeBody:
      'Verified against Indian bank short codes, NPCI PSP registers, and Cashfree Payouts API before activating transfers.',
    loading: 'Retrieving secured banking mandate dossier…',
    sec1Title: '01. Account Holder Identity',
    sec1Desc: 'Exact legal name as recorded on the issuing bank passbook or statement.',
    holderLabel: 'Account Holder Legal Full Name *',
    holderPlaceholder: 'e.g. Rajesh Kumar Sharma',
    holderHint: 'Must match official bank records.',
    sec2Title: '02. Virtual Payment Address (VPA) & Issuing Bank',
    sec2Desc: 'Provide your active UPI handle and issuing Indian bank (supports short codes like SBI, HDFC, JK).',
    upiLabel: 'UPI VPA (Virtual Payment Address) *',
    upiPlaceholder: 'e.g. yourname@oksbi, mobile@ybl, name@okhdfcbank',
    upiHint: 'Active NPCI UPI VPA handle required for instant settlement.',
    bankLabel: 'Issuing Indian Bank Name *',
    bankPlaceholder: 'e.g. SBI, HDFC Bank, JK Bank, ICICI, PNB',
    bankHint: 'Official bank emblem & IFSC prefix auto-detect on entry.',
    ifscLabel: 'Branch IFSC Code (Optional)',
    ifscPlaceholder: 'e.g. SBIN0001234',
    last4Label: 'Account Last 4 Digits (Optional)',
    last4Placeholder: 'e.g. 4821',
    sec3Title: '03. Preferred UPI PSP Interface',
    sec3Desc: 'Select the primary UPI application linked with this VPA.',
    appLabel: 'Select Primary UPI PSP App *',
    otherAppLabel: 'Other UPI App Name *',
    otherAppPlaceholder: 'Type app name: Slice, Jupiter, FamPay, Groww, MobiKwik…',
    otherAppHint: 'Live PSP logo appears inside the box as you type.',
    pinSectionTitle: '04. 4-Digit Payment Security PIN Lock',
    pinSectionDescCreate:
      'Set a 4-digit security PIN to lock your saved payment details against unauthorized access.',
    pinSectionDescActive:
      'Your saved payment method is protected by a hashed 4-digit security PIN.',
    pinCreateLabel: 'Set 4-Digit Security PIN *',
    pinConfirmLabel: 'Confirm 4-Digit Security PIN *',
    pinQuickSaveBtn: 'Lock Vault with 4-Digit PIN',
    pinQuickSavingBtn: 'Saving Security PIN…',
    pinChangeBtn: 'Change 4-Digit PIN',
    pinCancelChangeBtn: 'Cancel PIN Change',
    pinActiveBadge: 'PIN LOCK ACTIVE',
    pinGateTitle: 'Payment Vault PIN Required',
    pinGateSubtitle:
      'Enter your 4-digit payment security PIN to view or modify your saved UPI and banking mandate.',
    pinGateInputLabel: 'Enter 4-Digit PIN',
    pinUnlockBtn: 'Unlock Payment Vault',
    pinVerifyingBtn: 'Verifying PIN…',
    pinWrongAttempt: 'Incorrect PIN',
    pinGapResetNotice:
      'Continuous attempt window expired (gap exceeded 20 seconds). Continuous streak reset to 0.',
    pinStreakReadyNotice:
      '7 continuous incorrect attempts completed. Ownership verification is now available below.',
    forgotPinBtn: 'Forgot PIN?',
    proofStepTag: 'STEP 1 OF 2 · REAL-TIME ACCOUNT OWNERSHIP PROOF',
    proofTitle: 'Verify Account & Vault Ownership',
    proofSubtitle:
      'To protect against unauthorized PIN resets, complete live Google re-authentication and confirm your registered account and saved banking details.',
    proofGoogleBtn: 'Verify Live Google Account',
    proofGoogleDone: 'Live Google Account Re-Authenticated',
    proofEmailLabel: 'Registered Google Email Address *',
    proofEmailPlaceholder: 'Enter your Google account email',
    proofNameLabel: 'Account Display Name *',
    proofNamePlaceholder: 'Enter your BeepBoop profile name',
    proofUpiLabel: 'Previously Saved UPI ID *',
    proofUpiPlaceholder: 'Enter exact saved UPI ID (e.g. name@oksbi)',
    proofBankLabel: 'Previously Saved Issuing Bank *',
    proofBankPlaceholder: 'e.g. State Bank of India or SBI',
    proofLast4Label: 'Saved Account Last 4 Digits *',
    proofLast4Placeholder: '4 digits',
    proofVerifyBtn: 'Verify Ownership Proof & Continue',
    proofBackToPinBtn: 'Back to PIN Entry',
    resetStepTag: 'STEP 2 OF 2 · OWNERSHIP VERIFIED',
    resetTitle: 'Create New 4-Digit Payment PIN',
    resetSubtitle:
      'Ownership verified. Set a fresh 4-digit PIN to secure and unlock your payment setup.',
    resetNewPinLabel: 'New 4-Digit PIN *',
    resetConfirmPinLabel: 'Confirm New 4-Digit PIN *',
    resetSaveBtn: 'Save New PIN & Unlock',
    sec5Title: '05. Mandate Declaration & Authorization',
    declarationText:
      'I confirm that the UPI ID, issuing bank, and account holder details entered above belong to me and authorize BeepBoop & Cashfree gateway verification for real-time settlements.',
    saveBtn: 'Verify & File Banking Mandate',
    savingBtn: 'Verifying VPA & Filing Mandate…',
    removeBtn: 'Revoke Saved Mandate',
    removingBtn: 'Revoking…',
    backBtn: 'Back',
    verifyingStep: 'Validating KYC dossier & real-time UPI VPA…',
    successStep: 'Mandate Verified & Filed in Private Vault!',
    removedToast: 'Your saved banking mandate has been revoked and deleted.',
    trustTitle: 'Bank-Grade Security Architecture',
    cashfreeBadge: 'Cashfree Gateway Verification',
    firebaseBadge: 'Firebase Owner Isolation',
    privacyBadge: 'Zero Data Exposure',
    termsHeader: 'Mandate Terms, Conditions & Settlement Rules',
    termsTitle: 'Important Compliance & Settlement Guidelines',
    term1: 'Accuracy of Details: You certify that the legal name, UPI VPA, issuing bank, and IFSC details provided are accurate and belong to you.',
    term2: 'Real-Time Gateway Verification: Clicking Verify & File triggers an automated check against Cashfree and NPCI directories.',
    term3: 'Mandate Storage: Verified records are stored securely in your private vault to enable instant community peer transfers.',
    term4: 'Revocation Rights: You retain the right to modify or revoke your saved mandate dossier at any time.',
  },
  hi: {
    toggleLabel: 'English',
    formTag: 'प्रपत्र BB-UPI-KYC · अनुपालन 2026',
    title: 'UPI और बैंक सेटलमेंट मैंडेट (KYC)',
    subtitle:
      'रियल-टाइम Cashfree गेटवे सत्यापन और सुरक्षित कम्युनिटी पेमेंट्स के लिए आधिकारिक बैंकिंग अनुपालन घोषणा।',
    statusActive: 'मैंडेट सत्यापित',
    statusInactive: 'लंबित मैंडेट',
    vaultNoticeTitle: 'पूर्णतः निजी व सुरक्षित वॉल्ट',
    vaultNoticeBody:
      'आपकी UPI ID और बैंक विवरण केवल आपके निजी Firebase वॉल्ट में सुरक्षित रहते हैं। अन्य मेंबर्स को केवल आपका सत्यापित स्टेटस दिखता है।',
    gatewayNoticeTitle: 'रियल-टाइम Cashfree व NPCI जांच',
    gatewayNoticeBody:
      'बैंक शॉर्ट कोड (SBI, HDFC, JK), NPCI हैंडल और Cashfree Payouts API द्वारा रियल-टाइम सत्यापन।',
    loading: 'आपका सुरक्षित बैंकिंग विवरण लोड हो रहा है…',
    sec1Title: '01. खाताधारक की पहचान',
    sec1Desc: 'बैंक पासबुक के अनुसार खाताधारक का पूरा और सही कानूनी नाम दर्ज करें।',
    holderLabel: 'खाताधारक का पूरा कानूनी नाम *',
    holderPlaceholder: 'जैसे: Rajesh Kumar Sharma',
    holderHint: 'बैंक रिकॉर्ड के अनुसार सही नाम लिखें।',
    sec2Title: '02. UPI VPA और जारीकर्ता बैंक विवरण',
    sec2Desc: 'अपनी सक्रिय UPI ID और भारतीय बैंक का नाम (जैसे SBI, HDFC, JK) लिखें।',
    upiLabel: 'UPI ID (वर्चुअल पेमेंट एड्रेस) *',
    upiPlaceholder: 'जैसे: yourname@oksbi, mobile@ybl, name@okicici',
    upiHint: 'रियल-टाइम पेमेंट के लिए वैध भारतीय UPI हैंडल ज़रूरी है।',
    bankLabel: 'बैंक का नाम (SBI, HDFC, JK शॉर्ट कोड सहित) *',
    bankPlaceholder: 'जैसे: SBI, HDFC Bank, JK Bank, ICICI, PNB',
    bankHint: 'बैंक का नाम लिखते ही आधिकारिक लोगो और IFSC कोड अपने आप पहचाने जाएँगे।',
    ifscLabel: 'ब्रांच IFSC कोड (वैकल्पिक)',
    ifscPlaceholder: 'जैसे: SBIN0001234',
    last4Label: 'खाते के अंतिम 4 अंक (वैकल्पिक)',
    last4Placeholder: 'जैसे: 4821',
    sec3Title: '03. पसंदीदा UPI ऐप (PSP)',
    sec3Desc: 'इस UPI ID से जुड़ा मुख्य UPI ऐप चुनें।',
    appLabel: 'प्राथमिक UPI ऐप चुनें *',
    otherAppLabel: 'अन्य UPI ऐप का नाम लिखें *',
    otherAppPlaceholder: 'टाइप करें: Slice, Jupiter, FamPay, Groww, MobiKwik…',
    otherAppHint: 'टाइप करते ही ऐप का आइकन बॉक्स के अंदर बाईं ओर दिख जाएगा।',
    pinSectionTitle: '04. 4-अंकीय पेमेंट सुरक्षा PIN लॉक',
    pinSectionDescCreate:
      'अपने सेव किए गए पेमेंट विवरण को अनधिकृत एक्सेस से बचाने के लिए 4-अंकीय सुरक्षा PIN सेट करें।',
    pinSectionDescActive:
      'आपका पेमेंट पेज एन्क्रिप्टेड 4-अंकीय सुरक्षा PIN से सुरक्षित है।',
    pinCreateLabel: 'नया 4-अंकीय सुरक्षा PIN सेट करें *',
    pinConfirmLabel: '4-अंकीय PIN की पुष्टि करें *',
    pinQuickSaveBtn: '4-अंकीय PIN से वॉल्ट लॉक करें',
    pinQuickSavingBtn: 'सुरक्षा PIN सेव हो रहा है…',
    pinChangeBtn: '4-अंकीय PIN बदलें',
    pinCancelChangeBtn: 'PIN बदलना रद्द करें',
    pinActiveBadge: 'PIN लॉक सक्रिय',
    pinGateTitle: 'पेमेंट वॉल्ट खोलने के लिए 4-अंकीय PIN दर्ज करें',
    pinGateSubtitle:
      'अपनी सेव की गई UPI और बैंक जानकारी देखने या बदलने के लिए 4-अंकीय सुरक्षा PIN डालें।',
    pinGateInputLabel: '4-अंकीय PIN डालें',
    pinUnlockBtn: 'पेमेंट वॉल्ट खोलें',
    pinVerifyingBtn: 'PIN जांचा जा रहा है…',
    pinWrongAttempt: 'गलत PIN',
    pinGapResetNotice:
      'लगातार प्रयास का समय समाप्त हो गया (20 सेकंड से अधिक अंतर)। लगातार गिनती 0 पर रीसेट हुई।',
    pinStreakReadyNotice:
      'लगातार 7 गलत प्रयास पूरे हुए। अब नीचे Forgot PIN विकल्प उपलब्ध है।',
    forgotPinBtn: 'Forgot PIN?',
    proofStepTag: 'चरण 1 / 2 · रियल-टाइम खाता स्वामित्व प्रमाण',
    proofTitle: 'अकाउंट और वॉल्ट स्वामित्व सत्यापित करें',
    proofSubtitle:
      'नया PIN बनाने से पहले रियल-टाइम Google री-सत्यापन और अपने अकाउंट व सेव बैंक विवरण का प्रमाण दें।',
    proofGoogleBtn: 'लाइव Google अकाउंट सत्यापित करें',
    proofGoogleDone: 'लाइव Google अकाउंट सत्यापित हो गया',
    proofEmailLabel: 'पंजीकृत Google ईमेल पता *',
    proofEmailPlaceholder: 'अपना Google ईमेल दर्ज करें',
    proofNameLabel: 'अकाउंट डिस्प्ले नाम *',
    proofNamePlaceholder: 'अपना BeepBoop प्रोफ़ाइल नाम दर्ज करें',
    proofUpiLabel: 'पहले से सेव UPI ID *',
    proofUpiPlaceholder: 'अपनी सेव की गई UPI ID लिखें',
    proofBankLabel: 'पहले से सेव बैंक का नाम *',
    proofBankPlaceholder: 'जैसे: State Bank of India या SBI',
    proofLast4Label: 'सेव खाते के अंतिम 4 अंक *',
    proofLast4Placeholder: '4 अंक',
    proofVerifyBtn: 'स्वामित्व प्रमाण सत्यापित करें',
    proofBackToPinBtn: 'PIN स्क्रीन पर वापस जाएँ',
    resetStepTag: 'चरण 2 / 2 · स्वामित्व सत्यापित',
    resetTitle: 'नया 4-अंकीय पेमेंट PIN बनाएँ',
    resetSubtitle:
      'स्वामित्व प्रमाणित हो गया। अब नया 4-अंकीय सुरक्षा PIN सेट करके वॉल्ट अनलॉक करें।',
    resetNewPinLabel: 'नया 4-अंकीय PIN *',
    resetConfirmPinLabel: 'नए 4-अंकीय PIN की पुष्टि करें *',
    resetSaveBtn: 'नया PIN सेव करें व अनलॉक करें',
    sec5Title: '05. घोषणा व सत्यापन अनुमति',
    declarationText:
      'मैं पुष्टि करता/करती हूँ कि ऊपर दर्ज UPI ID, बैंक और खाताधारक विवरण मेरे अपने हैं और रियल-टाइम पेमेंट गेटवे सत्यापन के लिए वैध हैं।',
    saveBtn: 'KYC सत्यापित करें व सेव करें',
    savingBtn: 'सत्यापन और सेव हो रहा है…',
    removeBtn: 'सेव विवरण हटाएँ',
    removingBtn: 'हटाया जा रहा है…',
    backBtn: 'वापस जाएँ',
    verifyingStep: 'KYC फॉर्म व UPI VPA रियल-टाइम सत्यापित हो रहा है…',
    successStep: 'मैंडेट सत्यापित! निजी वॉल्ट में सुरक्षित सेव हो गया!',
    removedToast: 'आपका सेव किया गया बैंकिंग मैंडेट हटा दिया गया है।',
    trustTitle: 'बैंक-ग्रेड सुरक्षा वास्तुकला',
    cashfreeBadge: 'Cashfree गेटवे सत्यापन',
    firebaseBadge: 'Firebase ओनर आइसोलेशन',
    privacyBadge: 'शून्य डेटा जोखिम',
    termsHeader: 'मैंडेट नियम, शर्तें और सेटलमेंट नियम',
    termsTitle: 'महत्वपूर्ण अनुपालन और सेटलमेंट दिशानिर्देश',
    term1: 'विवरण की शुद्धता: आप प्रमाणित करते हैं कि प्रदान किए गए कानूनी नाम, UPI ID, बैंक और IFSC विवरण सही हैं।',
    term2: 'रियल-टाइम गेटवे सत्यापन: वेरीफाई एंड फाइल बटन दबाने पर Cashfree और NPCI रजिस्टरों से स्वचालित जांच होती है।',
    term3: 'मैंडेट संग्रहण: सत्यापित विवरण आपके निजी वॉल्ट में सुरक्षित रहते हैं ताकि तुरंत लेन-देन हो सके।',
    term4: 'संशोधन अधिकार: आप कभी भी अपने सेव किए गए मैंडेट को अपडेट या रद्द कर सकते हैं।',
  },
};

export const PaymentSetupPage: React.FC<PaymentSetupPageProps> = ({
  member,
  onPaymentConfiguredChange,
  onNavigateToPayment,
  onBack,
}) => {
  const [lang, setLang] = useState<Lang>('en');
  const t = COPY[lang];

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [hasSavedRecord, setHasSavedRecord] = useState(Boolean(member.paymentConfigured));
  const [termsExpanded, setTermsExpanded] = useState(false);

  // PIN Security Gate & Vault Lock State
  const lockedProfileRef = useRef<MemberPaymentProfile | null>(null);
  const [storedPinHash, setStoredPinHash] = useState('');
  const [isPinUnlocked, setIsPinUnlocked] = useState(false);
  const [unlockPinDigits, setUnlockPinDigits] = useState<string[]>(['', '', '', '']);
  const [showUnlockPin, setShowUnlockPin] = useState(false);
  const [unlockChecking, setUnlockChecking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const [wrongStreak, setWrongStreak] = useState(0);
  const lastWrongAtRef = useRef<number | null>(null);

  // Forgot PIN -> Ownership Proof -> Reset PIN Flow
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

  // In-form PIN creation / change controls
  const [newPinDigits, setNewPinDigits] = useState<string[]>(['', '', '', '']);
  const [confirmPinDigits, setConfirmPinDigits] = useState<string[]>(['', '', '', '']);
  const [showFormPin, setShowFormPin] = useState(false);
  const [changePinExpanded, setChangePinExpanded] = useState(false);
  const [quickPinSaving, setQuickPinSaving] = useState(false);

  const [accountHolderName, setAccountHolderName] = useState(member.fullName || '');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankFocused, setBankFocused] = useState(false);
  const [preferredApp, setPreferredApp] = useState<PaymentAppPreference>('any');
  const [otherUpiApp, setOtherUpiApp] = useState('');
  const [otherUpiFocused, setOtherUpiFocused] = useState(false);
  const [accountLast4, setAccountLast4] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [declarationAccepted, setDeclarationAccepted] = useState(Boolean(member.paymentConfigured));

  const [, setGatewayStatus] = useState<{
    pgConfigured: boolean;
    payoutsConfigured: boolean;
    mode: 'sandbox' | 'production';
  } | null>(null);

  const [serverFieldRejects, setServerFieldRejects] = useState<{
    holder?: boolean;
    upi?: boolean;
    bank?: boolean;
    ifsc?: boolean;
    last4?: boolean;
    otherApp?: boolean;
  }>({});

  const [overlay, setOverlay] = useState<SaveOverlayPhase>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const percentTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const applyProfileToForm = (existing: MemberPaymentProfile) => {
    setAccountHolderName(existing.accountHolderName || member.fullName || '');
    setUpiId(existing.upiId || '');
    setBankName(existing.bankName || '');
    setPreferredApp(existing.preferredApp || 'any');
    setOtherUpiApp(existing.otherUpiApp || '');
    setAccountLast4(existing.accountLast4 || '');
    setIfscCode(existing.ifscCode || '');
    setDeclarationAccepted(true);
  };

  useEffect(() => {
    return () => {
      if (percentTimerRef.current !== null) window.clearInterval(percentTimerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  // Expire continuous PIN streak if user leaves a gap > 20s before reaching 7 consecutive attempts
  useEffect(() => {
    if (isPinUnlocked || forgotStage !== 'none') return;
    if (wrongStreak <= 0 || wrongStreak >= REQUIRED_WRONG_STREAK) return;

    const timer = window.setInterval(() => {
      const last = lastWrongAtRef.current;
      if (last !== null && Date.now() - last > MAX_CONSECUTIVE_GAP_MS) {
        lastWrongAtRef.current = null;
        setWrongStreak(0);
        setUnlockError(null);
        setUnlockNotice(t.pinGapResetNotice);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [wrongStreak, isPinUnlocked, forgotStage, t.pinGapResetNotice]);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const res = await fetch('/api/payments/cashfree/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          pgConfigured?: boolean;
          payoutsConfigured?: boolean;
          mode?: 'sandbox' | 'production';
        };
        if (active) {
          setGatewayStatus({
            pgConfigured: Boolean(data.pgConfigured),
            payoutsConfigured: Boolean(data.payoutsConfigured),
            mode: data.mode === 'production' ? 'production' : 'sandbox',
          });
        }
      } catch {
        // Optional readiness banner
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchOwnPaymentMethod(member.id)
      .then((existing: MemberPaymentProfile | null) => {
        if (!active) return;
        if (existing) {
          setHasSavedRecord(true);
          const hasValidPinHash =
            typeof existing.pinHash === 'string' && /^[a-f0-9]{64}$/.test(existing.pinHash);
          if (hasValidPinHash) {
            // Keep sensitive banking fields locked in memory until PIN is verified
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
          setHasSavedRecord(false);
          setStoredPinHash('');
          setIsPinUnlocked(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load payment setup.');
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

  const holderCheck = useMemo(
    () => validateHolderNameLocal(accountHolderName),
    [accountHolderName]
  );
  const upiCheck = useMemo(() => validateUpiIdLocal(upiId), [upiId]);
  const bankCheck = useMemo(
    () => validateBankNameLocal(bankName, ifscCode),
    [bankName, ifscCode]
  );
  const resolvedBank = bankCheck.resolvedBank;
  const bankSuggestions = useMemo(() => getBankSuggestions(bankName, 6), [bankName]);
  const matchedOtherUpi = useMemo(() => resolveOtherUpiApp(otherUpiApp), [otherUpiApp]);
  const otherUpiSuggestions = useMemo(
    () => getOtherUpiSuggestions(otherUpiApp, 7),
    [otherUpiApp]
  );

  const holderState: 'idle' | 'valid' | 'invalid' = !accountHolderName.trim()
    ? 'idle'
    : serverFieldRejects.holder || !holderCheck.valid
      ? 'invalid'
      : 'valid';

  const upiState: 'idle' | 'valid' | 'invalid' = !upiId.trim()
    ? 'idle'
    : serverFieldRejects.upi || !upiCheck.valid
      ? 'invalid'
      : 'valid';

  const bankState: 'idle' | 'valid' | 'invalid' = !bankName.trim()
    ? 'idle'
    : serverFieldRejects.bank || !bankCheck.valid
      ? 'invalid'
      : 'valid';

  const last4State: 'idle' | 'valid' | 'invalid' = !accountLast4.trim()
    ? 'idle'
    : serverFieldRejects.last4 || !/^[0-9]{4}$/.test(accountLast4.trim())
      ? 'invalid'
      : 'valid';

  const ifscFormatOk =
    !ifscCode.trim() ||
    (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim().toUpperCase()) &&
      (!resolvedBank?.ifscPrefix ||
        ifscCode.trim().toUpperCase().startsWith(resolvedBank.ifscPrefix)));

  const ifscState: 'idle' | 'valid' | 'invalid' = !ifscCode.trim()
    ? 'idle'
    : serverFieldRejects.ifsc || !ifscFormatOk
      ? 'invalid'
      : 'valid';

  const otherAppValid =
    preferredApp !== 'other' ||
    (otherUpiApp.trim().length >= 2 && /[A-Za-z]{2,}/.test(otherUpiApp));

  const otherAppState: 'idle' | 'valid' | 'invalid' =
    preferredApp !== 'other' || !otherUpiApp.trim()
      ? 'idle'
      : serverFieldRejects.otherApp || !otherAppValid
        ? 'invalid'
        : 'valid';

  const handleSelectBankSuggestion = (canonicalName: string) => {
    setBankName(canonicalName);
    setBankFocused(false);
    setServerFieldRejects((prev) => ({ ...prev, bank: false }));
  };

  const handleSelectOtherUpiSuggestion = (appName: string) => {
    setOtherUpiApp(appName);
    setOtherUpiFocused(false);
    setServerFieldRejects((prev) => ({ ...prev, otherApp: false }));
  };

  // Unlock Vault with 4-digit PIN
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
        if (lockedProfileRef.current) {
          applyProfileToForm(lockedProfileRef.current);
          lockedProfileRef.current = null;
        }
        lastWrongAtRef.current = null;
        setWrongStreak(0);
        setUnlockPinDigits(['', '', '', '']);
        setIsPinUnlocked(true);
        return;
      }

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
        setUnlockError(t.pinStreakReadyNotice);
      } else if (!withinContinuousWindow && wrongStreak > 0) {
        setUnlockError(
          `${t.pinWrongAttempt}. Previous gap exceeded 20s so continuous streak restarted (${nextStreak}/${REQUIRED_WRONG_STREAK}).`
        );
      } else {
        setUnlockError(
          `${t.pinWrongAttempt} (${nextStreak}/${REQUIRED_WRONG_STREAK} continuous attempts without delay).`
        );
      }
    } catch (err) {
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
        setProofError('Signed-in Google account does not match this BeepBoop profile.');
        return;
      }
      setGoogleReauthed(true);
      setGoogleReauthedEmail(String(cred.user.email || '').trim());
    } catch (err) {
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
        setProofError('Ownership proof failed: registered Google email does not match.');
        return;
      }

      const targetName = normalizeTextCompare(member.fullName || '');
      const enteredName = normalizeTextCompare(proofName);
      if (!enteredName || enteredName !== targetName) {
        setProofError('Ownership proof failed: account display name does not match.');
        return;
      }

      const targetUpi = normalizeTextCompare(locked.upiId || '');
      const enteredUpi = normalizeTextCompare(proofUpi);
      if (!targetUpi || enteredUpi !== targetUpi) {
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
        setProofError('Ownership proof failed: saved bank name does not match private vault records.');
        return;
      }

      if (locked.accountLast4 && locked.accountLast4.trim().length === 4) {
        if (proofLast4.trim() !== locked.accountLast4.trim()) {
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
      setResetError('New PIN must be exactly 4 numeric digits.');
      return;
    }
    if (newPin !== confirmPin) {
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
      setNotice('Ownership verified and your new 4-digit payment PIN is now active.');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to update payment PIN.');
    } finally {
      setResetSaving(false);
    }
  };

  const handleQuickSavePin = async () => {
    if (quickPinSaving || saving || removing || !hasSavedRecord) return;
    setError(null);
    setNotice(null);

    const pin = newPinDigits.join('').trim();
    const confirmPin = confirmPinDigits.join('').trim();
    if (!/^[0-9]{4}$/.test(pin)) {
      setError('Please enter a 4-digit numeric security PIN.');
      return;
    }
    if (pin !== confirmPin) {
      setError('Security PIN and Confirm PIN must match.');
      return;
    }

    setQuickPinSaving(true);
    try {
      const nextHash = await updateOwnPaymentPin({ uid: member.id, newPin: pin });
      setStoredPinHash(nextHash);
      setNewPinDigits(['', '', '', '']);
      setConfirmPinDigits(['', '', '', '']);
      setChangePinExpanded(false);
      setNotice('4-digit payment security PIN saved and active on your banking vault.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save 4-digit payment PIN.');
    } finally {
      setQuickPinSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || removing || overlay) return;
    if (!declarationAccepted) {
      setError('Please check the mandate declaration box before submitting KYC verification.');
      return;
    }

    const pinRequired = !storedPinHash;
    const enteredPin = newPinDigits.join('').trim();
    const enteredConfirmPin = confirmPinDigits.join('').trim();
    const wantsPinUpdate = pinRequired || (changePinExpanded && (enteredPin.length > 0 || enteredConfirmPin.length > 0));

    if (wantsPinUpdate) {
      if (!/^[0-9]{4}$/.test(enteredPin)) {
        setError('Please set a valid 4-digit numeric Payment Security PIN before saving.');
        return;
      }
      if (enteredPin !== enteredConfirmPin) {
        setError('Both 4-digit Payment Security PIN entries must match.');
        return;
      }
    }

    unlockCueAudio();

    setError(null);
    setNotice(null);
    setServerFieldRejects({});

    const initialThemeColor = resolvedBank?.themeColor || '#1E64D8';
    const initialBankLabel = resolvedBank?.shortLabel || bankName.trim() || 'BANK';

    setSaving(true);
    setOverlay({
      stage: 'verifying',
      percent: 1,
      themeColor: initialThemeColor,
      bankLabel: initialBankLabel,
      statusText: t.verifyingStep,
    });

    if (percentTimerRef.current !== null) window.clearInterval(percentTimerRef.current);
    let currentPct = 1;
    percentTimerRef.current = window.setInterval(() => {
      currentPct = Math.min(93, currentPct + (currentPct < 45 ? 4 : currentPct < 75 ? 2 : 1));
      setOverlay((prev) =>
        prev && prev.stage === 'verifying' ? { ...prev, percent: currentPct } : prev
      );
    }, 55);

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Please sign in again to verify and save your payment method.');
      }
      const idToken = await currentUser.getIdToken();

      const verifyRes = await fetch('/api/verify-payment-method', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          accountHolderName,
          upiId,
          bankName,
          accountLast4,
          ifscCode,
          preferredApp,
          otherUpiApp,
        }),
      });

      const verifyData = (await verifyRes.json().catch(() => ({}))) as {
        valid?: boolean;
        holderValid?: boolean;
        upiValid?: boolean;
        bankValid?: boolean;
        last4Valid?: boolean;
        ifscValid?: boolean;
        otherAppValid?: boolean;
        resolvedBankName?: string;
        themeColor?: string;
        reason?: string;
        cashfreeVpaVerified?: boolean;
        nameAtBank?: string;
      };

      if (!verifyRes.ok || !verifyData.valid) {
        setServerFieldRejects({
          holder: verifyData.holderValid === false,
          upi: verifyData.upiValid === false,
          bank: verifyData.bankValid === false,
          last4: verifyData.last4Valid === false,
          ifsc: verifyData.ifscValid === false,
          otherApp: verifyData.otherAppValid === false,
        });
        throw new Error(
          verifyData.reason ||
            'KYC Verification Failed. Please review the highlighted fields and enter valid details.'
        );
      }

      const finalBankName =
        verifyData.resolvedBankName && verifyData.resolvedBankName.trim().length >= 2
          ? verifyData.resolvedBankName.trim()
          : resolvedBank?.canonicalName || bankName.trim();

      if (finalBankName !== bankName) {
        setBankName(finalBankName);
      }

      const pinHashToSave = wantsPinUpdate
        ? await computePaymentPinHash(member.id, enteredPin)
        : undefined;

      const saved = await saveOwnPaymentMethod({
        uid: member.id,
        accountHolderName,
        upiId,
        bankName: finalBankName,
        accountLast4,
        ifscCode,
        preferredApp,
        otherUpiApp,
        ...(pinHashToSave ? { pinHash: pinHashToSave } : {}),
      });

      if (pinHashToSave) {
        setStoredPinHash(pinHashToSave);
        setNewPinDigits(['', '', '', '']);
        setConfirmPinDigits(['', '', '', '']);
        setChangePinExpanded(false);
      }

      if (percentTimerRef.current !== null) {
        window.clearInterval(percentTimerRef.current);
        percentTimerRef.current = null;
      }

      for (let p = Math.max(currentPct + 2, 95); p <= 100; p += 2) {
        await new Promise((r) => setTimeout(r, 25));
        setOverlay((prev) =>
          prev
            ? {
                ...prev,
                percent: Math.min(100, p),
                themeColor: verifyData.themeColor || prev.themeColor,
              }
            : prev
        );
      }

      setHasSavedRecord(true);
      onPaymentConfiguredChange(true, saved.paymentIntegrityHash);

      setOverlay({
        stage: 'success',
        percent: 100,
        themeColor: '#10B981',
        bankLabel: resolvedBank?.shortLabel || finalBankName,
        statusText: verifyData.nameAtBank
          ? `${t.successStep} (${verifyData.nameAtBank})`
          : t.successStep,
      });
      playPaymentSavedSuccessSound();

      finishTimerRef.current = window.setTimeout(() => {
        setOverlay(null);
        setSaving(false);
        if (onNavigateToPayment) {
          onNavigateToPayment();
        } else {
          onBack();
        }
      }, 3000);
    } catch (err) {
      if (percentTimerRef.current !== null) {
        window.clearInterval(percentTimerRef.current);
        percentTimerRef.current = null;
      }
      setOverlay(null);
      setSaving(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify and file payment mandate.'
      );
    }
  };

  const handleRemove = async () => {
    if (saving || removing || !hasSavedRecord || overlay) return;
    setError(null);
    setNotice(null);
    setRemoving(true);
    try {
      await clearOwnPaymentMethod(member.id);
      lockedProfileRef.current = null;
      setStoredPinHash('');
      setIsPinUnlocked(true);
      setWrongStreak(0);
      lastWrongAtRef.current = null;
      setForgotStage('none');
      setNewPinDigits(['', '', '', '']);
      setConfirmPinDigits(['', '', '', '']);
      setChangePinExpanded(false);
      setUpiId('');
      setBankName('');
      setAccountLast4('');
      setIfscCode('');
      setPreferredApp('any');
      setOtherUpiApp('');
      setDeclarationAccepted(false);
      setHasSavedRecord(false);
      setServerFieldRejects({});
      onPaymentConfiguredChange(false, '');
      setNotice(t.removedToast);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke payment mandate.');
    } finally {
      setRemoving(false);
    }
  };

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = overlay
    ? ringCircumference * (1 - Math.min(100, Math.max(0, overlay.percent)) / 100)
    : ringCircumference;

  const pinLocked = !loading && Boolean(storedPinHash) && !isPinUnlocked;
  const requiresLast4Proof = Boolean(
    lockedProfileRef.current?.accountLast4 &&
      lockedProfileRef.current.accountLast4.trim().length === 4
  );

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#0C0816] dark:bg-[#0A0612] overflow-y-auto px-4 py-6 sm:p-8">
      <div className="max-w-4xl mx-auto w-full space-y-6">
        {/* Top Navigation & Language Strip */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-purple-500/30 bg-[#1E1338] text-xs font-bold text-purple-100 hover:bg-purple-500/20 transition-colors cursor-pointer shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-purple-300" />
            <span>{t.backBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            aria-label="Toggle language between English and Hindi"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-purple-500/30 bg-[#1E1338] text-purple-100 hover:bg-purple-600 hover:text-white transition-colors cursor-pointer shadow-sm"
          >
            <Languages className="w-3.5 h-3.5 text-purple-300" />
            <span>{t.toggleLabel}</span>
          </button>
        </div>

        {/* High-End Fintech Header Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/35 bg-gradient-to-br from-[#1E123D] via-[#160B2D] to-[#100720] p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tracking-[0.16em] uppercase text-purple-300">
                <Landmark className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{t.formTag}</span>
                <span className="text-purple-500">·</span>
                <span className="text-purple-200 font-bold">REF #{member.id.slice(0, 10).toUpperCase()}</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white">
                {t.title}
              </h1>
              <p className="text-xs sm:text-sm text-purple-200/85 leading-relaxed max-w-2xl">
                {t.subtitle}
              </p>
            </div>

            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-xs font-bold tracking-wider uppercase shrink-0 shadow-sm ${
                hasSavedRecord
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-500/20 text-amber-200'
              }`}
            >
              {hasSavedRecord ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <FileCheck2 className="w-4 h-4 text-amber-400" />
              )}
              <span>{hasSavedRecord ? t.statusActive : t.statusInactive}</span>
            </div>
          </div>

          {/* Trust & Compliance Proof Cards */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl border border-purple-500/25 bg-purple-950/40 backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{t.cashfreeBadge}</span>
              </div>
              <p className="text-[11px] text-purple-200/75 leading-relaxed">
                {t.gatewayNoticeBody}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-purple-500/25 bg-purple-950/40 backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Lock className="w-4 h-4 text-purple-300 shrink-0" />
                <span>{t.firebaseBadge}</span>
              </div>
              <p className="text-[11px] text-purple-200/75 leading-relaxed">
                {t.vaultNoticeBody}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-purple-500/25 bg-purple-950/40 backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{t.privacyBadge}</span>
              </div>
              <p className="text-[11px] text-purple-200/75 leading-relaxed">
                Raw account digits and VPAs remain completely concealed behind your 4-digit security PIN.
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 bg-[#160B2D] rounded-3xl border border-purple-500/30">
            <Loader2 className="w-7 h-7 animate-spin text-purple-400" />
            <p className="text-xs font-mono text-purple-200">
              {t.loading}
            </p>
          </div>
        ) : pinLocked ? (
          /* LOCKED SECURITY GATE + 7-ATTEMPT FORGOT PIN OWNERSHIP PROOF FLOW */
          <div className="bg-[#160B2D] border border-purple-500/35 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            {forgotStage === 'none' && (
              <div className="max-w-md mx-auto space-y-6 py-2">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-400/35 text-purple-200 flex items-center justify-center shrink-0">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-black text-white tracking-tight">
                      {t.pinGateTitle}
                    </h2>
                    <p className="text-xs text-purple-200/80 leading-relaxed">
                      {t.pinGateSubtitle}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void verifyEnteredUnlockPin();
                  }}
                  className="space-y-5"
                >
                  <PinOtpInput
                    idPrefix="unlock-pin"
                    label={t.pinGateInputLabel}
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
                    <div className="px-4 py-3 rounded-2xl border border-red-500/45 bg-red-500/15 text-xs font-semibold text-red-200 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{unlockError}</span>
                    </div>
                  )}

                  {unlockNotice && (
                    <div className="px-4 py-3 rounded-2xl border border-amber-500/40 bg-amber-500/15 text-xs font-medium text-amber-200 flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{unlockNotice}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={unlockChecking || unlockPinDigits.join('').length < 4}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-45 transition-all cursor-pointer shadow-lg"
                  >
                    {unlockChecking ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.pinVerifyingBtn}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>{t.pinUnlockBtn}</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Forgot PIN button ONLY revealed after 7 continuous wrong attempts */}
                <AnimatePresence>
                  {wrongStreak >= REQUIRED_WRONG_STREAK && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="pt-3 border-t border-purple-500/25 flex items-center justify-between gap-3"
                    >
                      <span className="text-[11px] text-purple-200/75">
                        Need to reset your forgotten PIN?
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleOpenForgotFlow()}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{t.forgotPinBtn}</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {forgotStage === 'proof' && (
              <form onSubmit={handleVerifyOwnershipProof} className="max-w-xl mx-auto space-y-5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-amber-300">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>{t.proofStepTag}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white">{t.proofTitle}</h2>
                  <p className="text-xs text-purple-200/80 leading-relaxed">
                    {t.proofSubtitle}
                  </p>
                </div>

                {/* Live Google Account Re-Authentication Check */}
                <div className="p-4 rounded-2xl border border-purple-500/35 bg-[#21133F] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        googleReauthed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-purple-500/20 text-purple-300'
                      }`}
                    >
                      <BadgeCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {googleReauthed ? t.proofGoogleDone : 'Live Google Account Check'}
                      </div>
                      <div className="text-[11px] text-purple-200/75 truncate">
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
                        ? 'bg-emerald-600/25 border border-emerald-500/45 text-emerald-200'
                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                    }`}
                  >
                    {googleReauthing ? 'Verifying…' : googleReauthed ? 'Verified' : t.proofGoogleBtn}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="proof-email" className="block text-xs font-bold text-white">
                      {t.proofEmailLabel}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-email"
                        type="email"
                        required
                        value={proofEmail}
                        onChange={(e) => setProofEmail(e.target.value)}
                        placeholder={t.proofEmailPlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#21133F] text-sm text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="proof-name" className="block text-xs font-bold text-white">
                      {t.proofNameLabel}
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-name"
                        type="text"
                        required
                        value={proofName}
                        onChange={(e) => setProofName(e.target.value)}
                        placeholder={t.proofNamePlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#21133F] text-sm text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="proof-upi" className="block text-xs font-bold text-white">
                      {t.proofUpiLabel}
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-upi"
                        type="text"
                        required
                        value={proofUpi}
                        onChange={(e) => setProofUpi(e.target.value)}
                        placeholder={t.proofUpiPlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#21133F] text-sm font-mono text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="proof-bank" className="block text-xs font-bold text-white">
                      {t.proofBankLabel}
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="proof-bank"
                        type="text"
                        required
                        value={proofBank}
                        onChange={(e) => setProofBank(e.target.value)}
                        placeholder={t.proofBankPlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#21133F] text-sm text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  </div>

                  {requiresLast4Proof && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="proof-last4" className="block text-xs font-bold text-white">
                        {t.proofLast4Label}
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
                        placeholder={t.proofLast4Placeholder}
                        className="w-full sm:w-44 px-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#21133F] text-sm font-mono tabular-nums text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  )}
                </div>

                {proofError && (
                  <div className="px-4 py-3 rounded-2xl border border-red-500/50 bg-red-500/15 text-xs font-semibold text-red-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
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
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-purple-200 hover:bg-purple-500/15 transition-colors cursor-pointer"
                  >
                    {t.proofBackToPinBtn}
                  </button>

                  <button
                    type="submit"
                    disabled={proofChecking}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50 transition-all cursor-pointer shadow-lg"
                  >
                    {proofChecking ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>{t.proofVerifyBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {forgotStage === 'reset_pin' && (
              <form onSubmit={handleSaveResetPin} className="max-w-md mx-auto space-y-5 py-2">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t.resetStepTag}</span>
                  </div>
                  <h2 className="text-lg font-black text-white">{t.resetTitle}</h2>
                  <p className="text-xs text-purple-200/80 leading-relaxed">
                    {t.resetSubtitle}
                  </p>
                </div>

                <PinOtpInput
                  idPrefix="reset-new-pin"
                  label={t.resetNewPinLabel}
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
                  label={t.resetConfirmPinLabel}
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
                  <div className="px-4 py-3 rounded-2xl border border-red-500/50 bg-red-500/15 text-xs font-semibold text-red-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{resetError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotStage('proof')}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-purple-200 hover:bg-purple-500/15 transition-colors cursor-pointer"
                  >
                    Back
                  </button>

                  <button
                    type="submit"
                    disabled={resetSaving}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 transition-all cursor-pointer shadow-lg"
                  >
                    {resetSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>{t.resetSaveBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* SECTION 01: ACCOUNT HOLDER IDENTITY */}
            <div className="bg-[#160B2D] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-xl space-y-4">
              <div className="space-y-1">
                <h2 className="text-xs font-extrabold font-mono uppercase tracking-[0.14em] text-purple-300">
                  {t.sec1Title}
                </h2>
                <p className="text-xs text-purple-200/75">
                  {t.sec1Desc}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pay-holder-name"
                  className="block text-xs font-bold text-white"
                >
                  {t.holderLabel}
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="pay-holder-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={accountHolderName}
                    onChange={(e) => {
                      setAccountHolderName(e.target.value);
                      setServerFieldRejects((prev) => ({ ...prev, holder: false }));
                    }}
                    placeholder={t.holderPlaceholder}
                    className={`w-full pl-10 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-medium text-white outline-none focus:ring-2 transition-all ${
                      holderState === 'invalid'
                        ? 'border-red-500 focus:ring-red-500/30'
                        : holderState === 'valid'
                          ? 'border-emerald-500 focus:ring-emerald-500/30'
                          : 'border-purple-500/40 focus:ring-purple-500/50'
                    }`}
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={holderState}
                      title={holderCheck.reason || 'Valid holder name'}
                    />
                  </div>
                </div>
                <p
                  className={`text-[11px] ${
                    holderState === 'invalid' && holderCheck.reason
                      ? 'text-red-400 font-medium'
                      : 'text-purple-200/70'
                  }`}
                >
                  {holderState === 'invalid' && holderCheck.reason
                    ? holderCheck.reason
                    : t.holderHint}
                </p>
              </div>
            </div>

            {/* SECTION 02: VPA & ISSUING BANK MANDATE */}
            <div className="bg-[#160B2D] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="space-y-1">
                <h2 className="text-xs font-extrabold font-mono uppercase tracking-[0.14em] text-purple-300">
                  {t.sec2Title}
                </h2>
                <p className="text-xs text-purple-200/75">
                  {t.sec2Desc}
                </p>
              </div>

              {/* UPI VPA Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-upi-id"
                  className="block text-xs font-bold text-white"
                >
                  {t.upiLabel}
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="pay-upi-id"
                    type="text"
                    required
                    maxLength={100}
                    value={upiId}
                    onChange={(e) => {
                      setUpiId(e.target.value);
                      setServerFieldRejects((prev) => ({ ...prev, upi: false }));
                    }}
                    placeholder={t.upiPlaceholder}
                    className={`w-full pl-10 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-mono font-semibold text-white outline-none focus:ring-2 transition-all ${
                      upiState === 'invalid'
                        ? 'border-red-500 focus:ring-red-500/30'
                        : upiState === 'valid'
                          ? 'border-emerald-500 focus:ring-emerald-500/30'
                          : 'border-purple-500/40 focus:ring-purple-500/50'
                    }`}
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={upiState}
                      title={upiCheck.reason || 'Valid UPI ID'}
                    />
                  </div>
                </div>
                <p
                  className={`text-[11px] ${
                    upiState === 'invalid' && upiCheck.reason
                      ? 'text-red-400 font-medium'
                      : 'text-purple-200/70'
                  }`}
                >
                  {upiState === 'invalid' && upiCheck.reason ? upiCheck.reason : t.upiHint}
                </p>
              </div>

              {/* Issuing Bank Name + SBI / Bank Brand Icon */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pay-bank-name"
                    className="block text-xs font-bold text-white"
                  >
                    {t.bankLabel}
                  </label>
                  {resolvedBank && (
                    <span
                      className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-md text-white shrink-0 tracking-wide shadow-xs"
                      style={{ backgroundColor: resolvedBank.themeColor }}
                    >
                      {resolvedBank.canonicalName} ({resolvedBank.ifscPrefix})
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none flex items-center">
                    {resolvedBank ? (
                      <BankBrandIcon bank={resolvedBank} size="sm" />
                    ) : (
                      <Building2 className="w-4 h-4 text-purple-400" />
                    )}
                  </div>
                  <input
                    id="pay-bank-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={bankName}
                    onFocus={() => setBankFocused(true)}
                    onBlur={() => {
                      window.setTimeout(() => setBankFocused(false), 160);
                      const matched = resolveIndianBank(bankName);
                      if (matched && matched.canonicalName !== bankName) {
                        setBankName(matched.canonicalName);
                      }
                    }}
                    onChange={(e) => {
                      setBankName(e.target.value);
                      setServerFieldRejects((prev) => ({ ...prev, bank: false }));
                    }}
                    placeholder={t.bankPlaceholder}
                    className={`w-full pl-11 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-medium text-white outline-none focus:ring-2 transition-all ${
                      bankState === 'invalid'
                        ? 'border-red-500 focus:ring-red-500/30'
                        : bankState === 'valid'
                          ? 'border-emerald-500 focus:ring-emerald-500/30'
                          : 'border-purple-500/40 focus:ring-purple-500/50'
                    }`}
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={bankState}
                      title={bankCheck.reason || 'Recognized Indian Bank'}
                    />
                  </div>
                </div>

                {bankFocused && bankSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {bankSuggestions.map((b) => (
                      <button
                        key={b.code}
                        type="button"
                        onMouseDown={(ev) => {
                          ev.preventDefault();
                          handleSelectBankSuggestion(b.canonicalName);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-purple-500/35 bg-[#251747] hover:border-emerald-500 text-xs font-semibold text-purple-100 transition-colors cursor-pointer shadow-xs"
                      >
                        <BankBrandIcon bank={b} size="sm" />
                        <span>{b.canonicalName}</span>
                        <span className="opacity-65 font-mono text-[10px]">
                          ({b.shortLabel})
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <p
                  className={`text-[11px] ${
                    bankState === 'invalid' && bankCheck.reason
                      ? 'text-red-400 font-medium'
                      : 'text-purple-200/70'
                  }`}
                >
                  {bankState === 'invalid' && bankCheck.reason ? bankCheck.reason : t.bankHint}
                </p>
              </div>

              {/* Settlement IFSC & Account Last 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-ifsc"
                    className="block text-xs font-bold text-white"
                  >
                    {t.ifscLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="pay-ifsc"
                      type="text"
                      maxLength={11}
                      value={ifscCode}
                      onChange={(e) => {
                        setIfscCode(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '')
                            .slice(0, 11)
                        );
                        setServerFieldRejects((prev) => ({ ...prev, ifsc: false }));
                      }}
                      placeholder={t.ifscPlaceholder}
                      className={`w-full pl-3.5 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-mono tabular-nums text-white outline-none focus:ring-2 transition-all ${
                        ifscState === 'invalid'
                          ? 'border-red-500 focus:ring-red-500/30'
                          : ifscState === 'valid'
                            ? 'border-emerald-500 focus:ring-emerald-500/30'
                            : 'border-purple-500/40 focus:ring-purple-500/50'
                      }`}
                    />
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                      <ValidationCircle state={ifscState} title="Valid 11-character IFSC" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-last4"
                    className="block text-xs font-bold text-white"
                  >
                    {t.last4Label}
                  </label>
                  <div className="relative">
                    <input
                      id="pay-last4"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={accountLast4}
                      onChange={(e) => {
                        setAccountLast4(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                        setServerFieldRejects((prev) => ({ ...prev, last4: false }));
                      }}
                      placeholder={t.last4Placeholder}
                      className={`w-full pl-3.5 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-mono tabular-nums text-white outline-none focus:ring-2 transition-all ${
                        last4State === 'invalid'
                          ? 'border-red-500 focus:ring-red-500/30'
                          : last4State === 'valid'
                            ? 'border-emerald-500 focus:ring-emerald-500/30'
                            : 'border-purple-500/40 focus:ring-purple-500/50'
                      }`}
                    />
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                      <ValidationCircle state={last4State} title="4 account digits" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 03: PREFERRED UPI PSP INTERFACE */}
            <div className="bg-[#160B2D] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-xl space-y-4">
              <div className="space-y-1">
                <h2 className="text-xs font-extrabold font-mono uppercase tracking-[0.14em] text-purple-300">
                  {t.sec3Title}
                </h2>
                <p className="text-xs text-purple-200/75">
                  {t.sec3Desc}
                </p>
              </div>

              <div className="space-y-3">
                <span className="block text-xs font-bold text-white">
                  {t.appLabel}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {UPI_APP_CATALOG.map((opt) => {
                    const selected = preferredApp === opt.id;
                    const label = lang === 'hi' ? opt.hiLabel : opt.enLabel;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPreferredApp(opt.id);
                          setServerFieldRejects((prev) => ({ ...prev, otherApp: false }));
                        }}
                        className={`inline-flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer min-h-[46px] shadow-xs ${
                          selected
                            ? 'bg-purple-600 border-purple-400 text-white ring-2 ring-purple-400/50'
                            : 'border-purple-500/30 bg-[#21133F] text-purple-100 hover:border-purple-400 hover:bg-[#28184E]'
                        }`}
                      >
                        <UpiAppLogo appId={opt.id} className="w-5 h-5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {preferredApp === 'other' && (
                  <div className="pt-2 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="pay-other-upi-app"
                        className="block text-xs font-bold text-white"
                      >
                        {t.otherAppLabel}
                      </label>
                      {matchedOtherUpi && (
                        <span
                          className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded text-white shrink-0 shadow-xs"
                          style={{ backgroundColor: matchedOtherUpi.brandColor }}
                        >
                          {matchedOtherUpi.name}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none flex items-center">
                        <UpiAppLogo
                          appId="other"
                          customAppName={otherUpiApp}
                          className="w-6 h-6"
                        />
                      </div>
                      <input
                        id="pay-other-upi-app"
                        type="text"
                        required
                        minLength={2}
                        maxLength={50}
                        value={otherUpiApp}
                        onFocus={() => setOtherUpiFocused(true)}
                        onBlur={() => {
                          window.setTimeout(() => setOtherUpiFocused(false), 160);
                          if (matchedOtherUpi && matchedOtherUpi.name !== otherUpiApp) {
                            setOtherUpiApp(matchedOtherUpi.name);
                          }
                        }}
                        onChange={(e) => {
                          setOtherUpiApp(e.target.value);
                          setServerFieldRejects((prev) => ({ ...prev, otherApp: false }));
                        }}
                        placeholder={t.otherAppPlaceholder}
                        className={`w-full pl-11 pr-11 py-3 rounded-xl border bg-[#21133F] text-sm font-medium text-white outline-none focus:ring-2 transition-all ${
                          otherAppState === 'invalid'
                            ? 'border-red-500 focus:ring-red-500/30'
                            : otherAppState === 'valid'
                              ? 'border-emerald-500 focus:ring-emerald-500/30'
                              : 'border-purple-500/40 focus:ring-purple-500/50'
                        }`}
                      />
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                        <ValidationCircle
                          state={otherAppState}
                          title="Enter custom UPI app name"
                        />
                      </div>
                    </div>

                    {(otherUpiFocused || otherUpiApp.trim().length > 0) &&
                      otherUpiSuggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {otherUpiSuggestions.map((appItem) => (
                            <button
                              key={appItem.id}
                              type="button"
                              onMouseDown={(ev) => {
                                ev.preventDefault();
                                handleSelectOtherUpiSuggestion(appItem.name);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-purple-500/35 bg-[#251747] hover:border-emerald-500 text-xs font-semibold text-purple-100 transition-colors cursor-pointer shadow-xs"
                            >
                              <UpiAppLogo
                                appId="other"
                                customAppName={appItem.name}
                                className="w-4 h-4 shrink-0"
                              />
                              <span>{appItem.name}</span>
                            </button>
                          ))}
                        </div>
                      )}

                    <p className="text-[11px] text-purple-200/70">
                      {t.otherAppHint}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* SECTION 04: 4-DIGIT PAYMENT SECURITY PIN LOCK */}
            <div className="bg-[#160B2D] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-xs font-extrabold font-mono uppercase tracking-[0.14em] text-purple-300">
                    {t.pinSectionTitle}
                  </h2>
                  <p className="text-xs text-purple-200/75">
                    {storedPinHash ? t.pinSectionDescActive : t.pinSectionDescCreate}
                  </p>
                </div>

                {storedPinHash ? (
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 text-[11px] font-mono font-bold text-emerald-200">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{t.pinActiveBadge}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setChangePinExpanded((prev) => !prev);
                        setNewPinDigits(['', '', '', '']);
                        setConfirmPinDigits(['', '', '', '']);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-purple-500/35 bg-[#21133F] text-xs font-bold text-purple-200 hover:text-white transition-colors cursor-pointer"
                    >
                      {changePinExpanded ? t.pinCancelChangeBtn : t.pinChangeBtn}
                    </button>
                  </div>
                ) : null}
              </div>

              {(!storedPinHash || changePinExpanded) && (
                <div className="pt-1 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <PinOtpInput
                      idPrefix="form-new-pin"
                      label={t.pinCreateLabel}
                      digits={newPinDigits}
                      onChange={setNewPinDigits}
                      showPin={showFormPin}
                      onToggleShowPin={() => setShowFormPin((prev) => !prev)}
                      disabled={saving || removing || quickPinSaving}
                    />
                    <PinOtpInput
                      idPrefix="form-confirm-pin"
                      label={t.pinConfirmLabel}
                      digits={confirmPinDigits}
                      onChange={setConfirmPinDigits}
                      showPin={showFormPin}
                      onToggleShowPin={() => setShowFormPin((prev) => !prev)}
                      disabled={saving || removing || quickPinSaving}
                    />
                  </div>

                  {hasSavedRecord && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={quickPinSaving || saving || removing}
                        onClick={() => void handleQuickSavePin()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-purple-400/45 bg-purple-600/25 hover:bg-purple-600 text-white transition-colors cursor-pointer disabled:opacity-45"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{quickPinSaving ? t.pinQuickSavingBtn : t.pinQuickSaveBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION 05: MANDATE TERMS, CONDITIONS & DECLARATION */}
            <div className="bg-[#160B2D] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-extrabold font-mono uppercase tracking-[0.14em] text-purple-300">
                  {t.sec5Title}
                </h2>
                <button
                  type="button"
                  onClick={() => setTermsExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-white transition-colors cursor-pointer"
                >
                  <span>{termsExpanded ? 'Hide Settlement Rules' : 'View Settlement Rules & Terms'}</span>
                  {termsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              <AnimatePresence>
                {termsExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden space-y-2 text-xs text-purple-200/80 p-4 rounded-2xl bg-[#21133F] border border-purple-500/25"
                  >
                    <div className="font-bold text-white mb-1">{t.termsTitle}</div>
                    <p>• {t.term1}</p>
                    <p>• {t.term2}</p>
                    <p>• {t.term3}</p>
                    <p>• {t.term4}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              <label className="flex items-start gap-3.5 p-4 rounded-2xl border border-purple-500/35 bg-[#21133F] cursor-pointer hover:border-purple-400 transition-colors shadow-sm">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-purple-400 text-purple-600 focus:ring-purple-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs sm:text-sm leading-relaxed text-purple-100 font-medium">
                  {t.declarationText}
                </span>
              </label>

              {error && (
                <div className="px-4 py-3 rounded-2xl border border-red-500/50 bg-red-500/15 text-xs font-semibold text-red-200 flex items-center gap-2.5 shadow-sm">
                  <ValidationCircle state="invalid" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="px-4 py-3 rounded-2xl border border-emerald-500/50 bg-emerald-500/20 text-xs font-semibold text-emerald-200 flex items-center gap-2.5 shadow-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div>
                  {hasSavedRecord && (
                    <button
                      type="button"
                      disabled={saving || removing}
                      onClick={() => void handleRemove()}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-red-300 border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-45 transition-colors cursor-pointer shadow-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{removing ? t.removingBtn : t.removeBtn}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold text-purple-200 hover:bg-purple-500/15 transition-colors cursor-pointer"
                  >
                    {t.backBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || removing || !declarationAccepted}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-45 transition-all shadow-lg cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{saving ? t.savingBtn : t.saveBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        <PoweredByEcoFooter tone="on-dark" className="pt-4" />
      </div>

      {/* Fullscreen Touch-Locked Verification & Success Overlay */}
      <AnimatePresence>
        {overlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="alertdialog"
            aria-modal="true"
            aria-label={overlay.statusText}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-[90] flex items-center justify-center p-6 bg-[#080414]/90 backdrop-blur-md select-none touch-none"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-sm rounded-3xl border border-purple-500/40 bg-[#1D103B]/95 p-8 text-center text-white shadow-2xl space-y-6 pointer-events-auto"
            >
              <div className="relative mx-auto w-32 h-32 flex items-center justify-center">
                <svg
                  viewBox="0 0 112 112"
                  className={`w-32 h-32 -rotate-90 ${
                    overlay.stage === 'verifying' ? 'animate-[spin_2.4s_linear_infinite]' : ''
                  }`}
                >
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke={overlay.stage === 'success' ? '#10B981' : overlay.themeColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-150"
                  />
                </svg>

                <div className="absolute inset-0 flex items-center justify-center">
                  {overlay.stage === 'success' ? (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                      className="w-18 h-18 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.75)]"
                    >
                      <Check className="w-10 h-10 stroke-[3]" />
                    </motion.div>
                  ) : (
                    <BankBrandIcon
                      bank={resolvedBank}
                      fallbackLabel={overlay.bankLabel}
                      themeColor={overlay.themeColor}
                      size="lg"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div
                  className={`text-3xl font-black tabular-nums tracking-tight ${
                    overlay.stage === 'success' ? 'text-emerald-400' : 'text-white'
                  }`}
                >
                  {overlay.percent}%
                </div>
                <div className="text-sm font-bold text-white">
                  {overlay.statusText}
                </div>
                <p className="text-xs text-purple-200/75">
                  {overlay.stage === 'success'
                    ? 'Redirecting to Community Payment…'
                    : 'Please wait — screen locked during Cashfree gateway verification'}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
