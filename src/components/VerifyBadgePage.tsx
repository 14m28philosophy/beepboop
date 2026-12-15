import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { MemberPaymentProfile, MemberProfile } from '../types/chat';
import {
  activatePaidVerificationSubscription,
  fetchOwnPaymentMethod,
  syncPaidVerificationSubscription,
} from '../services/communityFirestore';
import { VerifiedBadge } from './VerifiedBadge';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

export const PENDING_VERIFY_SUB_STORAGE_KEY = 'beepboop_pending_verify_sub_v1';

interface VerifyBadgePageProps {
  member: MemberProfile;
  getIdToken: () => Promise<string | null>;
  onMemberUpdated: (updated: MemberProfile) => void;
  onOpenPaymentSetup: () => void;
  onOpenPersonalAi: () => void;
  onBackToChat: () => void;
}

const FEATURES = [
  'ONLINE E-CARD — GET A VERIFIED BADGE NEXT TO YOUR USERNAME',
  'PERSONAL CHATBOT WITH 2000+ CHATS PER MONTH',
  'UNLOCK COMMUNITY CHATBOT ACCESS',
  'SPECIAL PREMIUM BENEFITS & EXCLUSIVE FEATURES',
];

function formatDateLabel(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '—';
  try {
    return new Date(ms).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

async function ensureCashfreeSdkLoaded(): Promise<Window['Cashfree'] | undefined> {
  if (typeof window === 'undefined') return undefined;
  if (typeof window.Cashfree === 'function') return window.Cashfree;

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="sdk.cashfree.com/js/v3/cashfree.js"]'
    );
    const timer = window.setTimeout(() => resolve(window.Cashfree), 3500);
    const finish = () => {
      window.clearTimeout(timer);
      resolve(window.Cashfree);
    };

    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener('error', finish, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
  });
}

export const VerifyBadgePage: React.FC<VerifyBadgePageProps> = ({
  member,
  getIdToken,
  onMemberUpdated,
  onOpenPaymentSetup,
  onOpenPersonalAi,
  onBackToChat,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [paymentProfile, setPaymentProfile] = useState<MemberPaymentProfile | null>(null);
  const [loadingPaymentProfile, setLoadingPaymentProfile] = useState(true);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionInfo, setActionInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingStatus, setSyncingStatus] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [pendingAuthUrl, setPendingAuthUrl] = useState<string>('');
  const [pendingSubId, setPendingSubId] = useState<string>(() => {
    try {
      return localStorage.getItem(PENDING_VERIFY_SUB_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const isPaidActive = Boolean(member.subscriptionVerified && member.subscriptionStatus === 'ACTIVE');
  const isCancelledGrace = Boolean(
    member.subscriptionVerified &&
      member.subscriptionStatus === 'CANCELLED' &&
      member.subscriptionNextChargeAtMs &&
      Date.now() < member.subscriptionNextChargeAtMs
  );
  const hasPaidVerifyBadge = isPaidActive || isCancelledGrace;
  const appliedUsername = (member.fullName || 'BeepBoop Member').trim();

  useEffect(() => {
    let active = true;
    setLoadingPaymentProfile(true);
    fetchOwnPaymentMethod(member.id)
      .then((profile) => {
        if (!active) return;
        setPaymentProfile(profile);
      })
      .catch(() => {
        if (!active) return;
        setPaymentProfile(null);
      })
      .finally(() => {
        if (active) setLoadingPaymentProfile(false);
      });
    return () => {
      active = false;
    };
  }, [member.id, member.paymentConfigured, member.paymentIntegrityHash]);

  const verifySubscriptionById = useCallback(
    async (subId: string, opts?: { quiet?: boolean }) => {
      if (!subId) return;
      setSyncingStatus(true);
      if (!opts?.quiet) setActionError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          throw new Error('Authentication expired. Please sign in again.');
        }

        const res = await fetch('/api/subscriptions/cashfree/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ subscriptionId: subId }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          subscriptionId?: string;
          subscriptionStatus?: MemberProfile['subscriptionStatus'];
          isVerifiedActive?: boolean;
          pending?: boolean;
          shouldRevokeBadge?: boolean;
          nextChargeAtMs?: number;
          lastChargedAtMs?: number;
          failureReason?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || 'Unable to verify Cashfree autopay status.');
        }

        if (data.isVerifiedActive && data.subscriptionStatus === 'ACTIVE') {
          try {
            localStorage.removeItem(PENDING_VERIFY_SUB_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
          setPendingSubId('');
          setPendingAuthUrl('');
          const updated = await activatePaidVerificationSubscription({
            member,
            subscriptionId: data.subscriptionId || subId,
            nextChargeAtMs: data.nextChargeAtMs || Date.now() + 30 * 24 * 60 * 60 * 1000,
            lastChargedAtMs: data.lastChargedAtMs || Date.now(),
          });
          onMemberUpdated(updated);
          setActionInfo(
            'Your ₹99/month autopay is active and your BeepBoop Verify Badge E-Card is now live!'
          );
          return;
        }

        if (data.pending && data.subscriptionStatus === 'INITIALIZED') {
          setActionInfo(
            'Your Cashfree ₹99/month autopay mandate is awaiting bank/UPI confirmation. Click "Verify Mandate Status" right after completing authorization.'
          );
          return;
        }

        if (data.shouldRevokeBadge || data.subscriptionStatus === 'CANCELLED') {
          try {
            localStorage.removeItem(PENDING_VERIFY_SUB_STORAGE_KEY);
          } catch {
            // Ignore
          }
          setPendingSubId('');
          const hasTrackedPaidSub = Boolean(
            member.subscriptionVerified ||
              member.subscriptionStatus === 'ACTIVE' ||
              member.subscriptionStatus === 'CANCELLED'
          );

          if (data.subscriptionStatus === 'CANCELLED' && data.isVerifiedActive && !hasTrackedPaidSub) {
            const activated = await activatePaidVerificationSubscription({
              member,
              subscriptionId: data.subscriptionId || subId,
              nextChargeAtMs: data.nextChargeAtMs || Date.now() + 30 * 24 * 60 * 60 * 1000,
              lastChargedAtMs: data.lastChargedAtMs || Date.now(),
            });
            const synced = await syncPaidVerificationSubscription({
              member: activated,
              subscriptionId: activated.subscriptionId || subId,
              subscriptionStatus: 'CANCELLED',
              isVerifiedActive: true,
              nextChargeAtMs: activated.subscriptionNextChargeAtMs || data.nextChargeAtMs || 0,
              lastChargedAtMs: activated.subscriptionLastChargedAtMs || data.lastChargedAtMs || 0,
            });
            onMemberUpdated(synced);
            setActionInfo(
              `Autopay is cancelled for future months. Your Verify Badge remains active through ${formatDateLabel(
                synced.subscriptionNextChargeAtMs
              )} (your paid month) and will auto-remove afterwards.`
            );
            return;
          }

          if (!hasTrackedPaidSub && !data.isVerifiedActive) {
            setActionError(
              data.failureReason ||
                'Autopay could not be confirmed or has expired, so the paid Verify Badge is inactive.'
            );
            return;
          }

          const synced = await syncPaidVerificationSubscription({
            member,
            subscriptionId: data.subscriptionId || subId,
            subscriptionStatus: data.subscriptionStatus || 'EXPIRED',
            isVerifiedActive: Boolean(data.isVerifiedActive),
            nextChargeAtMs: data.nextChargeAtMs || 0,
            lastChargedAtMs: data.lastChargedAtMs || 0,
            failureReason: data.failureReason,
          });
          onMemberUpdated(synced);
          if (data.isVerifiedActive && data.subscriptionStatus === 'CANCELLED') {
            setActionInfo(
              `Autopay is cancelled for future months. Your Verify Badge remains active through ${formatDateLabel(
                synced.subscriptionNextChargeAtMs
              )} (your paid month) and will auto-remove afterwards.`
            );
          } else {
            setActionError(
              data.failureReason ||
                'Autopay could not be confirmed or has expired, so the paid Verify Badge is inactive.'
            );
          }
        }
      } catch (err) {
        if (!opts?.quiet) {
          setActionError(
            err instanceof Error
              ? err.message
              : 'Unable to check Cashfree autopay status right now.'
          );
        }
      } finally {
        setSyncingStatus(false);
      }
    },
    [getIdToken, member, onMemberUpdated]
  );

  // Check if user returned from Cashfree authorization URL with ?verify_sub_id=...
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const returnSubId = params.get('verify_sub_id');
      if (returnSubId && /^BB_SUB_[A-Za-z0-9_-]{4,70}$/.test(returnSubId)) {
        setPendingSubId(returnSubId);
        void verifySubscriptionById(returnSubId);
        params.delete('verify_sub_id');
        const nextUrl = `${window.location.pathname}${
          params.toString() ? `?${params.toString()}` : ''
        }${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore query parse issues
    }
  }, [verifySubscriptionById]);

  const handleStartCashfreeAutopay = async () => {
    setActionError(null);
    setActionInfo(null);

    setSubmitting(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error('Authentication expired. Please sign in again.');
      }

      const createRes = await fetch('/api/subscriptions/cashfree/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          customerName: paymentProfile?.accountHolderName || member.fullName || 'BeepBoop Member',
          customerEmail: member.email || '',
          upiId: paymentProfile?.upiId || '',
          returnUrl: `${window.location.origin}${window.location.pathname}`,
        }),
      });

      const createData = (await createRes.json().catch(() => ({}))) as {
        ok?: boolean;
        subscriptionId?: string;
        subsSessionId?: string;
        authUrl?: string;
        mode?: 'sandbox' | 'production';
        gatewayUnconfigured?: boolean;
        error?: string;
      };

      if (!createRes.ok || !createData.subscriptionId) {
        throw new Error(
          createData.error || 'Unable to start Cashfree ₹99/month autopay subscription.'
        );
      }

      const subId = createData.subscriptionId;
      setPendingSubId(subId);
      try {
        localStorage.setItem(PENDING_VERIFY_SUB_STORAGE_KEY, subId);
      } catch {
        // Ignore storage error
      }

      if (createData.authUrl) {
        setPendingAuthUrl(createData.authUrl);
      }

      const cfFactory = await ensureCashfreeSdkLoaded();
      let launchedCheckout = false;
      const isEmbedded = (() => {
        try {
          return window.top !== window;
        } catch {
          return true;
        }
      })();

      if (typeof cfFactory === 'function' && createData.subsSessionId) {
        const cashfree = cfFactory({
          mode: createData.mode === 'production' ? 'production' : 'sandbox',
        });
        if (typeof cashfree.subscriptionsCheckout === 'function') {
          launchedCheckout = true;
          const result = await cashfree.subscriptionsCheckout({
            subsSessionId: createData.subsSessionId,
            redirectTarget: isEmbedded ? '_blank' : '_self',
          });
          if (result?.error?.message) {
            setActionError(result.error.message);
          } else if (isEmbedded) {
            setActionInfo(
              'Cashfree ₹99/month autopay opened. Complete authorization there and click "Verify Mandate Status" if it does not sync automatically.'
            );
          }
          await verifySubscriptionById(subId, { quiet: true });
          return;
        }
      }

      if (!launchedCheckout && createData.authUrl) {
        if (!isEmbedded) {
          try {
            window.location.assign(createData.authUrl);
            return;
          } catch {
            // Fall through to inline link
          }
        }
        setActionInfo(
          'Cashfree ₹99/month autopay is ready. Click "Open Cashfree ₹99/mo Mandate Page" below to complete payment.'
        );
      } else if (!launchedCheckout) {
        await verifySubscriptionById(subId);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to initialize ₹99/month Cashfree autopay right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * Direct 1-click action: Immediately sets up ₹99/month autopay & opens Cashfree Checkout directly.
   * No PIN modal, no banking KYC detour — user chooses UPI/GPay/PhonePe and enters PIN inside Cashfree.
   */
  const handleDirectPurchaseClick = async () => {
    if (submitting) return;
    setActionError(null);
    setActionInfo(null);
    setPendingAuthUrl('');
    await handleStartCashfreeAutopay();
  };

  const handleCancelAutopay = async () => {
    const subId = member.subscriptionId;
    if (!subId) return;
    setCancelling(true);
    setActionError(null);
    setActionInfo(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error('Authentication expired. Please sign in again.');
      }

      const res = await fetch('/api/subscriptions/cashfree/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ subscriptionId: subId }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        subscriptionStatus?: MemberProfile['subscriptionStatus'];
        isVerifiedActive?: boolean;
        nextChargeAtMs?: number;
        keepVerifiedUntilMs?: number;
        lastChargedAtMs?: number;
        stillVerifiedForPaidPeriod?: boolean;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Unable to cancel Cashfree autopay right now.');
      }

      const paidUntilMs =
        data.keepVerifiedUntilMs || data.nextChargeAtMs || member.subscriptionNextChargeAtMs || 0;
      const lastChargedMs = data.lastChargedAtMs || member.subscriptionLastChargedAtMs || Date.now();
      const hasPaidTimeLeft = paidUntilMs > Date.now() + 5000 && lastChargedMs > 0;

      const synced = await syncPaidVerificationSubscription({
        member,
        subscriptionId: subId,
        subscriptionStatus: hasPaidTimeLeft ? 'CANCELLED' : 'EXPIRED',
        isVerifiedActive: hasPaidTimeLeft,
        nextChargeAtMs: paidUntilMs,
        lastChargedAtMs: lastChargedMs,
        failureReason: hasPaidTimeLeft
          ? undefined
          : 'Your Cashfree autopay mandate was cancelled and your Verify Badge has been removed.',
      });
      onMemberUpdated(synced);
      setConfirmCancelOpen(false);
      setActionInfo(
        hasPaidTimeLeft
          ? `Autopay cancelled for future months. Your ₹99 for this month is non-refundable, so your Verify Badge stays active until ${formatDateLabel(
              synced.subscriptionNextChargeAtMs
            )}. Please also open your UPI app (GPay / PhonePe / Paytm) and stop the autopay mandate so the badge turns off automatically afterwards.`
          : 'Your ₹99/month autopay is cancelled. Please also confirm in your UPI app that autopay is stopped.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to cancel Cashfree autopay right now.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto bg-[#120522] text-white">
      {/* Top Navigation Bar */}
      <div className="sticky top-0 z-20 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 bg-[#1A0633]/92 backdrop-blur-md border-b border-[#f5d995]/20">
        <div className="flex items-center gap-3 min-w-0">
          {/* Boxless Arrow Back Button (No text, no box background) */}
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to chat"
            className="p-1.5 text-purple-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <VerifiedBadge variant="app" size={20} />
            <span className="text-sm font-bold tracking-tight text-[#f5d995] truncate">
              BeepBoop Verify Badge &amp; Online E-Card
            </span>
          </div>
        </div>

        <span className="text-[11px] font-bold uppercase tracking-wider text-[#f3d58e] shrink-0">
          {isPaidActive
            ? 'Autopay Active'
            : isCancelledGrace
              ? `Valid til ${formatDateLabel(member.subscriptionNextChargeAtMs)}`
              : '₹99 / month'}
        </span>
      </div>

      {/* Main Content Container */}
      <div className="w-full max-w-[1040px] mx-auto my-auto flex flex-col shadow-[0_0_70px_rgba(0,0,0,0.55)] bg-[#220642]">
        {hasPaidVerifyBadge ? (
          /* ================================================================
           * DEDICATED SUBSCRIBER VIEW ("Dusra Page"): Personalized Online E-Card
           * Shown automatically whenever the user has an active Verify Badge
           * ================================================================ */
          <section
            aria-label="Your Active Online E-Card & Verify Badge Management"
            className="relative isolate flex flex-col items-center gap-6 px-4 sm:px-10 py-8 sm:py-10 text-center"
            style={{
              background:
                'radial-gradient(ellipse at 50% 8%, rgba(139, 92, 246, 0.34) 0%, transparent 60%), linear-gradient(150deg, #3f0e71 0%, #240547 52%, #130226 100%)',
            }}
          >
            {/* Status / Error Alerts */}
            {(actionError || actionInfo) && (
              <div className="w-full max-w-[780px] space-y-2 text-left">
                {actionError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-rose-400/50 bg-rose-950/65 text-rose-100 text-xs">
                    <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span className="flex-1 leading-relaxed">{actionError}</span>
                    <button
                      type="button"
                      onClick={() => setActionError(null)}
                      aria-label="Dismiss error"
                      className="p-0.5 hover:bg-white/10 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {actionInfo && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-[#f5d995]/50 bg-[#2d0a55]/85 text-[#fff4d4] text-xs">
                    <Sparkles className="w-4 h-4 text-[#f5d995] shrink-0 mt-0.5" />
                    <span className="flex-1 leading-relaxed">{actionInfo}</span>
                    <button
                      type="button"
                      onClick={() => setActionInfo(null)}
                      aria-label="Dismiss notice"
                      className="p-0.5 hover:bg-white/10 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Header */}
            <div className="space-y-1.5 max-w-[680px]">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#f5d995]">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>
                  {isPaidActive
                    ? 'Verified Member · ₹99/Month Autopay Active'
                    : `Cancelled — Valid Through ${formatDateLabel(member.subscriptionNextChargeAtMs)}`}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Your Official BeepBoop Online E-Card
              </h1>
              <p className="text-xs sm:text-sm text-[#e4d4f7]/90">
                Your purple Verify Badge is active in the center of your card and right beside your
                applied name across BeepBoop.
              </p>
            </div>

            {/* Personalized Purple & Gold E-Card modeled on verify_card_hero.webp */}
            <div className="w-full max-w-[490px] mx-auto">
              <div
                className="relative w-full aspect-[1.586/1] rounded-[24px] p-5 sm:p-7 flex flex-col justify-between overflow-hidden border border-[#e8c77d]/70 shadow-[0_24px_65px_rgba(7,0,18,0.8)] select-none text-left"
                style={{
                  background:
                    'radial-gradient(circle at 50% 48%, rgba(168, 85, 247, 0.38) 0%, rgba(126, 34, 206, 0.14) 36%, transparent 66%), linear-gradient(135deg, #531496 0%, #310963 48%, #180334 100%)',
                }}
              >
                {/* Delicate Gold Hairline Frame + Circuitry Overlay */}
                <div className="pointer-events-none absolute inset-[8px] rounded-[17px] border border-[#f5d995]/20" />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 500 315"
                  fill="none"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
                >
                  <path
                    d="M0 78 H92 L120 106 H198 M302 106 H380 L414 72 H500 M0 232 H112 L146 198 H206 M294 198 H366 L404 236 H500"
                    stroke="#C084FC"
                    strokeWidth="1.2"
                  />
                  <circle cx="198" cy="106" r="3" fill="#F5D995" />
                  <circle cx="302" cy="106" r="3" fill="#F5D995" />
                  <circle cx="206" cy="198" r="3" fill="#F5D995" />
                  <circle cx="294" cy="198" r="3" fill="#F5D995" />
                  <circle
                    cx="250"
                    cy="157"
                    r="66"
                    stroke="#F5D995"
                    strokeOpacity="0.28"
                    strokeDasharray="4 5"
                  />
                </svg>

                {/* Top Row: B beepboop + Top-Right QR Emblem */}
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#f5d995]/40 flex items-center justify-center shadow-inner">
                      <VerifiedBadge variant="app" size={24} />
                    </div>
                    <div className="leading-tight">
                      <div className="text-base sm:text-lg font-black tracking-tight text-white">
                        beepboop
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#f5d995]">
                        Online E-Card
                      </div>
                    </div>
                  </div>

                  {/* Stylized QR / Card Security Square matching hero card artwork */}
                  <div className="flex flex-col items-end gap-1">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg border border-[#f5d995]/55 bg-[#230647]/80 p-1.5 grid grid-cols-3 gap-0.5 shadow-md">
                      <span className="bg-[#f5d995] rounded-[1px]" />
                      <span className="bg-[#f5d995]/40 rounded-[1px]" />
                      <span className="bg-[#f5d995] rounded-[1px]" />
                      <span className="bg-[#f5d995]/40 rounded-[1px]" />
                      <span className="bg-purple-300 rounded-[1px]" />
                      <span className="bg-[#f5d995]/70 rounded-[1px]" />
                      <span className="bg-[#f5d995] rounded-[1px]" />
                      <span className="bg-[#f5d995]/60 rounded-[1px]" />
                      <span className="bg-[#f5d995] rounded-[1px]" />
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-300">
                      {isPaidActive ? 'Active · ₹99/mo' : 'Grace Active'}
                    </span>
                  </div>
                </div>

                {/* Centerpiece: Glowing Purple BeepBoop Verify Badge in middle of card */}
                <div className="relative z-10 flex flex-col items-center justify-center my-auto">
                  <div className="relative flex items-center justify-center">
                    <div className="absolute w-24 h-24 rounded-full bg-purple-400/35 blur-xl" />
                    <div className="relative p-2.5 rounded-full bg-[#240649]/70 border border-[#f5d995]/45 shadow-[0_0_28px_rgba(192,132,252,0.45)]">
                      <VerifiedBadge variant="app" size={58} />
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Applied Username + Purple Verify Badge right beside Name */}
                <div className="relative z-10 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#d9c3ed]">
                      Cardholder Username
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 min-w-0">
                      <span className="text-base sm:text-xl font-black tracking-wide uppercase text-white truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                        {appliedUsername}
                      </span>
                      <VerifiedBadge variant="app" size={20} className="shrink-0" />
                    </div>
                  </div>

                  <div className="shrink-0 text-right leading-tight">
                    <div className="text-[10px] font-black tracking-widest uppercase text-[#f5d995]">
                      14M28
                    </div>
                    <div className="text-[9px] font-mono text-[#e4d4f7]/80">
                      {member.subscriptionNextChargeAtMs
                        ? `${isPaidActive ? 'Next:' : 'Valid:'} ${formatDateLabel(
                            member.subscriptionNextChargeAtMs
                          )}`
                        : '₹99 / month'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Badge Tier Explanation Strip (Purple Paid vs Founder Green Unlimited) */}
            <div className="w-full max-w-[780px] rounded-2xl border border-[#d9b66c]/35 bg-[#1b0536]/85 p-4 text-left space-y-2 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <VerifiedBadge variant="app" size={20} />
                  <span className="text-xs sm:text-sm font-bold text-[#f5d995]">
                    Purple Verify Badge (Online E-Card Subscriber)
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[#e4d4f7]">
                  <VerifiedBadge variant="verified" size={16} />
                  <span>Green Verify = Founder &amp; Founder-Approved Unlimited Bot</span>
                </div>
              </div>
              <p className="text-xs text-[#e4d4f7]/90 leading-relaxed m-0">
                Your <strong>Purple Verify Badge</strong> unlocks this Online E-Card and{' '}
                <strong>2,000+ @MrBot monthly chats</strong>. Note that the{' '}
                <strong>Green Verify Badge</strong> is strictly reserved for the Founder and
                Founder-approved verified members who hold unlimited @MrBot personal chat access.
              </p>
            </div>

            {/* Quick Action Bar */}
            <div className="w-full max-w-[780px] rounded-2xl border border-white/15 bg-[#190433]/80 px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-full overflow-hidden ${getAvatarColorClass(
                    member.avatarColor
                  )} border border-[#f5d995]/50 flex items-center justify-center font-bold text-sm shrink-0`}
                >
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getFirstLetter(member.fullName)
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white truncate">
                    <span className="truncate">{appliedUsername}</span>
                    <VerifiedBadge variant="app" size={16} />
                  </div>
                  <div className="text-[11px] text-[#e4d4f7] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#f5d995]" />
                      {isPaidActive
                        ? `Next ₹99 autopay: ${formatDateLabel(member.subscriptionNextChargeAtMs)}`
                        : `Active until: ${formatDateLabel(member.subscriptionNextChargeAtMs)}`}
                    </span>
                    {member.subscriptionId && (
                      <span className="font-mono opacity-80">ID: {member.subscriptionId}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenPersonalAi}
                  className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Open @MrBot Chat
                </button>
                <button
                  type="button"
                  disabled={syncingStatus}
                  onClick={() =>
                    member.subscriptionId && void verifySubscriptionById(member.subscriptionId)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/18 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingStatus ? 'animate-spin' : ''}`} />
                  <span>{syncingStatus ? 'Syncing…' : 'Sync Cashfree Status'}</span>
                </button>
              </div>
            </div>

            {/* Cancel Your Verify Badge + Clear Non-Refundable & UPI App Warning */}
            {isPaidActive ? (
              <div className="w-full max-w-[780px] space-y-4">
                <button
                  type="button"
                  onClick={() => setConfirmCancelOpen(true)}
                  className="w-full sm:w-auto px-7 py-3.5 rounded-2xl border border-rose-400/60 bg-rose-600/85 hover:bg-rose-600 text-white font-black text-sm tracking-wide shadow-lg cursor-pointer transition-colors"
                >
                  Cancel Your Verify Badge
                </button>

                <div className="rounded-2xl border border-amber-400/55 bg-amber-950/45 p-4 sm:p-5 text-left space-y-2.5 shadow-md">
                  <div className="flex items-center gap-2 text-amber-200 font-extrabold text-xs sm:text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Important Notice Before Cancelling Verify Badge</span>
                  </div>
                  <p className="text-xs text-amber-100/95 leading-relaxed m-0">
                    Agar aapne ek baar apply karke ₹99 pay kar diya hai aur abhi{' '}
                    <strong>Cancel Your Verify Badge</strong> karte hain, to aapke agle mahine ka
                    autopay cancel ho jayega — <strong>lekin is 1 mahine ka ₹99 paisa return /
                    refund nahi hoga</strong> (no refund for the current active month).
                  </p>
                  <div className="flex items-start gap-2 pt-1 text-xs text-amber-100/95 leading-relaxed">
                    <Smartphone className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>
                      Saath hi apni <strong>UPI application (Google Pay / PhonePe / Paytm / BHIM)</strong>{' '}
                      ke <strong>Autopay / Mandates</strong> section me jakar{' '}
                      <strong>Cashfree / BeepBoop ₹99/month autopay</strong> ko zaroor{' '}
                      <strong>Pause ya Stop</strong> kar dein — tab jaakar mahina khatam hone par
                      aapka Verify Badge automatically band ho jayega aur koi automatic charge
                      nahi katega.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-[780px] rounded-2xl border border-amber-300/45 bg-amber-950/40 p-5 space-y-3.5 text-left">
                <div className="text-sm font-bold text-amber-200">
                  Monthly Autopay Cancelled — Paid Month Remains Active
                </div>
                <p className="text-xs text-[#f5efff]/95 leading-relaxed m-0">
                  Because your ₹99 for the current active month is non-refundable, your Online
                  E-Card &amp; Purple Verify Badge remain active until{' '}
                  <strong>{formatDateLabel(member.subscriptionNextChargeAtMs)}</strong>. Make sure
                  you have also stopped/revoked the BeepBoop / Cashfree autopay mandate inside your{' '}
                  <strong>UPI app (GPay / PhonePe / Paytm / BHIM)</strong> so it deactivates
                  automatically after that date.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDirectPurchaseClick()}
                    className="inline-flex items-center justify-center gap-2 border border-[#fff0bd] rounded-[14px] px-6 py-3 bg-gradient-to-r from-[#fff0bd] via-[#f0d184] to-[#c8943f] text-[#2b1051] font-black text-sm shadow-[0_4px_0_#86551c] hover:brightness-105 cursor-pointer disabled:opacity-65"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {submitting
                        ? 'Connecting Cashfree Autopay…'
                        : 'RE-ACTIVATE ₹99 / MONTH AUTOPAY'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : (
          /* ================================================================
           * PURCHASE / MARKETING VIEW (Shown when user does not have an
           * active paid Verify Badge subscription yet)
           * ================================================================ */
          <>
            {/* Hero Card Artwork */}
            <section
              aria-label="Online E-Card Verified Badge showcase"
              className="w-full bg-[#190333] relative overflow-hidden"
            >
              {!heroImgFailed ? (
                <div className="w-full aspect-[1024/654] max-h-[540px] relative flex items-center justify-center bg-[#190333]">
                  <img
                    src="/assets/aistudio/1797090276825_0d6ba162.png"
                    alt="Get A Card — Verified Badge with Premium Benefits"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-contain object-center block"
                  />
                </div>
              ) : (
                <div className="w-full py-12 px-6 flex flex-col items-center justify-center text-center bg-gradient-to-br from-[#3B0D6B] via-[#26064F] to-[#150329] border-b border-[#e8c77d]/25">
                  <div className="w-56 h-36 rounded-2xl border border-[#e8c77d]/60 bg-gradient-to-br from-[#5B21B6] via-[#4C1D95] to-[#1E083D] shadow-2xl flex flex-col items-center justify-center gap-2">
                    <VerifiedBadge variant="app" size={44} />
                    <span className="text-xs font-extrabold tracking-widest uppercase text-[#f5d995]">
                      BeepBoop E-Card
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Benefits + Direct Cashfree Purchase Section */}
            <section
              className="relative isolate flex flex-col items-center justify-center gap-5 px-4 sm:px-10 py-8 sm:py-10 text-center"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 0%, rgba(116, 48, 189, 0.34) 0%, transparent 58%), linear-gradient(145deg, #4a137d 0%, #2c0758 52%, #190333 100%)',
              }}
            >
              {/* Status / Error Alerts */}
              {(actionError || actionInfo) && (
                <div className="w-full max-w-[900px] space-y-2 text-left">
                  {actionError && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-rose-400/50 bg-rose-950/60 text-rose-100 text-xs">
                      <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                      <span className="flex-1 leading-relaxed">{actionError}</span>
                      <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Dismiss error"
                        className="p-0.5 hover:bg-white/10 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  {actionInfo && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-[#f5d995]/50 bg-[#2d0a55]/85 text-[#fff4d4] text-xs">
                      <Sparkles className="w-4 h-4 text-[#f5d995] shrink-0 mt-0.5" />
                      <span className="flex-1 leading-relaxed">{actionInfo}</span>
                      <button
                        type="button"
                        onClick={() => setActionInfo(null)}
                        aria-label="Dismiss notice"
                        className="p-0.5 hover:bg-white/10 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Member Status Strip */}
              <div className="w-full max-w-[900px] rounded-2xl border border-[#e8c77d]/45 bg-[#1b0536]/80 px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-left shadow-lg">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-full overflow-hidden ${getAvatarColorClass(
                      member.avatarColor
                    )} border border-[#f5d995]/50 flex items-center justify-center font-bold text-sm shrink-0`}
                  >
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.fullName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getFirstLetter(member.fullName)
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold text-white truncate">
                        {appliedUsername}
                      </span>
                      {member.verified && <VerifiedBadge variant="verified" size={15} />}
                    </div>
                    <div className="text-[11px] text-[#e4d4f7] truncate">
                      {member.isFounder || member.isAdmin || member.verified
                        ? 'Green Verified by Founder · Unlimited @MrBot Personal Chat (No monthly limit)'
                        : 'Unverified for E-Card Badge · Apply with ₹99/month autopay below'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {member.verified && (
                    <button
                      type="button"
                      onClick={onOpenPersonalAi}
                      className="px-3 py-1.5 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Open @MrBot Chat
                    </button>
                  )}
                  {pendingSubId && (
                    <button
                      type="button"
                      disabled={syncingStatus}
                      onClick={() => void verifySubscriptionById(pendingSubId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f0d184] hover:bg-[#ffe7a8] text-[#2b1051] text-xs font-black transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingStatus ? 'animate-spin' : ''}`} />
                      <span>{syncingStatus ? 'Checking…' : 'Verify Mandate Status'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Luxury Purchase Card */}
              <div className="w-full max-w-[900px] border border-[#e8c77d] rounded-[24px] p-5 sm:p-9 relative bg-gradient-to-br from-white/10 via-white/5 to-[#160329]/45 shadow-[0_18px_55px_rgba(16,0,32,0.5)] backdrop-blur-md">
                <div className="pointer-events-none absolute inset-[7px] border border-[#f5d995]/15 rounded-[17px]" />

                <h1 className="m-0 mb-3 text-[#f5d995] text-2xl sm:text-4xl font-black leading-tight tracking-wide uppercase drop-shadow-[0_2px_3px_#21003c]">
                  YOUR LIFE YOUR CHOICE
                </h1>
                <h2 className="mx-auto mb-6 text-[#f3d58e] text-xs sm:text-lg font-extrabold leading-snug tracking-wide uppercase max-w-[680px]">
                  ONLINE E-CARD • GET A VERIFIED BADGE BY YOUR NAME
                </h2>

                {/* Center Badge Showcase */}
                <div className="mb-6 flex flex-col items-center gap-2">
                  <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl border border-[#f5d995]/35 bg-[#1b0536]/75 shadow-inner">
                    <VerifiedBadge variant="app" size={28} />
                    <span className="text-xs sm:text-sm font-bold text-[#f5efff]">
                      Purple Verify Badge on your E-Card &amp; next to "{appliedUsername}" (Green
                      Verify is strictly Founder-approved with unlimited @MrBot chat)
                    </span>
                  </div>
                </div>

                <ul className="w-full max-w-[760px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-left list-none p-0">
                  {FEATURES.map((item) => (
                    <li
                      key={item}
                      className="min-h-[64px] flex items-center text-xs sm:text-[15px] leading-snug p-3.5 text-[#f5efff] border border-[#d9b66c]/25 rounded-[14px] bg-gradient-to-br from-white/8 to-white/3"
                    >
                      <span className="shrink-0 grid place-items-center w-[27px] h-[27px] rounded-full text-[#2c1050] font-black mr-3 shadow-md bg-gradient-to-br from-[#fff0b9] to-[#d9ad59]">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Direct Cashfree Autopay Button OR Redirect to Banking Setup */}
                <div className="mt-7 space-y-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDirectPurchaseClick()}
                    className="inline-flex items-center justify-center gap-2.5 w-full sm:w-auto border border-[#fff0bd] rounded-[14px] px-6 sm:px-9 py-4 bg-gradient-to-r from-[#fff0bd] via-[#f0d184] to-[#c8943f] text-[#2b1051] font-black text-base sm:text-xl tracking-wide cursor-pointer shadow-[0_5px_0_#86551c,0_12px_25px_rgba(16,0,32,0.55),inset_0_1px_0_#fff] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0.5 transition-all disabled:opacity-70"
                  >
                    {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
                    <span>
                      {submitting
                        ? 'Connecting Cashfree Autopay…'
                        : 'JUST ₹99 / MONTH — PURCHASE NOW'}
                    </span>
                  </button>

                  {/* Direct Gateway Notice */}
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-purple-400/30 bg-purple-900/35 text-purple-100">
                      <CreditCard className="w-3.5 h-3.5 text-[#f5d995]" />
                      <span>
                        Direct Cashfree Checkout · Choose PhonePe, Google Pay, Paytm, or UPI on gateway
                      </span>
                    </div>
                  </div>

                  {pendingAuthUrl && (
                    <div className="max-w-md mx-auto p-3.5 rounded-xl border border-[#f5d995]/50 bg-[#190333] space-y-2">
                      <a
                        href={pendingAuthUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full text-center py-2.5 rounded-xl bg-gradient-to-b from-[#ffe7a8] to-[#d5a84d] text-[#2b1051] font-black text-sm shadow-md"
                      >
                        Open Cashfree ₹99/mo Mandate Page →
                      </a>
                      {pendingSubId && (
                        <button
                          type="button"
                          disabled={syncingStatus}
                          onClick={() => void verifySubscriptionById(pendingSubId)}
                          className="w-full py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/18 text-white font-bold text-xs cursor-pointer"
                        >
                          {syncingStatus ? 'Verifying…' : 'I Completed Payment — Verify Mandate'}
                        </button>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-[#e4d4f7]/90 max-w-xl mx-auto leading-relaxed">
                    Clicking above launches your connected <strong>Cashfree ₹99/month Autopay</strong>{' '}
                    checkout directly (or redirects to Banking Setup if details are not saved yet).
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        <div className="w-full max-w-[900px] mx-auto flex items-center justify-center gap-2.5 text-[#d9c3ed] text-[11px] tracking-[1.4px] uppercase opacity-80 pt-5 pb-2">
          <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#d9b66c]/55" />
          <span>A premium experience by beepboop</span>
          <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#d9b66c]/55" />
        </div>

        <PoweredByEcoFooter tone="on-dark" className="pb-2" />
      </div>

      {/* Cancel Confirmation Modal */}
      {confirmCancelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !cancelling && setConfirmCancelOpen(false)}
          className="fixed inset-0 z-50 bg-[#090014]/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-[20px] bg-[#2d0a55] border border-rose-400/55 p-6 shadow-2xl space-y-4 text-left"
          >
            <div className="flex items-center gap-2 text-rose-200">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <h3 className="text-lg font-black text-white m-0">Cancel Your Verify Badge?</h3>
            </div>
            <div className="space-y-2.5 text-xs text-purple-100/95 leading-relaxed">
              <p className="m-0">
                Cancelling now stops future monthly ₹99 deductions through Cashfree. However,{' '}
                <strong>
                  once applied and paid, the current month&apos;s ₹99 fee will NOT be refunded (ek
                  mahine ka paisa return nahi hoga)
                </strong>
                . Your card stays valid until{' '}
                <strong>{formatDateLabel(member.subscriptionNextChargeAtMs)}</strong>.
              </p>
              <p className="m-0 p-3 rounded-xl border border-amber-400/45 bg-amber-950/45 text-amber-100">
                <strong>UPI App Step:</strong> Please also open your UPI app (Google Pay / PhonePe /
                Paytm / BHIM) → <strong>Autopay / Mandates</strong> and{' '}
                <strong>Stop / Revoke</strong> the Cashfree / BeepBoop ₹99 mandate so that your Verify
                Badge turns off automatically cleanly without any pending mandate.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setConfirmCancelOpen(false)}
                className="px-4 py-2 rounded-xl border border-white/25 bg-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                Keep Verify Badge
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleCancelAutopay()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {cancelling ? 'Cancelling…' : 'Confirm Cancel Verify Badge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
