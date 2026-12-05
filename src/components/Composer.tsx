import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUp,
  Clock,
  Compass,
  CornerUpLeft,
  Eye,
  FileText,
  Film,
  Globe,
  IndianRupee,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Paperclip,
  Phone,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { Attachment, ChatMessage, LocationMetadata, PaymentMetadata } from '../types/chat';

interface ComposerProps {
  input: string;
  onInputChange: (val: string) => void;
  attachments: Attachment[];
  onAddAttachments: (files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
  replyingTo: ChatMessage | null;
  onCancelReply: () => void;
  isModerating: boolean;
  isRecordingVoice: boolean;
  voiceDurationSec: number;
  onStartVoiceRecording: () => void;
  onStopAndSendVoiceRecording: () => void;
  onCancelVoiceRecording: () => void;
  inCall?: boolean;
  callActive?: boolean;
  isConnectingCall?: boolean;
  isMuted?: boolean;
  mutedUntil?: number | null;
  muteLabel?: string | null;
  muteReason?: string | null;
  onCallClick: () => void;
  onSend: () => void;
  onSendPayment?: (payment: PaymentMetadata) => void;
  onSendLocation?: (location: LocationMetadata) => void;
  onPreviewDocument: (attachment: Attachment) => void;
  onPreviewMedia: (attachment: Attachment) => void;
  canUseBot?: boolean;
  botMode?: boolean;
  onToggleBotMode?: () => void;
}

function formatMuteCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  if (diffSec <= 0) return '0s';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  if (days > 0) return `${days}d ${hours}h ${mins}m ${secs}s`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getReplySnippet(msg: ChatMessage): string {
  if (msg.content.trim()) return msg.content.trim();
  const firstAtt = msg.attachments?.[0];
  if (!firstAtt) return 'Message';
  if (firstAtt.kind === 'image') return `Photo · ${firstAtt.name}`;
  if (firstAtt.kind === 'video') return `Video · ${firstAtt.name}`;
  if (firstAtt.kind === 'audio') return 'Voice message';
  return `Document · ${firstAtt.name}`;
}

export const Composer: React.FC<ComposerProps> = ({
  input,
  onInputChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  replyingTo,
  onCancelReply,
  isModerating,
  isRecordingVoice,
  voiceDurationSec,
  onStartVoiceRecording,
  onStopAndSendVoiceRecording,
  onCancelVoiceRecording,
  inCall = false,
  callActive = false,
  isConnectingCall = false,
  isMuted = false,
  mutedUntil = null,
  muteLabel = null,
  muteReason = null,
  onCallClick,
  onSend,
  onSendPayment,
  onSendLocation,
  onPreviewDocument,
  onPreviewMedia,
  canUseBot = false,
  botMode = false,
  onToggleBotMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');

  // Location Modal State
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locationTab, setLocationTab] = useState<'current' | 'search'>('current');
  const [locationPurpose, setLocationPurpose] = useState('🤝 Meeting');
  const [customPurpose, setCustomPurpose] = useState('');
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationError, setLocationError] = useState<string | null>(null);

  const getEffectivePurpose = () => {
    if (locationPurpose === 'Other') {
      return customPurpose.trim() || 'Location Share';
    }
    return locationPurpose;
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }
    setIsDetectingGps(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingGps(false);
        const { latitude, longitude } = pos.coords;
        setGpsCoords({ latitude, longitude });
        if (!locationName.trim()) {
          setLocationName('My Current Location');
        }
        setLocationAddress(`Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
      },
      (err) => {
        setIsDetectingGps(false);
        setLocationError(err.message || 'Unable to retrieve location permission.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  };

  const handleSendCurrentLocationDirectly = () => {
    const purpose = getEffectivePurpose();
    if (gpsCoords) {
      onSendLocation?.({
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        name: locationName.trim() || 'My Current Location',
        address: locationAddress.trim() || `GPS: ${gpsCoords.latitude.toFixed(5)}, ${gpsCoords.longitude.toFixed(5)}`,
        purpose,
        googleMapsUrl: `https://www.google.com/maps?q=${gpsCoords.latitude},${gpsCoords.longitude}`,
      });
      setShowLocationModal(false);
      setGpsCoords(null);
      setLocationName('');
      setLocationAddress('');
      return;
    }

    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsDetectingGps(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingGps(false);
        const { latitude, longitude } = pos.coords;
        onSendLocation?.({
          latitude,
          longitude,
          name: 'My Current Location',
          address: `GPS: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
          purpose,
          googleMapsUrl: `https://www.google.com/maps?q=${latitude},${longitude}`,
        });
        setShowLocationModal(false);
      },
      (err) => {
        setIsDetectingGps(false);
        setLocationError(err.message || 'Unable to retrieve GPS location.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  };

  const handleSendCustomLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim() || locationName.trim() || locationAddress.trim();
    if (!query) return;

    const purpose = getEffectivePurpose();
    const gUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

    onSendLocation?.({
      latitude: 0,
      longitude: 0,
      name: locationName.trim() || query,
      address: locationAddress.trim() || query,
      purpose,
      googleMapsUrl: gUrl,
    });

    setSearchQuery('');
    setLocationName('');
    setLocationAddress('');
    setShowLocationModal(false);
  };

  const handleSendPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    onSendPayment?.({
      amount: amt,
      currency: 'INR',
      note: paymentNote.trim() || undefined,
    });
    setPaymentAmount('');
    setPaymentNote('');
    setShowPaymentModal(false);
  };

  useEffect(() => {
    if (!isMuted || typeof mutedUntil !== 'number') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isMuted, mutedUntil]);

  const isActiveMute = Boolean(
    isMuted && (mutedUntil == null || nowMs < mutedUntil)
  );

  const hasContentToSend = input.trim().length > 0 || attachments.length > 0;
  const isReplyingToAi = replyingTo?.role === 'assistant';
  const disableVoiceComposer = Boolean((botMode && canUseBot) || isReplyingToAi);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isModerating && hasContentToSend) {
        onSend();
      }
    } else if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      onCancelReply();
    }
  };

  if (isActiveMute) {
    const countdown =
      typeof mutedUntil === 'number'
        ? formatMuteCountdown(mutedUntil, nowMs)
        : null;

    return (
      <div className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2">
        <div
          role="status"
          className="rounded-2xl border border-white/55 dark:border-purple-200/20 bg-white/30 dark:bg-[#22143E]/40 backdrop-blur-2xl backdrop-saturate-150 px-4 py-3.5 shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <MicOff className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-white">
                Muted for Chat &amp; Voice Calls
              </div>
              <div className="text-xs text-[#442874] dark:text-purple-200/85">
                {countdown
                  ? `Time remaining: ${countdown}${muteLabel ? ` (${muteLabel})` : ''}`
                  : 'Muted until unmuted by the Founder or a verified member.'}
              </div>
              <div className="text-[11px] text-purple-700/80 dark:text-purple-300/75">
                {muteReason
                  ? `${muteReason} · `
                  : ''}
                You can join calls to listen, while your microphone stays muted.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {countdown && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DDD0F6] dark:bg-[#34225B] font-mono text-xs font-bold text-[#210F3F] dark:text-white tabular-nums">
                <Clock className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                <span>{countdown}</span>
              </span>
            )}
            {(inCall || callActive) && (
              <button
                type="button"
                disabled={isConnectingCall}
                onClick={onCallClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{inCall ? 'In Call' : 'Listen in Call'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onAddAttachments(e.dataTransfer.files);
        }}
        className={`relative rounded-2xl border transition-all duration-300 backdrop-blur-2xl backdrop-saturate-150 ${
          isDragging
            ? 'border-purple-400 ring-2 ring-purple-400/35 bg-white/44 dark:bg-[#312058]/52 shadow-[0_10px_34px_-8px_rgba(124,58,237,0.28)]'
            : botMode && canUseBot
              ? 'border-purple-500/60 dark:border-purple-300/45 ring-2 ring-purple-500/20 bg-white/34 dark:bg-[#2B1B4F]/42 shadow-[0_8px_32px_-6px_rgba(124,58,237,0.24)]'
              : 'border-white/55 dark:border-purple-200/20 bg-white/26 dark:bg-[#231542]/36 shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)]'
        }`}
      >
        {canUseBot && (
          <button
            type="button"
            onClick={() => {
              onToggleBotMode?.();
              textareaRef.current?.focus();
            }}
            aria-pressed={botMode}
            title={
              botMode
                ? '@MrBot active — messages go directly to @MrBot (click to turn off)'
                : 'Select @MrBot to send commands directly to the community AI'
            }
            className={`absolute top-2.5 right-3.5 z-10 text-xs tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 p-0 ${
              botMode
                ? 'font-bold text-purple-700 dark:text-purple-300 underline decoration-purple-500/80 underline-offset-4'
                : 'font-semibold text-purple-800/75 dark:text-purple-200/75 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            @MrBot
          </button>
        )}

        {/* Reply Preview Strip */}
        {replyingTo && (
          <div
            className={`mx-3.5 mt-3 px-3 py-2 rounded-xl border border-white/50 dark:border-purple-300/20 bg-white/35 dark:bg-[#34235B]/45 backdrop-blur-md flex items-center justify-between gap-3 ${
              canUseBot ? 'mr-20' : ''
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <CornerUpLeft className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-purple-800 dark:text-purple-200 truncate">
                  Replying to{' '}
                  {replyingTo.role === 'assistant'
                    ? replyingTo.senderName || 'BeepBoop'
                    : replyingTo.senderName || 'You'}
                </div>
                <div className="text-xs text-[#442874] dark:text-purple-200/85 truncate">
                  {getReplySnippet(replyingTo)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="p-1 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className={`px-3.5 pt-3 flex flex-wrap gap-2 ${canUseBot ? 'pr-20' : ''}`}>
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group flex items-center gap-2 p-1.5 pr-2 rounded-xl border border-white/50 dark:border-purple-300/20 bg-white/38 dark:bg-[#332258]/48 backdrop-blur-md"
              >
                {att.kind === 'image' ? (
                  <button
                    type="button"
                    onClick={() => onPreviewMedia(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg overflow-hidden cursor-pointer shrink-0"
                  >
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : att.kind === 'video' ? (
                  <button
                    type="button"
                    onClick={() => onPreviewMedia(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 text-purple-800 dark:text-purple-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Film className="w-4 h-4" />
                  </button>
                ) : att.kind === 'audio' ? (
                  <div className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 text-purple-800 dark:text-purple-100 flex items-center justify-center shrink-0">
                    <Volume2 className="w-4 h-4" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPreviewDocument(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 hover:bg-purple-400/40 text-purple-800 dark:text-purple-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                )}
                <div className="max-w-[140px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (att.kind === 'text') onPreviewDocument(att);
                      else if (att.kind === 'image' || att.kind === 'video') {
                        onPreviewMedia(att);
                      }
                    }}
                    className="text-left group/name cursor-pointer block w-full"
                  >
                    <div className="text-xs font-medium text-[#210F3F] dark:text-purple-100 truncate">
                      {att.name}
                    </div>
                    <div className="text-[10px] text-purple-700 dark:text-purple-300 tabular-nums inline-flex items-center gap-1">
                      <span>{Math.max(1, Math.round(att.size / 1024))} KB</span>
                      {(att.kind === 'text' ||
                        att.kind === 'image' ||
                        att.kind === 'video') && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Eye className="w-2.5 h-2.5" />
                          <span>Preview</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="p-1 rounded-full text-purple-600 dark:text-purple-300 hover:text-red-500 hover:bg-purple-300/40 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea or Active Voice Recording Strip */}
        {isRecordingVoice && !disableVoiceComposer ? (
          <div
            className={`px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-3 ${
              canUseBot ? 'pr-20' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span className="text-sm font-medium text-[#210F3F] dark:text-purple-50 truncate">
                Recording voice message…
              </span>
              <span className="font-mono text-xs font-semibold text-purple-700 dark:text-purple-200 tabular-nums shrink-0">
                {formatDuration(voiceDurationSec)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCancelVoiceRecording}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>
        ) : (
          <div className={`px-4 pt-3 pb-2 ${canUseBot ? 'pr-20' : ''}`}>
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                botMode && canUseBot
                  ? 'Ask @MrBot anything (e.g. make a graph of who talked most)…'
                  : 'Type your message'
              }
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#210F3F] dark:text-purple-50 placeholder:text-purple-800/60 dark:placeholder:text-purple-200/60 outline-none max-h-48"
            />
          </div>
        )}

        {/* Bottom Action Row */}
        <div className="px-3.5 pb-3 pt-1 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,audio/*,.txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css"
              className="hidden"
              onChange={(e) => {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={isRecordingVoice && !disableVoiceComposer}
              onClick={() => fileInputRef.current?.click()}
              title="Attach files"
              aria-label="Attach files"
              className="p-2 rounded-xl text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isConnectingCall}
              onClick={onCallClick}
              aria-label={
                inCall
                  ? 'Return to active audio call'
                  : callActive
                    ? 'Join active audio call'
                    : 'Start group audio call'
              }
              title={
                inCall
                  ? 'Open Call Room'
                  : callActive
                    ? 'Join live audio call'
                    : 'Start group audio call'
              }
              className={`p-2 rounded-xl transition-colors shrink-0 cursor-pointer ${
                inCall || callActive
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
              }`}
            >
              <Phone className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isRecordingVoice && !disableVoiceComposer}
              onClick={() => setShowPaymentModal(true)}
              aria-label="Send Payment (₹)"
              title="Send Payment (₹)"
              className="p-2 rounded-xl text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
            >
              <IndianRupee className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isRecordingVoice && !disableVoiceComposer}
              onClick={() => setShowLocationModal(true)}
              aria-label="Share Location via Google Maps"
              title="Share Location via Google Maps"
              className="p-2 rounded-xl text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isRecordingVoice && !disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onStopAndSendVoiceRecording}
                aria-label="Send voice message"
                title="Send voice message"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            ) : hasContentToSend || disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating || !hasContentToSend}
                onClick={onSend}
                aria-label={
                  botMode && canUseBot
                    ? 'Send message to @MrBot'
                    : isReplyingToAi
                      ? 'Send reply to AI'
                      : 'Send message'
                }
                title={
                  botMode && canUseBot
                    ? 'Send message to @MrBot'
                    : isReplyingToAi
                      ? 'Send reply to AI'
                      : 'Send message'
                }
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating}
                onClick={onStartVoiceRecording}
                aria-label="Record voice message"
                title="Record voice message"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors disabled:opacity-35 cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <Mic className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setShowPaymentModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Send Payment"
            className="w-full max-w-sm rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-[#F2ECFE] dark:bg-[#281848] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                  <IndianRupee className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#210F3F] dark:text-white">
                    Send Payment
                  </h3>
                  <p className="text-xs text-purple-800/80 dark:text-purple-200/80">
                    Indian Rupee (₹)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendPaymentSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#210F3F] dark:text-purple-200 block">
                  Amount (₹)
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-purple-800 dark:text-purple-300 font-bold text-base">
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
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/75 dark:bg-[#1C1033] text-lg font-bold text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
              </div>

              {/* Quick Amount Chips */}
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-purple-800/80 dark:text-purple-300/80">
                  Quick Select
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['50', '100', '200', '500', '1000', '2000'].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setPaymentAmount(amt)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-purple-400/30 dark:border-purple-300/20 bg-white/50 dark:bg-[#34225B] hover:bg-emerald-500/20 hover:border-emerald-500/50 text-[#210F3F] dark:text-purple-100 transition-colors cursor-pointer"
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#210F3F] dark:text-purple-200 block">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="e.g. Lunch split, Coffee, Thanks!"
                  className="w-full px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/75 dark:bg-[#1C1033] text-xs text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!paymentAmount || parseFloat(paymentAmount) <= 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 transition-colors cursor-pointer shadow-sm"
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  <span>Send ₹{paymentAmount || '0'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Google Maps Location Modal */}
      {showLocationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs overflow-y-auto"
          onClick={() => setShowLocationModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Share Location on Google Maps"
            className="w-full max-w-md my-auto rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-[#F2ECFE] dark:bg-[#261744] p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-purple-400/20 dark:border-purple-300/15">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center font-bold shadow-xs">
                  <MapPin className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#210F3F] dark:text-white">
                    Google Maps Location
                  </h3>
                  <p className="text-xs text-purple-800/80 dark:text-purple-200/80">
                    Select purpose &amp; share location
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="p-1.5 rounded-xl text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Purpose Selection (Kis liye bheja ja raha hai) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#210F3F] dark:text-purple-200 uppercase tracking-wider block">
                1. Location Purpose (किस लिए भेजा जा रहा है)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  '🤝 Meeting',
                  '📍 Meetup',
                  '☕ Coffee / Food',
                  '🚗 Pick-up / Drop',
                  '🏠 Home',
                  '🏢 Office',
                  '🎉 Event',
                  'Other',
                ].map((p) => {
                  const isSelected = locationPurpose === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setLocationPurpose(p)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-purple-600 bg-purple-700 text-white dark:bg-purple-500 dark:border-purple-400 shadow-xs'
                          : 'border-purple-400/30 dark:border-purple-300/20 bg-white/60 dark:bg-[#34225B] text-[#210F3F] dark:text-purple-100 hover:border-purple-500/60'
                      }`}
                    >
                      {p === 'Other' ? '✍️ Other' : p}
                    </button>
                  );
                })}
              </div>

              {locationPurpose === 'Other' && (
                <input
                  type="text"
                  maxLength={60}
                  autoFocus
                  value={customPurpose}
                  onChange={(e) => setCustomPurpose(e.target.value)}
                  placeholder="Specify purpose (e.g. Project discussion, Client meet)…"
                  className="w-full px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/80 dark:bg-[#1C1033] text-xs text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-purple-500/50 mt-1"
                />
              )}
            </div>

            {/* Step 2: Location Mode Tabs */}
            <div className="space-y-3 pt-1">
              <label className="text-xs font-bold text-[#210F3F] dark:text-purple-200 uppercase tracking-wider block">
                2. Choose Location (लोकेशन चुनें)
              </label>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/50 dark:bg-[#1D1136] border border-purple-400/25 dark:border-purple-300/15">
                <button
                  type="button"
                  onClick={() => setLocationTab('current')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    locationTab === 'current'
                      ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                      : 'text-purple-900/80 dark:text-purple-200/80 hover:text-purple-950 dark:hover:text-white'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Current Location</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLocationTab('search')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    locationTab === 'search'
                      ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                      : 'text-purple-900/80 dark:text-purple-200/80 hover:text-purple-950 dark:hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Choose / Edit Place</span>
                </button>
              </div>

              {locationError && (
                <div className="text-xs text-red-600 dark:text-red-300 bg-red-500/10 p-2.5 rounded-xl border border-red-500/25 flex items-center gap-2">
                  <X className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{locationError}</span>
                </div>
              )}

              {/* Tab 1 Content: Current GPS Location */}
              {locationTab === 'current' ? (
                <div className="space-y-3 pt-1">
                  <div className="p-3 rounded-2xl border border-purple-400/30 dark:border-purple-300/20 bg-white/60 dark:bg-[#1E1138] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs font-bold text-[#210F3F] dark:text-white">
                          GPS Live Location
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isDetectingGps}
                        onClick={handleDetectGps}
                        className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {isDetectingGps ? 'Scanning…' : gpsCoords ? 'Re-scan GPS' : 'Detect GPS'}
                      </button>
                    </div>

                    {gpsCoords ? (
                      <div className="space-y-2">
                        <div className="text-xs text-[#210F3F] dark:text-purple-200 font-mono bg-purple-500/10 p-2 rounded-xl">
                          Lat: {gpsCoords.latitude.toFixed(5)}, Long: {gpsCoords.longitude.toFixed(5)}
                        </div>
                        {/* Live Map Preview Iframe */}
                        <div className="w-full h-36 rounded-xl overflow-hidden border border-purple-400/30 dark:border-purple-300/20 relative bg-purple-900/10">
                          <iframe
                            title="Current Location Map"
                            width="100%"
                            height="100%"
                            loading="lazy"
                            src={`https://maps.google.com/maps?q=${gpsCoords.latitude},${gpsCoords.longitude}&z=15&output=embed`}
                            className="border-0 w-full h-full"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="py-4 text-center space-y-2">
                        <p className="text-xs text-purple-800/80 dark:text-purple-300/80">
                          Click below to automatically detect and send your current GPS coordinates.
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isDetectingGps}
                    onClick={handleSendCurrentLocationDirectly}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {isDetectingGps ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Detecting GPS Location…</span>
                      </>
                    ) : (
                      <>
                        <Navigation className="w-4 h-4" />
                        <span>Send Current Location Directly ({getEffectivePurpose()})</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Tab 2 Content: Search / Choose Place on Map */
                <form onSubmit={handleSendCustomLocation} className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#210F3F] dark:text-purple-200 block">
                      Search Place or Landmark (जगह का नाम खोजें / एडिट करें)
                    </label>
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 absolute left-3 text-purple-600 dark:text-purple-400" />
                      <input
                        type="text"
                        autoFocus
                        required
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          if (!locationName) setLocationName(e.target.value);
                        }}
                        placeholder="e.g. Connaught Place, Taj Mahal, Cyber Hub…"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/80 dark:bg-[#1C1033] text-xs font-medium text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                      />
                    </div>
                  </div>

                  {/* Quick Place Suggestions */}
                  <div className="flex flex-wrap gap-1.5">
                    {['Metro Station', 'Airport', 'Cafe / Starbucks', 'Railway Station', 'Shopping Mall'].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setSearchQuery((prev) => (prev ? `${prev} ${chip}` : chip));
                          setLocationName((prev) => (prev ? `${prev} ${chip}` : chip));
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium border border-purple-400/25 dark:border-purple-300/15 bg-white/50 dark:bg-[#2D1C4D] text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 cursor-pointer"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>

                  {/* Interactive Map Preview for Searched Place */}
                  {searchQuery.trim() && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                        <span>Google Map Preview:</span>
                        <span className="truncate max-w-[200px]">{searchQuery}</span>
                      </div>
                      <div className="w-full h-36 rounded-xl overflow-hidden border border-purple-400/30 dark:border-purple-300/20 relative bg-purple-900/10">
                        <iframe
                          title="Search Place Map"
                          width="100%"
                          height="100%"
                          loading="lazy"
                          src={`https://maps.google.com/maps?q=${encodeURIComponent(searchQuery)}&z=15&output=embed`}
                          className="border-0 w-full h-full"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#210F3F] dark:text-purple-200 block">
                      Place Title / Label (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      placeholder="e.g. Meeting Venue / Office Hub"
                      className="w-full px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/80 dark:bg-[#1C1033] text-xs text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#210F3F] dark:text-purple-200 block">
                      Specific Address / Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={locationAddress}
                      onChange={(e) => setLocationAddress(e.target.value)}
                      placeholder="e.g. Near Gate No. 2, Tower A"
                      className="w-full px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/80 dark:bg-[#1C1033] text-xs text-[#210F3F] dark:text-white outline-none focus:ring-2 focus:ring-purple-500/50"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowLocationModal(false)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!searchQuery.trim() && !locationName.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white disabled:opacity-40 transition-colors cursor-pointer shadow-sm"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Send Selected Place</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
};
