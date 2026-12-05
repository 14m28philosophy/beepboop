import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  IndianRupee,
  Languages,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  clearOwnPaymentMethod,
  fetchOwnPaymentMethod,
  saveOwnPaymentMethod,
} from '../services/communityFirestore';
import {
  MemberPaymentProfile,
  MemberProfile,
  PaymentAppPreference,
} from '../types/chat';
import {
  getBankSuggestions,
  resolveIndianBank,
  UPI_APP_CATALOG,
  validateBankNameLocal,
  validateHolderNameLocal,
  validateUpiIdLocal,
} from '../data/indianBanks';
import { BankBrandIcon, UpiAppLogo } from './PaymentBrandIcons';
import { playPaymentSavedSuccessSound, unlockCueAudio } from '../utils/callSounds';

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
        className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs shrink-0"
      >
        <Check className="w-3 h-3 stroke-[3]" />
      </span>
    );
  }
  return (
    <span
      title={title || 'Invalid details'}
      aria-label={title || 'Invalid details'}
      className="w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow-xs shrink-0"
    >
      <X className="w-3 h-3 stroke-[3]" />
    </span>
  );
};

const COPY: Record<
  Lang,
  {
    toggleLabel: string;
    title: string;
    subtitle: string;
    statusActive: string;
    statusInactive: string;
    privacyTitle: string;
    privacyBody: string;
    whyNeededTitle: string;
    whyNeededPoints: string[];
    loading: string;
    holderLabel: string;
    holderPlaceholder: string;
    holderHint: string;
    upiLabel: string;
    upiPlaceholder: string;
    upiHint: string;
    bankLabel: string;
    bankPlaceholder: string;
    bankHint: string;
    appLabel: string;
    otherAppLabel: string;
    otherAppPlaceholder: string;
    optionalSectionTitle: string;
    optionalSectionDesc: string;
    last4Label: string;
    last4Placeholder: string;
    ifscLabel: string;
    ifscPlaceholder: string;
    saveBtn: string;
    savingBtn: string;
    removeBtn: string;
    removingBtn: string;
    backBtn: string;
    verifyingStep: string;
    successStep: string;
    removedToast: string;
  }
> = {
  en: {
    toggleLabel: 'हिंदी',
    title: 'Payment Method Setup',
    subtitle: 'Configure your verified UPI & banking details for real-time community payments',
    statusActive: 'Verified & Active',
    statusInactive: 'Not Configured Yet',
    privacyTitle: '100% Private & Securely Saved in Firebase',
    privacyBody:
      'Your UPI ID and bank details are encrypted by Firebase owner-only security rules inside your private vault. Other members only see your verified payment-ready status—never your UPI ID, bank name, or account digits.',
    whyNeededTitle: 'Why are these details required?',
    whyNeededPoints: [
      'Enables instant real-time payments with strict database & gateway verification.',
      'Adds you safely to Community Pay once your holder name, UPI ID, and Indian bank pass validation.',
      'Prevents stuck or misrouted transfers with automatic bank short-form matching.',
    ],
    loading: 'Loading your saved payment method…',
    holderLabel: 'Account Holder Full Name *',
    holderPlaceholder: 'Full name as registered with your bank',
    holderHint: 'Must match your genuine bank-registered full name.',
    upiLabel: 'UPI ID (Virtual Payment Address) *',
    upiPlaceholder: 'e.g. yourname@okicici, name@ybl, mobile@paytm',
    upiHint: 'Verified Indian UPI handle required. Strictly hidden from other members.',
    bankLabel: 'Bank Name (Supports short forms like SBI, HDFC, JK) *',
    bankPlaceholder: 'e.g. SBI, HDFC Bank, JK Bank, ICICI, PNB',
    bankHint: 'Type any Indian bank name or short code (e.g. SBI, JK, BOB) to auto-detect.',
    appLabel: 'Preferred UPI App *',
    otherAppLabel: 'Specify Other UPI App Name *',
    otherAppPlaceholder: 'e.g. Slice UPI, Jupiter, FamPay, Groww Pay',
    optionalSectionTitle: 'Optional Bank Settlement Reference',
    optionalSectionDesc:
      'Optional IFSC/account matching for enhanced direct bank verification.',
    last4Label: 'Account Last 4 Digits (Optional)',
    last4Placeholder: 'e.g. 4821',
    ifscLabel: 'IFSC Code (Optional)',
    ifscPlaceholder: 'e.g. SBIN0001234',
    saveBtn: 'Save & Verify Payment Method',
    savingBtn: 'Verifying & Saving…',
    removeBtn: 'Remove Saved Details',
    removingBtn: 'Removing…',
    backBtn: 'Back',
    verifyingStep: 'Verifying banking credentials & securing in Firebase…',
    successStep: 'Verified & Saved Securely in Firebase!',
    removedToast: 'Your saved payment method has been removed from Firebase.',
  },
  hi: {
    toggleLabel: 'English',
    title: 'पेमेंट मेथड सेटअप',
    subtitle: 'रियल-टाइम कम्युनिटी पेमेंट के लिए अपना सत्यापित UPI और बैंक विवरण सेट करें',
    statusActive: 'सत्यापित और सक्रिय',
    statusInactive: 'अभी सेट नहीं किया गया',
    privacyTitle: '100% सुरक्षित व निजी — Firebase में सुरक्षित सेव',
    privacyBody:
      'आपकी UPI ID और बैंक विवरण पूरी तरह से सुरक्षित रूप से आपके निजी Firebase वॉल्ट में सेव रहते हैं। अन्य मेंबर्स को केवल यह दिखता है कि आपका अकाउंट पेमेंट के लिए सत्यापित है—आपकी UPI ID या बैंक नंबर कभी नहीं दिखते।',
    whyNeededTitle: 'ये जानकारी क्यों ज़रूरी है?',
    whyNeededPoints: [
      'रियल-टाइम पेमेंट से पहले सख्त डेटाबेस व गेटवे वैलिडेशन सुनिश्चित करने के लिए।',
      'ताकि सही खाताधारक का नाम, UPI ID और भारतीय बैंक सत्यापित होने पर ही पेमेंट हो।',
      'शॉर्ट नाम (जैसे SBI, HDFC, JK) डालने पर भी सही भारतीय बैंक अपने आप पहचानने के लिए।',
    ],
    loading: 'आपकी पेमेंट जानकारी लोड हो रही है…',
    holderLabel: 'खाताधारक का पूरा नाम (Account Holder Name) *',
    holderPlaceholder: 'बैंक खाते के अनुसार पूरा नाम लिखें',
    holderHint: 'बैंक में दर्ज असली और पूरा नाम लिखें।',
    upiLabel: 'UPI ID (वर्चुअल पेमेंट एड्रेस) *',
    upiPlaceholder: 'जैसे: yourname@okicici, name@ybl, mobile@paytm',
    upiHint: 'रियल-टाइम पेमेंट के लिए सही UPI हैंडल ज़रूरी है। यह किसी और को नहीं दिखेगा।',
    bankLabel: 'बैंक का नाम (SBI, HDFC, JK जैसे शॉर्ट नाम भी लिखें) *',
    bankPlaceholder: 'जैसे: SBI, HDFC Bank, JK Bank, ICICI, PNB',
    bankHint: 'भारतीय बैंक का पूरा नाम या शॉर्ट कोड (जैसे SBI, JK, BOB) लिखें।',
    appLabel: 'पसंदीदा UPI ऐप *',
    otherAppLabel: 'अन्य UPI ऐप का नाम लिखें *',
    otherAppPlaceholder: 'जैसे: Slice UPI, Jupiter, FamPay, Groww Pay',
    optionalSectionTitle: 'वैकल्पिक बैंक विवरण (Optional)',
    optionalSectionDesc:
      'अतिरिक्त बैंक सत्यापन के लिए अंतिम 4 अंक या IFSC कोड जोड़ सकते हैं।',
    last4Label: 'अकाउंट के अंतिम 4 अंक (वैकल्पिक)',
    last4Placeholder: 'जैसे: 4821',
    ifscLabel: 'IFSC कोड (वैकल्पिक)',
    ifscPlaceholder: 'जैसे: SBIN0001234',
    saveBtn: 'सत्यापित करें व सेव करें',
    savingBtn: 'सत्यापन और सेव हो रहा है…',
    removeBtn: 'सेव विवरण हटाएँ',
    removingBtn: 'हटाया जा रहा है…',
    backBtn: 'वापस जाएँ',
    verifyingStep: 'बैंक विवरण सत्यापित कर Firebase में सुरक्षित सेव हो रहा है…',
    successStep: 'सत्यापित! Firebase में सुरक्षित सेव हो गया!',
    removedToast: 'आपका सेव किया गया पेमेंट मेथड Firebase से हटा दिया गया है।',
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

  const [accountHolderName, setAccountHolderName] = useState(member.fullName || '');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankFocused, setBankFocused] = useState(false);
  const [preferredApp, setPreferredApp] = useState<PaymentAppPreference>('any');
  const [otherUpiApp, setOtherUpiApp] = useState('');
  const [accountLast4, setAccountLast4] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Server-enforced error overrides when OpenRouter/server rejects specific fields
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

  useEffect(() => {
    return () => {
      if (percentTimerRef.current !== null) window.clearInterval(percentTimerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchOwnPaymentMethod(member.id)
      .then((existing: MemberPaymentProfile | null) => {
        if (!active) return;
        if (existing) {
          setAccountHolderName(existing.accountHolderName || member.fullName || '');
          setUpiId(existing.upiId || '');
          setBankName(existing.bankName || '');
          setPreferredApp(existing.preferredApp || 'any');
          setOtherUpiApp(existing.otherUpiApp || '');
          setAccountLast4(existing.accountLast4 || '');
          setIfscCode(existing.ifscCode || '');
          setHasSavedRecord(true);
        } else {
          setHasSavedRecord(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load payment setup.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [member.id, member.fullName]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || removing || overlay) return;

    // Synchronously unlock Web Audio on button click before async network calls
    unlockCueAudio();

    setError(null);
    setNotice(null);
    setServerFieldRejects({});

    const initialThemeColor = resolvedBank?.themeColor || '#6D28D9';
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
            'Verification failed. Please check the red-marked fields and enter valid details.'
        );
      }

      const finalBankName =
        verifyData.resolvedBankName && verifyData.resolvedBankName.trim().length >= 2
          ? verifyData.resolvedBankName.trim()
          : resolvedBank?.canonicalName || bankName.trim();

      if (finalBankName !== bankName) {
        setBankName(finalBankName);
      }

      const saved = await saveOwnPaymentMethod({
        uid: member.id,
        accountHolderName,
        upiId,
        bankName: finalBankName,
        accountLast4,
        ifscCode,
        preferredApp,
        otherUpiApp,
      });

      if (percentTimerRef.current !== null) {
        window.clearInterval(percentTimerRef.current);
        percentTimerRef.current = null;
      }

      // Smoothly finish 94..100 before locking into emerald green check state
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

      // Trigger 3-second green verified state + 3-second harmonic sound while keeping UI touch-locked
      setOverlay({
        stage: 'success',
        percent: 100,
        themeColor: '#10B981',
        bankLabel: resolvedBank?.shortLabel || finalBankName,
        statusText: t.successStep,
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
          : 'Unable to verify and save payment method.'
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
      setUpiId('');
      setBankName('');
      setAccountLast4('');
      setIfscCode('');
      setPreferredApp('any');
      setOtherUpiApp('');
      setHasSavedRecord(false);
      setServerFieldRejects({});
      onPaymentConfiguredChange(false, '');
      setNotice(t.removedToast);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove payment method.');
    } finally {
      setRemoving(false);
    }
  };

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = overlay
    ? ringCircumference * (1 - Math.min(100, Math.max(0, overlay.percent)) / 100)
    : ringCircumference;

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-y-auto p-4 sm:p-8">
      <div className="max-w-3xl mx-auto w-full space-y-6">
        {/* Top Header + Top-Right Hindi/English Language Toggle */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-purple-400/20 dark:border-purple-300/15">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.backBtn}
              className="p-2.5 rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer shrink-0 mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-3xl font-extrabold font-sans text-[#130728] dark:text-white tracking-tight flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold shrink-0">
                    <IndianRupee className="w-5 h-5" />
                  </span>
                  <span>{t.title}</span>
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                    hasSavedRecord
                      ? 'bg-emerald-500/18 text-emerald-800 dark:text-emerald-300 border border-emerald-500/35'
                      : 'bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-400/30'
                  }`}
                >
                  {hasSavedRecord && <CheckCircle2 className="w-3 h-3" />}
                  <span>{hasSavedRecord ? t.statusActive : t.statusInactive}</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#3B1E6D] dark:text-purple-200 mt-1">
                {t.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            aria-label="Toggle language between English and Hindi"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-purple-500/40 dark:border-purple-300/30 bg-white/85 dark:bg-[#2B1B4E] text-[#210F3F] dark:text-white hover:bg-purple-600 hover:text-white dark:hover:bg-purple-500 transition-colors shadow-xs cursor-pointer shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{t.toggleLabel}</span>
          </button>
        </div>

        {/* Privacy Assurance + Clear Explanation of Why Needed */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t.privacyTitle}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#210F3F] dark:text-emerald-100/90">
              {t.privacyBody}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-purple-400/30 dark:border-purple-300/20 bg-white/70 dark:bg-[#231542]/80 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-800 dark:text-purple-200">
              <ShieldCheck className="w-4 h-4 shrink-0 text-purple-700 dark:text-purple-300" />
              <span>{t.whyNeededTitle}</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[#2B174D] dark:text-purple-100/85">
              {t.whyNeededPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-purple-300 mt-1.5 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 rounded-3xl border border-purple-400/25 bg-white/60 dark:bg-[#231542]/70">
            <Loader2 className="w-6 h-6 animate-spin text-purple-700 dark:text-purple-300" />
            <p className="text-xs font-medium text-[#3B1E6D] dark:text-purple-200">
              {t.loading}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="p-5 sm:p-6 rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#231542]/85 backdrop-blur-md space-y-4 shadow-xs">
              {/* Account Holder Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-holder-name"
                  className="block text-xs font-bold text-[#130728] dark:text-purple-100"
                >
                  {t.holderLabel}
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className={`w-full pl-10 pr-11 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-medium text-[#130728] dark:text-white outline-none focus:ring-2 ${
                      holderState === 'invalid'
                        ? 'border-red-500/70 focus:ring-red-500/40'
                        : holderState === 'valid'
                          ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                          : 'border-purple-400/40 dark:border-purple-300/20 focus:ring-emerald-500/50'
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={holderState}
                      title={holderCheck.reason || 'Valid holder name'}
                    />
                  </div>
                </div>
                <p
                  className={`text-[11px] ${
                    holderState === 'invalid' && holderCheck.reason
                      ? 'text-red-600 dark:text-red-300 font-medium'
                      : 'text-[#442874] dark:text-purple-200/75'
                  }`}
                >
                  {holderState === 'invalid' && holderCheck.reason
                    ? holderCheck.reason
                    : t.holderHint}
                </p>
              </div>

              {/* UPI ID */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-upi-id"
                  className="block text-xs font-bold text-[#130728] dark:text-purple-100"
                >
                  {t.upiLabel}
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className={`w-full pl-10 pr-11 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-mono font-semibold text-[#130728] dark:text-white outline-none focus:ring-2 ${
                      upiState === 'invalid'
                        ? 'border-red-500/70 focus:ring-red-500/40'
                        : upiState === 'valid'
                          ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                          : 'border-purple-400/40 dark:border-purple-300/20 focus:ring-emerald-500/50'
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={upiState}
                      title={upiCheck.reason || 'Valid UPI ID'}
                    />
                  </div>
                </div>
                <p
                  className={`text-[11px] ${
                    upiState === 'invalid' && upiCheck.reason
                      ? 'text-red-600 dark:text-red-300 font-medium'
                      : 'text-[#442874] dark:text-purple-200/75'
                  }`}
                >
                  {upiState === 'invalid' && upiCheck.reason ? upiCheck.reason : t.upiHint}
                </p>
              </div>

              {/* Bank Name + Short-Form Recognition & Suggestions */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pay-bank-name"
                    className="block text-xs font-bold text-[#130728] dark:text-purple-100"
                  >
                    {t.bankLabel}
                  </label>
                  {resolvedBank && (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md text-white shrink-0"
                      style={{ backgroundColor: resolvedBank.themeColor }}
                    >
                      {resolvedBank.canonicalName}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none flex items-center">
                    {resolvedBank ? (
                      <BankBrandIcon bank={resolvedBank} size="sm" />
                    ) : (
                      <Building2 className="w-4 h-4 text-purple-600 dark:text-purple-300 ml-0.5" />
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
                    className={`w-full pl-11 pr-11 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-medium text-[#130728] dark:text-white outline-none focus:ring-2 ${
                      bankState === 'invalid'
                        ? 'border-red-500/70 focus:ring-red-500/40'
                        : bankState === 'valid'
                          ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                          : 'border-purple-400/40 dark:border-purple-300/20 focus:ring-emerald-500/50'
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <ValidationCircle
                      state={bankState}
                      title={bankCheck.reason || 'Recognized Indian Bank'}
                    />
                  </div>
                </div>

                {/* Live Indian Bank Short-Form Suggestion Strip (shown cleanly while typing/focused) */}
                {bankFocused && bankSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {bankSuggestions.map((b) => (
                      <button
                        key={b.code}
                        type="button"
                        onMouseDown={(ev) => {
                          ev.preventDefault();
                          handleSelectBankSuggestion(b.canonicalName);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-purple-400/30 dark:border-purple-300/20 bg-purple-50/90 dark:bg-[#2F1D52] hover:border-emerald-500/60 text-[11px] font-semibold text-[#210F3F] dark:text-purple-100 transition-colors cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: b.themeColor }}
                        />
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
                      ? 'text-red-600 dark:text-red-300 font-medium'
                      : 'text-[#442874] dark:text-purple-200/75'
                  }`}
                >
                  {bankState === 'invalid' && bankCheck.reason ? bankCheck.reason : t.bankHint}
                </p>
              </div>

              {/* Preferred UPI App Selector (All Apps + Brand Icons + Other UPI) */}
              <div className="space-y-2.5 pt-1">
                <span className="block text-xs font-bold text-[#130728] dark:text-purple-100">
                  {t.appLabel}
                </span>
                <div className="flex flex-wrap gap-2">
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
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          selected
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                            : 'border-purple-400/35 dark:border-purple-300/20 bg-white/85 dark:bg-[#2F1D52] text-[#210F3F] dark:text-purple-100 hover:border-emerald-500/50'
                        }`}
                      >
                        <UpiAppLogo appId={opt.id} className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {preferredApp === 'other' && (
                  <div className="pt-1.5 space-y-1.5">
                    <label
                      htmlFor="pay-other-upi-app"
                      className="block text-xs font-bold text-[#130728] dark:text-purple-100"
                    >
                      {t.otherAppLabel}
                    </label>
                    <div className="relative">
                      <UpiAppLogo
                        appId="other"
                        className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        id="pay-other-upi-app"
                        type="text"
                        required
                        minLength={2}
                        maxLength={50}
                        value={otherUpiApp}
                        onChange={(e) => {
                          setOtherUpiApp(e.target.value);
                          setServerFieldRejects((prev) => ({ ...prev, otherApp: false }));
                        }}
                        placeholder={t.otherAppPlaceholder}
                        className={`w-full pl-10 pr-11 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-medium text-[#130728] dark:text-white outline-none focus:ring-2 ${
                          otherAppState === 'invalid'
                            ? 'border-red-500/70 focus:ring-red-500/40'
                            : otherAppState === 'valid'
                              ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                              : 'border-purple-400/40 dark:border-purple-300/20 focus:ring-emerald-500/50'
                        }`}
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <ValidationCircle
                          state={otherAppState}
                          title="Enter custom UPI app name"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Optional Settlement Details */}
            <div className="p-5 sm:p-6 rounded-3xl border border-purple-400/30 dark:border-purple-300/15 bg-white/70 dark:bg-[#231542]/75 space-y-4">
              <div className="space-y-0.5">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-purple-800 dark:text-purple-200">
                  {t.optionalSectionTitle}
                </h2>
                <p className="text-[11px] text-[#442874] dark:text-purple-200/75">
                  {t.optionalSectionDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-last4"
                    className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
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
                      className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-mono text-[#130728] dark:text-white outline-none focus:ring-2 ${
                        last4State === 'invalid'
                          ? 'border-red-500/70 focus:ring-red-500/40'
                          : last4State === 'valid'
                            ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                            : 'border-purple-400/35 dark:border-purple-300/20 focus:ring-emerald-500/50'
                      }`}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <ValidationCircle state={last4State} title="4 account digits" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-ifsc"
                    className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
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
                      className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border bg-white dark:bg-[#1A0E2E] text-sm font-mono text-[#130728] dark:text-white outline-none focus:ring-2 ${
                        ifscState === 'invalid'
                          ? 'border-red-500/70 focus:ring-red-500/40'
                          : ifscState === 'valid'
                            ? 'border-emerald-500/60 focus:ring-emerald-500/50'
                            : 'border-purple-400/35 dark:border-purple-300/20 focus:ring-emerald-500/50'
                      }`}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <ValidationCircle state={ifscState} title="Valid 11-character IFSC" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-2xl border border-red-500/40 bg-red-500/12 text-xs font-semibold text-red-700 dark:text-red-200 flex items-center gap-2">
                <ValidationCircle state="invalid" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="px-4 py-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                {hasSavedRecord && (
                  <button
                    type="button"
                    disabled={saving || removing}
                    onClick={() => void handleRemove()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-red-600 dark:text-red-300 border border-red-500/30 hover:bg-red-500/10 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{removing ? t.removingBtn : t.removeBtn}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-purple-200 hover:bg-purple-300/35 transition-colors cursor-pointer"
                >
                  {t.backBtn}
                </button>
                <button
                  type="submit"
                  disabled={saving || removing}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-45 transition-all shadow-md cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{saving ? t.savingBtn : t.saveBtn}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Fullscreen Touch-Locked Verification & 3-Second Bank Success Overlay */}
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
            className="fixed inset-0 z-[90] flex items-center justify-center p-6 bg-[#130826]/82 backdrop-blur-md select-none touch-none"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-sm rounded-3xl border border-purple-300/25 bg-[#221341]/95 p-7 text-center text-white shadow-2xl space-y-5 pointer-events-auto"
            >
              <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
                {/* Circular Bank-Themed Progress + Spinning Accent Ring */}
                <svg
                  viewBox="0 0 112 112"
                  className={`w-28 h-28 -rotate-90 ${
                    overlay.stage === 'verifying' ? 'animate-[spin_2.4s_linear_infinite]' : ''
                  }`}
                >
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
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

                {/* Center Bank Icon OR Emerald Verified Tick */}
                <div className="absolute inset-0 flex items-center justify-center">
                  {overlay.stage === 'success' ? (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                      className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_26px_rgba(16,185,129,0.65)]"
                    >
                      <Check className="w-9 h-9 stroke-[3]" />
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

              <div className="space-y-1.5">
                <div
                  className={`text-2xl font-black tabular-nums tracking-tight ${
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
                    : 'Please wait — screen locked during verification'}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
