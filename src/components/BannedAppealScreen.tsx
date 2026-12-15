import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Loader2,
  LogOut,
  Mail,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  submitUnbanRequest,
  subscribeOwnBanStatus,
  subscribeOwnUnbanRequests,
} from '../services/communityFirestore';
import { BanDetails, UnbanRequest } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';
import { VerifiedBadge } from './VerifiedBadge';

const MAX_SCREENSHOTS = 5;

async function compressProofScreenshot(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image file.`);
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to load "${file.name}".`));
      el.src = objectUrl;
    });

    const maxDim = 1024;
    let width = img.naturalWidth || img.width || 800;
    let height = img.naturalHeight || img.height || 600;
    if (width > maxDim || height > maxDim) {
      const scale = maxDim / Math.max(width, height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not process screenshot image.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let out = canvas.toDataURL('image/jpeg', 0.76);
    if (out.length > 155_000) {
      out = canvas.toDataURL('image/jpeg', 0.58);
    }
    if (out.length > 155_000) {
      const smallerCanvas = document.createElement('canvas');
      smallerCanvas.width = Math.max(1, Math.round(width * 0.72));
      smallerCanvas.height = Math.max(1, Math.round(height * 0.72));
      const smallCtx = smallerCanvas.getContext('2d');
      if (smallCtx) {
        smallCtx.fillStyle = '#FFFFFF';
        smallCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
        smallCtx.drawImage(img, 0, 0, smallerCanvas.width, smallerCanvas.height);
        out = smallerCanvas.toDataURL('image/jpeg', 0.62);
      }
    }

    if (out.length > 162_000) {
      throw new Error(
        `"${file.name}" is still too large after compression. Please pick a smaller screenshot.`
      );
    }
    return out;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface BannedAppealScreenProps {
  uid: string;
  email: string;
  displayName?: string | null;
  banDetails: BanDetails;
  onLogout: () => Promise<void>;
  onBanLifted: () => Promise<void> | void;
}

const BAN_TERMS_SECTIONS = [
  {
    number: '01',
    title: 'Zero-Abuse & Respectful Conduct',
    detail:
      'BeepBoop strictly prohibits profanity, slurs, harassment, threats, or abusive behavior in group text chats, media attachments, and live voice rooms.',
  },
  {
    number: '02',
    title: 'Account & Community Integrity',
    detail:
      'Attempting to bypass mutes, spam the room, impersonate verified members or the Founder, or share harmful files violates community guidelines.',
  },
  {
    number: '03',
    title: 'How to Submit an Unban Appeal',
    detail:
      'Write a clear, honest explanation in the appeal box below and attach up to 5 proof screenshots (such as conversation context or clarification evidence).',
  },
  {
    number: '04',
    title: 'Founder Review & Final Decision',
    detail:
      'Every appeal goes straight to the Community Founder’s Requests page. Your account is unbanned ONLY if the Founder accepts your request; rejected appeals keep your account banned.',
  },
];

export const BannedAppealScreen: React.FC<BannedAppealScreenProps> = ({
  uid,
  email,
  displayName,
  banDetails,
  onLogout,
  onBanLifted,
}) => {
  const [requests, setRequests] = useState<UnbanRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [appealMessage, setAppealMessage] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!uid || !auth.currentUser) return;

    const unsubBan = subscribeOwnBanStatus(uid, (liveBan) => {
      if (!liveBan) {
        void onBanLifted();
      }
    });

    const unsubReqs = subscribeOwnUnbanRequests(uid, (list) => {
      setRequests(list);
      setLoadingRequests(false);
    });

    return () => {
      unsubBan();
      unsubReqs();
    };
  }, [uid, onBanLifted]);

  const pendingRequest = requests.find((r) => r.status === 'pending') || null;
  const latestRejected =
    !pendingRequest && requests[0]?.status === 'rejected' ? requests[0] : null;

  const handleSelectScreenshots = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) {
      inputEl.value = '';
      return;
    }

    const remaining = MAX_SCREENSHOTS - screenshots.length;
    if (remaining <= 0) {
      inputEl.value = '';
      setError(`You can attach up to ${MAX_SCREENSHOTS} proof screenshots maximum.`);
      return;
    }

    const toProcess = files.slice(0, remaining);
    setError(null);
    setProcessingImages(true);
    try {
      const compressed: string[] = [];
      for (const file of toProcess) {
        const dataUrl = await compressProofScreenshot(file);
        compressed.push(dataUrl);
      }
      setScreenshots((prev) => [...prev, ...compressed].slice(0, MAX_SCREENSHOTS));
      if (files.length > remaining) {
        setError(
          `Only ${remaining} more screenshot${remaining === 1 ? '' : 's'} could be added (limit ${MAX_SCREENSHOTS}).`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not attach selected screenshot(s).'
      );
    } finally {
      inputEl.value = '';
      setProcessingImages(false);
    }
  };

  const handleRemoveScreenshot = (idx: number) => {
    setScreenshots((prev) => prev.filter((_, i) => i !== idx));
    setError(null);
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || pendingRequest) return;
    setError(null);
    setSuccessNotice(null);

    const trimmed = appealMessage.trim();
    if (trimmed.length < 10) {
      setError('Please write at least 10 characters explaining your unban appeal.');
      return;
    }

    setSubmitting(true);
    try {
      const applicantName =
        banDetails.memberName ||
        displayName ||
        email.split('@')[0] ||
        'Member';

      await submitUnbanRequest({
        uid,
        applicantName,
        applicantEmail: email,
        banReason: banDetails.reason,
        message: trimmed,
        screenshots,
      });

      setAppealMessage('');
      setScreenshots([]);
      setSuccessNotice(
        'Your unban request has been sent to the Community Founder’s Requests page.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send your unban request right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const suspendedDateText = banDetails.bannedAt
    ? new Date(banDetails.bannedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Active Suspension';

  return (
    <div className="min-h-screen w-screen bg-gradient-to-br from-[#E4D8FA] via-[#DDD0F4] to-[#D1C0F0] dark:from-[#1E1137] dark:via-[#190E30] dark:to-[#130A25] text-[#210F3F] dark:text-white overflow-y-auto px-4 sm:px-6 py-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-4xl mx-auto rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB]/95 dark:bg-[#241640]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
      >
        {/* Top Bar with Account Identity & Direct Log Out */}
        <header className="px-5 sm:px-7 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#2D1D50] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BeepBoopIcon
              size={36}
              variant="plain"
              className="text-purple-700 dark:text-purple-300 shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg font-semibold text-[#210F3F] dark:text-white">
                  BeepBoop
                </span>
                <VerifiedBadge size={16} />
              </div>
              <p className="text-xs font-medium text-red-700 dark:text-red-300 truncate">
                Account Suspended · Appeal Center
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white/60 dark:bg-[#1C1034] text-xs font-medium text-[#210F3F] dark:text-purple-100 max-w-[230px]">
              <Mail className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
              <span className="truncate">{email}</span>
            </div>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogoutClick()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/12 hover:bg-red-500/22 text-red-700 dark:text-red-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{loggingOut ? 'Logging out…' : 'Log Out'}</span>
            </button>
          </div>
        </header>

        {/* Ban Status Banner */}
        <section className="px-5 sm:px-7 py-5 border-b border-red-500/25 bg-red-500/10 dark:bg-red-500/12">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <Ban className="w-6 h-6" />
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-red-900 dark:text-red-100">
                  Your Account Has Been Banned
                </h1>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-300 tabular-nums">
                  {suspendedDateText}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-red-900/90 dark:text-red-100/90 leading-relaxed">
                {banDetails.reason}
              </p>

              <p className="text-xs text-[#3C1E6D] dark:text-purple-200/85 leading-relaxed pt-1">
                Signing back in with <strong className="font-semibold">{email}</strong> keeps you on this restricted suspension screen. Access is restored <strong className="font-semibold">only if the Community Founder accepts your unban request</strong>; rejected appeals remain suspended.
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Content: Terms & Conditions + Unban Request Form */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-6">
          {/* Left Column: Full Terms & Conditions & How Appeals Work */}
          <section
            aria-label="Terms and Conditions & Unban Policy"
            className="rounded-2xl border border-purple-400/30 dark:border-purple-300/18 bg-[#DFD2F7]/75 dark:bg-[#2C1C4D]/80 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-purple-400/25 dark:border-purple-300/15">
              <span className="w-9 h-9 rounded-xl bg-purple-700 text-white dark:bg-purple-500 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                  Terms, Conditions &amp; Appeal Process
                </h2>
                <p className="text-[11px] text-purple-800 dark:text-purple-300">
                  Review these rules before submitting your request
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              {BAN_TERMS_SECTIONS.map((sec) => (
                <div
                  key={sec.number}
                  className="p-3.5 rounded-xl border border-purple-400/25 dark:border-purple-300/15 bg-white/55 dark:bg-[#1E1238]/75 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-purple-700 dark:text-purple-300 tabular-nums">
                      {sec.number}
                    </span>
                    <h3 className="text-xs font-semibold text-[#210F3F] dark:text-white">
                      {sec.title}
                    </h3>
                  </div>
                  <p className="text-[11px] text-[#3F246E] dark:text-purple-200/85 leading-relaxed">
                    {sec.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-start gap-2 text-[11px] text-[#442874] dark:text-purple-200/80">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Need to switch to a different account? Use the <strong>Log Out</strong> button at the top anytime.
              </span>
            </div>
          </section>

          {/* Right Column: Live Appeal Status & Request Composer */}
          <section
            aria-label="Submit Unban Request"
            className="rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-white/65 dark:bg-[#1E1238]/85 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-purple-400/25 dark:border-purple-300/15">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-purple-700 text-white dark:bg-purple-500 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                    Request an Unban Review
                  </h2>
                  <p className="text-[11px] text-purple-800 dark:text-purple-300">
                    Sent directly to the Community Founder’s Requests page
                  </p>
                </div>
              </div>
            </div>

            {loadingRequests ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-purple-700 dark:text-purple-300">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Checking your appeal status…</span>
              </div>
            ) : pendingRequest ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/12 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                      <Clock className="w-4 h-4" />
                      <span>Unban Request Pending Review</span>
                    </span>
                    <span className="text-[11px] text-amber-800/85 dark:text-amber-200/80 tabular-nums">
                      {new Date(pendingRequest.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-amber-950/85 dark:text-amber-100/85 leading-relaxed">
                    Your appeal has been delivered to the Community Founder. You will remain banned unless the Founder clicks <strong>Accept</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-[#EFE9FC]/80 dark:bg-[#281948] space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-300">
                    Submitted Appeal Message
                  </div>
                  <p className="text-xs text-[#210F3F] dark:text-purple-100 leading-relaxed whitespace-pre-wrap break-words">
                    {pendingRequest.message}
                  </p>

                  {pendingRequest.screenshots.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-purple-400/20 dark:border-purple-300/15">
                      <div className="text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                        Attached Proof Screenshots ({pendingRequest.screenshots.length} / {MAX_SCREENSHOTS})
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {pendingRequest.screenshots.map((src, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPreviewSrc(src)}
                            className="aspect-square rounded-xl overflow-hidden border border-purple-400/40 dark:border-purple-300/25 hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            {src ? (
                              <img
                                src={src}
                                alt={`Appeal proof ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            ) : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitAppeal} className="space-y-4">
                {latestRejected && (
                  <div className="p-3.5 rounded-2xl border border-red-500/35 bg-red-500/12 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-200">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Previous Unban Request Rejected</span>
                      </span>
                      <span className="text-[11px] text-red-700/85 dark:text-red-200/80 tabular-nums">
                        {new Date(latestRejected.resolvedAt || latestRejected.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-red-900/85 dark:text-red-100/85 leading-relaxed">
                      Because your previous request was rejected, your ban remains active. You may submit a new appeal below with clearer explanation or proof screenshots.
                    </p>
                  </div>
                )}

                {successNotice && (
                  <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successNotice}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="beepboop-unban-message"
                      className="block text-xs font-semibold text-[#210F3F] dark:text-purple-100"
                    >
                      Your Appeal Message
                    </label>
                    <span className="text-[11px] font-mono text-purple-700 dark:text-purple-300 tabular-nums">
                      {appealMessage.trim().length} / 1500
                    </span>
                  </div>
                  <textarea
                    id="beepboop-unban-message"
                    rows={4}
                    maxLength={1500}
                    required
                    value={appealMessage}
                    onChange={(e) => {
                      setAppealMessage(e.target.value);
                      setError(null);
                    }}
                    placeholder="Explain clearly why your account should be unbanned, what happened, and any context for the Founder…"
                    className="w-full rounded-xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F4EEFD] dark:bg-[#271847] px-3.5 py-2.5 text-xs sm:text-sm text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-200/50 outline-none focus:border-purple-500 resize-y min-h-[110px]"
                  />
                </div>

                {/* Proof Screenshots Uploader (Total 5 max) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#210F3F] dark:text-purple-100">
                        Proof Screenshots (Optional)
                      </div>
                      <div className="text-[11px] text-[#442874] dark:text-purple-200/75">
                        Add up to {MAX_SCREENSHOTS} screenshots showing context or proof.
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-800 dark:text-purple-200 text-[11px] font-semibold tabular-nums">
                      {screenshots.length} / {MAX_SCREENSHOTS}
                    </span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleSelectScreenshots(e)}
                    className="hidden"
                  />

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {screenshots.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square rounded-xl overflow-hidden border border-purple-400/45 dark:border-purple-300/25 bg-[#DFD2F7] dark:bg-[#2B1B4B] group"
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewSrc(src)}
                          className="w-full h-full cursor-pointer"
                          aria-label={`Preview proof screenshot ${idx + 1}`}
                        >
                          {src ? (
                            <img
                              src={src}
                              alt={`Proof screenshot ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveScreenshot(idx)}
                          aria-label={`Remove screenshot ${idx + 1}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#140B27]/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {screenshots.length < MAX_SCREENSHOTS && (
                      <button
                        type="button"
                        disabled={processingImages || submitting}
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-purple-500/45 dark:border-purple-300/30 bg-[#EFE9FC] dark:bg-[#281948] hover:border-purple-600 dark:hover:border-purple-300/60 hover:bg-[#E4D9FA] dark:hover:bg-[#312056] flex flex-col items-center justify-center gap-1 p-2 text-center transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {processingImages ? (
                          <Loader2 className="w-4 h-4 text-purple-700 dark:text-purple-300 animate-spin" />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-purple-700 dark:text-purple-300" />
                        )}
                        <span className="text-[10px] font-semibold text-purple-800 dark:text-purple-200 leading-tight">
                          {processingImages ? 'Adding…' : 'Add Photo'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl border border-red-500/35 bg-red-500/12 text-xs text-red-700 dark:text-red-200 flex items-start gap-2">
                    <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={() => void handleLogoutClick()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-purple-400/35 dark:border-purple-300/20 text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/35 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Log Out of Email</span>
                  </button>

                  <button
                    type="submit"
                    disabled={submitting || processingImages || appealMessage.trim().length < 10}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white disabled:opacity-45 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending Appeal…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send Unban Request</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </motion.div>

      {/* Lightbox Preview for Attached Screenshots */}
      <AnimatePresence>
        {previewSrc && (
          <div
            onClick={() => setPreviewSrc(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E071C]/88 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl max-h-[88vh] rounded-2xl overflow-hidden border border-purple-300/25 bg-[#1B1033] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewSrc(null)}
                aria-label="Close screenshot preview"
                className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={previewSrc}
                alt="Proof screenshot preview"
                className="max-w-full max-h-[85vh] object-contain"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <PoweredByEcoFooter className="mt-4" />
    </div>
  );
};
