import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  IndianRupee,
  Loader2,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { MemberProfile, PaymentMetadata } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

import {
  fetchOwnPaymentMethod,
} from '../services/communityFirestore';

export interface PaymentSenderConfirmation {
  accountHolderName: string;
  upiId: string;
  bankName: string;
}

interface CommunityPaymentPageProps {
  members: MemberProfile[];
  currentMember: MemberProfile;
  onSendPayment: (
    payment: PaymentMetadata,
    recipients: MemberProfile[],
    confirmation: PaymentSenderConfirmation
  ) => Promise<void> | void;
  onOpenPaymentSetup: () => void;
  onBackToChat: () => void;
}

type PaymentPopupState =
  | { kind: 'setup_required' }
  | { kind: 'no_eligible_members' }
  | {
      kind: 'confirm_payment';
      payment: PaymentMetadata;
      recipients: MemberProfile[];
    }
  | null;

export const CommunityPaymentPage: React.FC<CommunityPaymentPageProps> = ({
  members,
  currentMember,
  onSendPayment,
  onOpenPaymentSetup,
  onBackToChat,
}) => {
  const [showMembersList, setShowMembersList] = useState(false);
  const [payAllMembers, setPayAllMembers] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState<MemberProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [popup, setPopup] = useState<PaymentPopupState>(null);
  const [isSending, setIsSending] = useState(false);
  const [confirmHolderName, setConfirmHolderName] = useState('');
  const [confirmUpiId, setConfirmUpiId] = useState('');
  const [confirmBankName, setConfirmBankName] = useState('');
  const [loadingVaultForConfirm, setLoadingVaultForConfirm] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Only show members who have saved & configured their Payment Method (UPI IDs are NEVER exposed)
  const paymentReadyMembers = members.filter(
    (m) => m.id !== currentMember.id && Boolean(m.paymentConfigured)
  );
  const filteredMembers = paymentReadyMembers.filter(
    (m) =>
      !searchQuery.trim() ||
      m.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.roleTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const hasSelectedTarget = payAllMembers || Boolean(selectedRecipient);

  const handleOpenMembersDirectory = () => {
    if (paymentReadyMembers.length === 0) {
      setPopup({ kind: 'no_eligible_members' });
      return;
    }
    setShowMembersList(true);
  };

  const handleSelectMemberForPay = (member: MemberProfile) => {
    setPayAllMembers(false);
    setSelectedRecipient(member);
    setShowMembersList(false);
    setSearchQuery('');
  };

  const handleSelectAllMembersForPay = () => {
    if (paymentReadyMembers.length === 0) {
      setPopup({ kind: 'no_eligible_members' });
      return;
    }
    setSelectedRecipient(null);
    setPayAllMembers(true);
    setShowMembersList(false);
    setSearchQuery('');
  };

  const parsedAmount = parseFloat(paymentAmount);
  const isAmountValid = !Number.isNaN(parsedAmount) && parsedAmount > 0;
  const effectiveTotalAmount = payAllMembers
    ? Math.round(parsedAmount * paymentReadyMembers.length * 100) / 100
    : Math.round(parsedAmount * 100) / 100;

  const prepareConfirmModal = (
    nextPopup: Extract<PaymentPopupState, { kind: 'confirm_payment' }>
  ) => {
    setPaymentError(null);
    setPopup(nextPopup);
    setLoadingVaultForConfirm(true);
    void fetchOwnPaymentMethod(currentMember.id)
      .then((vault) => {
        if (vault) {
          setConfirmHolderName(vault.accountHolderName || '');
          setConfirmUpiId(vault.upiId || '');
          setConfirmBankName(vault.bankName || '');
        } else {
          setConfirmHolderName('');
          setConfirmUpiId('');
          setConfirmBankName('');
        }
      })
      .catch(() => {
        setConfirmHolderName('');
        setConfirmUpiId('');
        setConfirmBankName('');
      })
      .finally(() => {
        setLoadingVaultForConfirm(false);
      });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAmountValid) return;

    if (!currentMember.paymentConfigured) {
      setPaymentError(null);
      setPopup({ kind: 'setup_required' });
      return;
    }

    if (payAllMembers) {
      if (paymentReadyMembers.length === 0) {
        setPaymentError(null);
        setPopup({ kind: 'no_eligible_members' });
        return;
      }
      const perMember = Math.round(parsedAmount * 100) / 100;
      const total = Math.round(perMember * paymentReadyMembers.length * 100) / 100;
      prepareConfirmModal({
        kind: 'confirm_payment',
        recipients: paymentReadyMembers,
        payment: {
          amount: total,
          currency: 'INR',
          note: paymentNote.trim() || undefined,
          recipientName: 'All Members',
          isAllMembers: true,
          recipientCount: paymentReadyMembers.length,
          amountPerMember: perMember,
        },
      });
      return;
    }

    if (!selectedRecipient) return;

    prepareConfirmModal({
      kind: 'confirm_payment',
      recipients: [selectedRecipient],
      payment: {
        amount: Math.round(parsedAmount * 100) / 100,
        currency: 'INR',
        note: paymentNote.trim() || undefined,
        recipientId: selectedRecipient.id,
        recipientName: selectedRecipient.fullName,
        recipientAvatarColor: selectedRecipient.avatarColor,
        recipientRoleTitle: selectedRecipient.roleTitle,
        isAllMembers: false,
        recipientCount: 1,
        amountPerMember: Math.round(parsedAmount * 100) / 100,
      },
    });
  };

  const handleAcceptPopup = async () => {
    if (!popup) return;
    if (popup.kind === 'setup_required') {
      setPopup(null);
      onOpenPaymentSetup();
      return;
    }
    if (popup.kind === 'no_eligible_members') {
      setPopup(null);
      if (!currentMember.paymentConfigured) {
        onOpenPaymentSetup();
      }
      return;
    }
    if (popup.kind === 'confirm_payment') {
      setPaymentError(null);
      setIsSending(true);
      try {
        await onSendPayment(popup.payment, popup.recipients, {
          accountHolderName: confirmHolderName,
          upiId: confirmUpiId,
          bankName: confirmBankName,
        });
        setPopup(null);
        onBackToChat();
      } catch (err) {
        setPaymentError(
          err instanceof Error && err.message
            ? err.message
            : 'Payment Failed: Details Mismatch'
        );
      } finally {
        setIsSending(false);
      }
    }
  };

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-y-auto p-4 sm:p-8">
      <div className="max-w-3xl mx-auto w-full flex-1 flex flex-col space-y-6">
        {/* Full-Page Header */}
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-purple-400/20 dark:border-purple-300/15">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={showMembersList ? () => setShowMembersList(false) : onBackToChat}
              aria-label={showMembersList ? 'Back to payment form' : 'Back to chat'}
              className="p-2.5 rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-sans text-[#130728] dark:text-white tracking-tight flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold shrink-0">
                  <IndianRupee className="w-5 h-5" />
                </span>
                <span>{showMembersList ? 'Payment-Ready Members' : 'Community Payment'}</span>
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#3B1E6D] dark:text-purple-200">
                {showMembersList
                  ? 'Only members who configured their Payment Method appear here (UPI IDs stay private)'
                  : payAllMembers
                    ? `Paying All Members (${paymentReadyMembers.length} payment-ready)`
                    : selectedRecipient
                      ? `Paying @${selectedRecipient.fullName}`
                      : 'Choose a payment-ready member or All Members'}
              </p>
            </div>
          </div>

          {!currentMember.paymentConfigured && (
            <button
              type="button"
              onClick={onOpenPaymentSetup}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-xs cursor-pointer shrink-0"
            >
              Set Up UPI
            </button>
          )}
        </div>

        {showMembersList ? (
          /* Dedicated Members Directory View (Payment-Configured Members + All Members Option) */
          <motion.div
            key="members-directory"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#130728] dark:text-purple-100 uppercase tracking-wider">
                  Payment-Ready Members
                </span>
                <span className="text-xs font-semibold text-purple-700 dark:text-purple-300 tabular-nums">
                  ({filteredMembers.length})
                </span>
              </div>

              <div className="relative flex items-center w-full sm:w-72">
                <Search className="w-3.5 h-3.5 absolute left-3.5 text-purple-600 dark:text-purple-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search payment-ready members…"
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl border border-purple-400/40 dark:border-purple-300/20 bg-white/85 dark:bg-[#231542] text-xs font-medium text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50 shadow-xs"
                />
              </div>
            </div>

            {/* All Members Option at top of Members List */}
            {paymentReadyMembers.length > 0 && (
              <div className="p-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 dark:bg-emerald-950/35 flex items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 shadow-xs">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[#130728] dark:text-white truncate">
                      All Members
                    </div>
                    <div className="text-xs text-emerald-800 dark:text-emerald-200/85 truncate">
                      Pay every payment-ready member ({paymentReadyMembers.length}) at once
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSelectAllMembersForPay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer shadow-xs shrink-0"
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  <span>Pay All</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              {filteredMembers.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#231542]/80 backdrop-blur-md flex items-center justify-between gap-3 shadow-xs hover:border-emerald-500/45 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full overflow-hidden ${getAvatarColorClass(
                        member.avatarColor
                      )} font-bold text-sm flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {member.avatarUrl ? (
                        <img
                          src={member.avatarUrl}
                          alt={member.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getFirstLetter(member.fullName)
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-[#130728] dark:text-white truncate">
                          {member.fullName}
                        </span>
                        {member.verified && (
                          <VerifiedBadge
                            variant={member.subscriptionVerified ? 'app' : 'verified'}
                            size={14}
                          />
                        )}
                      </div>
                      <div className="text-xs text-[#442874] dark:text-purple-200/75 truncate flex items-center gap-1.5">
                        <span>{member.roleTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          Payment Ready
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectMemberForPay(member)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer shadow-xs shrink-0"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    <span>Pay</span>
                  </button>
                </div>
              ))}

              {filteredMembers.length === 0 && (
                <div className="text-center py-12 rounded-3xl border border-purple-400/20 dark:border-purple-300/12 bg-white/50 dark:bg-[#231542]/60 space-y-2 px-4">
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No payment-ready members found
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-300/75">
                    Members appear here once they save their Payment Method inside Edit Profile.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          /* Main Payment Screen */
          <div className="space-y-6">
            {/* RECIPIENT MEMBERS Header with Clickable Members Icon Button beside it */}
            <div className="p-5 rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-white/75 dark:bg-[#231542]/80 backdrop-blur-md space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xs font-extrabold text-[#130728] dark:text-purple-100 uppercase tracking-wider">
                    RECIPIENT MEMBERS
                  </h2>
                  <button
                    type="button"
                    onClick={handleOpenMembersDirectory}
                    aria-label="Open payment-ready members list"
                    title={`Select from ${paymentReadyMembers.length} payment-ready members`}
                    className="inline-flex items-center justify-center p-2 rounded-xl bg-purple-600/15 hover:bg-purple-600 hover:text-white text-purple-800 dark:bg-purple-500/25 dark:text-purple-200 dark:hover:bg-purple-500 dark:hover:text-white transition-colors cursor-pointer shadow-xs"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                </div>

                {hasSelectedTarget && (
                  <button
                    type="button"
                    onClick={handleOpenMembersDirectory}
                    className="text-xs font-bold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    Change Recipient
                  </button>
                )}
              </div>

              {payAllMembers ? (
                <div className="p-3.5 rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 dark:bg-emerald-950/30 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 shadow-sm">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                        Paying Group
                      </div>
                      <div className="text-base font-bold text-[#130728] dark:text-white truncate">
                        All Members ({paymentReadyMembers.length})
                      </div>
                      <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
                        Equal amount sent to every payment-ready community member
                      </div>
                    </div>
                  </div>
                </div>
              ) : selectedRecipient ? (
                <div className="p-3.5 rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 dark:bg-emerald-950/30 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full overflow-hidden ${getAvatarColorClass(
                        selectedRecipient.avatarColor
                      )} font-bold text-base flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      {selectedRecipient.avatarUrl ? (
                        <img
                          src={selectedRecipient.avatarUrl}
                          alt={selectedRecipient.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getFirstLetter(selectedRecipient.fullName)
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                        Paying To
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-bold text-[#130728] dark:text-white truncate">
                          {selectedRecipient.fullName}
                        </span>
                        {selectedRecipient.verified && (
                          <VerifiedBadge
                            variant={selectedRecipient.subscriptionVerified ? 'app' : 'verified'}
                            size={15}
                          />
                        )}
                      </div>
                      <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
                        {selectedRecipient.roleTitle} · Payment Ready
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleOpenMembersDirectory}
                    className="w-full p-5 rounded-2xl border border-dashed border-purple-400/50 dark:border-purple-300/25 bg-white/50 dark:bg-[#1A0E2E]/50 hover:border-purple-600 dark:hover:border-purple-400 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Users className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#130728] dark:text-white">
                          Select a Member to Pay
                        </div>
                        <div className="text-xs text-[#442874] dark:text-purple-200/80">
                          {paymentReadyMembers.length > 0
                            ? `${paymentReadyMembers.length} payment-ready member${paymentReadyMembers.length === 1 ? '' : 's'} available`
                            : 'Only members with saved Payment Methods appear here'}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* All Members Option directly underneath Select a Member to Pay */}
                  <button
                    type="button"
                    onClick={handleSelectAllMembersForPay}
                    className="w-full p-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 dark:bg-emerald-950/25 hover:bg-emerald-500/15 hover:border-emerald-500/60 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Users className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#130728] dark:text-white">
                          All Members
                        </div>
                        <div className="text-xs text-[#442874] dark:text-purple-200/80">
                          Send one amount to all {paymentReadyMembers.length} payment-ready member{paymentReadyMembers.length === 1 ? '' : 's'} at once
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shrink-0">
                      Pay All
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Amount & Note Form (Displayed cleanly once a recipient or All Members is picked) */}
            {hasSelectedTarget && (
              <motion.form
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleSubmit}
                className="space-y-5"
              >
                {/* Amount (₹) Input */}
                <div className="p-6 rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-white/75 dark:bg-[#231542]/80 backdrop-blur-md space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#130728] dark:text-purple-100 uppercase tracking-wider block">
                      {payAllMembers ? 'Amount Per Member (₹)' : 'Amount (₹)'}
                    </label>
                    {payAllMembers && isAmountValid && (
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        Total: ₹{effectiveTotalAmount.toLocaleString('en-IN')} ({paymentReadyMembers.length} members)
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-emerald-700 dark:text-emerald-300 font-bold text-2xl">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      autoFocus
                      required
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-purple-400/40 dark:border-purple-300/20 bg-white dark:bg-[#1A0E2E] text-2xl font-black text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50 shadow-inner"
                    />
                  </div>

                  {/* Quick Select Chips */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {['10', '50', '100', '200', '500', '1000'].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setPaymentAmount(amt)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#2F1D52] hover:bg-emerald-500/20 hover:border-emerald-500/50 text-[#130728] dark:text-purple-100 transition-colors cursor-pointer"
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Note Input */}
                <div className="p-6 rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-white/75 dark:bg-[#231542]/80 backdrop-blur-md space-y-2">
                  <label className="text-xs font-bold text-[#130728] dark:text-purple-100 uppercase tracking-wider block">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="e.g. Lunch split, Project fee, Coffee…"
                    className="w-full px-4 py-3 rounded-2xl border border-purple-400/40 dark:border-purple-300/20 bg-white dark:bg-[#1A0E2E] text-sm text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50 shadow-inner"
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onBackToChat}
                    className="px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-purple-200 hover:bg-purple-300/30 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!isAmountValid}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 transition-all shadow-md cursor-pointer"
                  >
                    <IndianRupee className="w-4 h-4" />
                    <span>
                      {payAllMembers
                        ? `Pay ₹${isAmountValid ? effectiveTotalAmount.toLocaleString('en-IN') : '0'} to All Members`
                        : `Pay ₹${paymentAmount || '0'} to @${selectedRecipient?.fullName}`}
                    </span>
                  </button>
                </div>
              </motion.form>
            )}
          </div>
        )}

        <PoweredByEcoFooter className="mt-auto pt-4" />
      </div>

      {/* Professional English Permission & Confirmation Popups */}
      <AnimatePresence>
        {popup && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/65 backdrop-blur-xs"
            onClick={() => {
              if (!isSending) setPopup(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md rounded-3xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F2ECFE] dark:bg-[#251742] text-[#210F3F] dark:text-white shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#E6DAF9] dark:bg-[#312056] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      popup.kind === 'confirm_payment'
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {popup.kind === 'confirm_payment' ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : (
                      <AlertCircle className="w-5 h-5" />
                    )}
                  </span>
                  <h3 className="text-sm font-bold truncate">
                    {popup.kind === 'setup_required'
                      ? 'Payment Method Setup Required'
                      : popup.kind === 'no_eligible_members'
                        ? 'No Payment-Ready Members Available'
                        : 'Authorize Real-Time Community Payment'}
                  </h3>
                </div>
                {!isSending && (
                  <button
                    type="button"
                    onClick={() => setPopup(null)}
                    aria-label="Close popup"
                    className="p-1.5 rounded-xl text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                {popup.kind === 'setup_required' && (
                  <p className="text-xs sm:text-sm leading-relaxed text-[#3B1E6D] dark:text-purple-100/90">
                    To send or receive real-time payments in BeepBoop, please configure your private UPI ID and banking details first. Your financial details stay isolated in your private vault and are never shown to other members.
                  </p>
                )}

                {popup.kind === 'no_eligible_members' && (
                  <p className="text-xs sm:text-sm leading-relaxed text-[#3B1E6D] dark:text-purple-100/90">
                    No other community members have configured their Payment Method in Edit Profile yet. Once members save their UPI details, they will appear automatically as eligible recipients.
                  </p>
                )}

                {popup.kind === 'confirm_payment' && (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 dark:bg-emerald-950/35 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#442874] dark:text-purple-200">Recipient</span>
                        <span className="font-bold text-[#130728] dark:text-white">
                          {popup.payment.isAllMembers
                            ? `All Members (${popup.payment.recipientCount})`
                            : `@${popup.payment.recipientName}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#442874] dark:text-purple-200">
                          {popup.payment.isAllMembers ? 'Total Amount' : 'Amount'}
                        </span>
                        <span className="font-black text-base text-emerald-700 dark:text-emerald-300 tabular-nums">
                          ₹{popup.payment.amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      {popup.payment.isAllMembers && popup.payment.amountPerMember && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#442874] dark:text-purple-200">Per Member</span>
                          <span className="font-semibold tabular-nums">
                            ₹{popup.payment.amountPerMember.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      {popup.payment.note && (
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-500/20">
                          <span className="text-[#442874] dark:text-purple-200">Note</span>
                          <span className="font-medium truncate max-w-[200px]">
                            {popup.payment.note}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Strict Cashfree Gateway & Vault Verification */}
                    <div className="p-3.5 rounded-2xl border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#1B0F33]/80 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-purple-800 dark:text-purple-200 flex items-center justify-between gap-2">
                        <span>Cashfree Gateway Verification</span>
                        {loadingVaultForConfirm && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600 dark:text-purple-300" />
                        )}
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <input
                          type="text"
                          value={confirmHolderName}
                          onChange={(e) => {
                            setConfirmHolderName(e.target.value);
                            setPaymentError(null);
                          }}
                          placeholder="Account Holder Full Name"
                          aria-label="Verify Account Holder Name"
                          className="w-full px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white dark:bg-[#140A27] text-xs font-medium text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                        <input
                          type="text"
                          value={confirmUpiId}
                          onChange={(e) => {
                            setConfirmUpiId(e.target.value);
                            setPaymentError(null);
                          }}
                          placeholder="UPI ID (e.g. name@okicici)"
                          aria-label="Verify UPI ID"
                          className="w-full px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white dark:bg-[#140A27] text-xs font-mono font-semibold text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                        <input
                          type="text"
                          value={confirmBankName}
                          onChange={(e) => {
                            setConfirmBankName(e.target.value);
                            setPaymentError(null);
                          }}
                          placeholder="Bank Name"
                          aria-label="Verify Bank Name"
                          className="w-full px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white dark:bg-[#140A27] text-xs font-medium text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>
                      <p className="text-[10px] text-[#442874]/85 dark:text-purple-200/75 leading-snug">
                        Authorizes via real-time Cashfree Payment Gateway after vault &amp; receiver validation.
                      </p>
                    </div>

                    {paymentError && (
                      <div
                        role="alert"
                        className="px-3.5 py-2.5 rounded-2xl border border-red-500/45 bg-red-500/15 text-xs font-bold text-red-700 dark:text-red-200 flex items-center gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-300" />
                        <span>{paymentError}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => setPopup(null)}
                    className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-purple-200 hover:bg-purple-300/35 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      isSending ||
                      (popup.kind === 'confirm_payment' && loadingVaultForConfirm)
                    }
                    onClick={() => void handleAcceptPopup()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                  >
                    {isSending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processing Cashfree…</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{popup.kind === 'confirm_payment' ? 'Pay Now' : 'Accept'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
