import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  ChevronRight,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Lock,
  Mail,
  FileText,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unlock,
  User,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  submitNameChangeRequest,
  updateOwnProfile,
} from '../services/communityFirestore';
import { MemberProfile } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { GAME_BADGES, getGameBadgeById } from '../data/gameBadges';
import { GameBadgeCrest } from './GameBadgeCrest';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface EditProfilePageProps {
  member: MemberProfile;
  onMemberUpdated: (member: MemberProfile) => void;
  onProfileSaved: (member: MemberProfile) => void;
  onOpenPaymentSetup: () => void;
  onUpdateGameBadge?: (badgeId: string) => void;
  onBackToChat: () => void;
}

export const EditProfilePage: React.FC<EditProfilePageProps> = ({
  member,
  onMemberUpdated,
  onProfileSaved,
  onOpenPaymentSetup,
  onUpdateGameBadge,
  onBackToChat,
}) => {
  const { firebaseUser } = useFirebase();

  const [fullName, setFullName] = useState(member.fullName || '');
  const [bio, setBio] = useState(member.bio || '');
  const [avatarDraft, setAvatarDraft] = useState(member.avatarUrl || '');
  const [submitting, setSubmitting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showNameRequestPanel, setShowNameRequestPanel] = useState(false);
  const [requestingNameChange, setRequestingNameChange] = useState(false);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [showGameBadgePicker, setShowGameBadgePicker] = useState(false);

  const activeGameBadge = getGameBadgeById(member.gameBadgeId);

  // Inline Camera & Gallery Photo Studio
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [generatedAvatarPreview, setGeneratedAvatarPreview] = useState<string | null>(null);
  const [avatarStudioError, setAvatarStudioError] = useState<string | null>(null);

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const canEditName = Boolean(member.nameChangeApproved);
  const isNamePending = Boolean(member.nameChangePending);
  const hasUnsavedAvatar = avatarDraft !== (member.avatarUrl || '');
  const hasUnsavedFields =
    fullName.trim() !== (member.fullName || '').trim() ||
    bio.trim() !== (member.bio || '').trim() ||
    hasUnsavedAvatar;

  useEffect(() => {
    setFullName(member.fullName || '');
    setBio(member.bio || '');
    setAvatarDraft(member.avatarUrl || '');
  }, [
    member.id,
    member.fullName,
    member.bio,
    member.avatarUrl,
    member.nameChangeApproved,
  ]);

  const stopAvatarCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startAvatarCamera = useCallback(async () => {
    stopAvatarCamera();
    setCameraError(null);
    setAvatarStudioError(null);
    setGeneratedAvatarPreview(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live camera is not available in this browser. Pick a photo from your gallery below instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Camera permission denied or unavailable. You can still choose a photo from your gallery.'
      );
    }
  }, [stopAvatarCamera]);

  useEffect(() => {
    if (showAvatarStudio && !generatedAvatarPreview) {
      void startAvatarCamera();
    } else if (!showAvatarStudio) {
      stopAvatarCamera();
    }
  }, [showAvatarStudio, generatedAvatarPreview, startAvatarCamera, stopAvatarCamera]);

  useEffect(() => {
    return () => {
      stopAvatarCamera();
    };
  }, [stopAvatarCamera]);

  const handleCloseAvatarStudio = () => {
    stopAvatarCamera();
    setGeneratedAvatarPreview(null);
    setAvatarStudioError(null);
    setCameraError(null);
    setShowAvatarStudio(false);
  };

  const handleCaptureSelfieDirect = () => {
    const video = cameraVideoRef.current;
    if (!video || !cameraReady) return;
    if (video.videoWidth < 32 || video.videoHeight < 32) {
      setAvatarStudioError('Camera frame is still warming up. Please try again.');
      return;
    }

    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = Math.max(0, Math.floor((video.videoWidth - side) / 2));
    const sy = Math.max(0, Math.floor((video.videoHeight - side) / 2));
    const canvasSize = 256;

    const canvas = document.createElement('canvas');
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setAvatarStudioError('Unable to capture selfie frame.');
      return;
    }

    ctx.translate(canvasSize, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, side, side, 0, 0, canvasSize, canvasSize);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    stopAvatarCamera();
    setGeneratedAvatarPreview(dataUrl);
    setAvatarStudioError(null);
  };

  const handleGallerySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarStudioError('Please select a valid image file.');
      inputEl.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      inputEl.value = '';
      const result = event.target?.result;
      if (typeof result === 'string') {
        const img = new Image();
        img.onload = () => {
          const targetSize = 256;
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setAvatarStudioError('Could not process gallery image.');
            return;
          }
          const srcSide = Math.min(img.width, img.height);
          const sx = Math.max(0, Math.floor((img.width - srcSide) / 2));
          const sy = Math.max(0, Math.floor((img.height - srcSide) / 2));
          ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, targetSize, targetSize);
          const cropped = canvas.toDataURL('image/jpeg', 0.88);
          stopAvatarCamera();
          setGeneratedAvatarPreview(cropped);
          setAvatarStudioError(null);
        };
        img.onerror = () => setAvatarStudioError('Could not load selected gallery image.');
        img.src = result;
      }
    };
    reader.onerror = () => {
      inputEl.value = '';
      setAvatarStudioError('Could not read the selected photo. Please try choosing it again.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitNameRequest = async () => {
    if (requestingNameChange) return;
    setRequestingNameChange(true);
    setError(null);
    try {
      const updated = await submitNameChangeRequest(member);
      onMemberUpdated(updated);
      setRequestNotice(
        'Name change request submitted. You can edit your name once the Founder approves it.'
      );
      setShowNameRequestPanel(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not submit your name change request.'
      );
      setShowNameRequestPanel(false);
    } finally {
      setRequestingNameChange(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSavedNotice(false);

    const cleanName = fullName.trim();
    if (canEditName && cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateOwnProfile({
        member,
        fullName: canEditName ? cleanName : member.fullName,
        bio: bio.trim(),
        avatarUrl: hasUnsavedAvatar ? avatarDraft : undefined,
      });
      setSavedNotice(true);
      onProfileSaved(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update your profile.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = (canEditName ? fullName : member.fullName) || 'Member';
  const linkedEmail = member.email || firebaseUser?.email || 'Google Account';

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full overflow-y-auto bg-[#F3EEFC]/95 dark:bg-[#190F2F]/96 backdrop-blur-md p-4 sm:p-8">
      <div className="max-w-5xl mx-auto w-full space-y-6 pb-8">
        {/* Top Navigation Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-purple-400/25 dark:border-purple-300/15">
          <div className="flex items-center gap-3.5 min-w-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                stopAvatarCamera();
                onBackToChat();
              }}
              aria-label="Back to chat"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/85 dark:bg-[#2B1B4E] text-[#120624] dark:text-white hover:bg-white dark:hover:bg-[#34225B] border border-purple-400/25 dark:border-purple-300/20 flex items-center justify-center transition-colors shadow-xs cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </motion.button>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-sans text-[#120624] dark:text-white tracking-tight truncate">
                Edit Profile
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#442874] dark:text-purple-200/85">
                <span>{member.roleTitle || 'Community Member'}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{linkedEmail}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {hasUnsavedFields ? 'Unsaved changes' : 'Synced with Firestore'}
            </span>
          </div>
        </header>

        {/* Main 2-Column Single-Page Layout */}
        <form
          onSubmit={handleSaveProfile}
          className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start"
        >
          {/* Left Column: Identity Card & Expandable Photo Studio */}
          <section
            aria-label="Profile Photo & Identity Preview"
            className="rounded-3xl border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#251745]/90 p-6 shadow-sm space-y-5"
          >
            <div className="flex flex-col items-center text-center space-y-3.5">
              <div className="relative">
                {avatarDraft ? (
                  <img
                    src={avatarDraft}
                    alt={`${displayName} profile avatar`}
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 rounded-full object-cover ring-4 ring-purple-500/45 dark:ring-purple-300/40 shadow-lg"
                  />
                ) : (
                  <div
                    className={`w-28 h-28 rounded-full ${getAvatarColorClass(
                      member.avatarColor
                    )} font-bold text-3xl flex items-center justify-center ring-4 ring-purple-400/35 shadow-lg`}
                  >
                    {getFirstLetter(displayName)}
                  </div>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    setAvatarStudioError(null);
                    setGeneratedAvatarPreview(null);
                    setShowAvatarStudio((prev) => !prev);
                  }}
                  aria-label="Update profile picture"
                  title="Update profile picture"
                  className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white border-[3px] border-white dark:border-[#251745] flex items-center justify-center shadow-md transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </motion.button>

                {member.gameBadgeId && (
                  <GameBadgeCrest
                    badgeId={member.gameBadgeId}
                    size="sm"
                    className="absolute -top-1 -right-1 z-20 pointer-events-none"
                  />
                )}
              </div>

              <div className="space-y-1 max-w-full">
                <div className="flex items-center justify-center gap-1.5">
                  <h2 className="text-lg font-bold text-[#180A33] dark:text-white truncate">
                    {displayName}
                  </h2>
                  {(member.verified || member.isFounder) && (
                    <VerifiedBadge
                      variant={member.subscriptionVerified ? 'app' : 'verified'}
                      size={17}
                    />
                  )}
                </div>
                <p className="text-xs text-[#442874] dark:text-purple-200/80 line-clamp-2">
                  {bio.trim() || 'Add a short bio so teammates know what you do.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAvatarStudioError(null);
                    setGeneratedAvatarPreview(null);
                    setShowAvatarStudio((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700/12 hover:bg-purple-700/20 dark:bg-purple-400/18 dark:hover:bg-purple-400/28 text-purple-900 dark:text-purple-100 transition-colors cursor-pointer min-h-[40px]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {showAvatarStudio
                      ? 'Hide Photo Studio'
                      : avatarDraft
                        ? 'Change Photo'
                        : 'Add Profile Photo'}
                  </span>
                </button>

                {avatarDraft && (
                  <button
                    type="button"
                    onClick={() => setAvatarDraft('')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/12 transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>

            {/* Smooth Inline Photo Studio (Live Camera Selfie or Gallery Pick) */}
            <AnimatePresence initial={false}>
              {showAvatarStudio && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pt-4 border-t border-purple-400/25 dark:border-purple-300/15 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#210F3F] dark:text-white">
                        {generatedAvatarPreview
                          ? 'Preview New Photo'
                          : 'Take Selfie or Choose Gallery'}
                      </span>
                      <button
                        type="button"
                        onClick={handleCloseAvatarStudio}
                        aria-label="Close photo studio"
                        className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center justify-center">
                      {generatedAvatarPreview ? (
                        <div className="relative w-44 h-44 rounded-full overflow-hidden ring-4 ring-purple-500/70 dark:ring-purple-300/60 shadow-lg bg-[#DFD2F7] dark:bg-[#1E1336]">
                          <img
                            src={generatedAvatarPreview}
                            alt="Profile picture preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : cameraError ? (
                        <div className="w-full rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-center space-y-3">
                          <p className="text-xs text-red-700 dark:text-red-200 leading-relaxed">
                            {cameraError}
                          </p>
                          <button
                            type="button"
                            onClick={() => void startAvatarCamera()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retry Camera</span>
                          </button>
                        </div>
                      ) : (
                        <div className="relative w-48 h-48 rounded-full overflow-hidden ring-4 ring-purple-500/55 dark:ring-purple-300/45 shadow-lg bg-[#180E2E]">
                          <video
                            ref={cameraVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                          {!cameraReady && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#180E2E]/85 text-purple-100 text-xs">
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span>Starting camera…</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {avatarStudioError && (
                      <div className="px-3 py-2 rounded-xl border border-red-500/35 bg-red-500/15 text-xs text-red-700 dark:text-red-200">
                        {avatarStudioError}
                      </div>
                    )}

                    <input
                      type="file"
                      ref={galleryInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={handleGallerySelect}
                    />

                    <div className="flex items-center justify-between gap-2">
                      {generatedAvatarPreview ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setGeneratedAvatarPreview(null);
                              setAvatarStudioError(null);
                              void startAvatarCamera();
                            }}
                            aria-label="Discard photo and pick another"
                            className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-purple-400/40 dark:border-purple-300/25 text-red-600 dark:text-red-300 hover:bg-purple-300/35 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAvatarDraft(generatedAvatarPreview);
                              handleCloseAvatarStudio();
                            }}
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer shadow-xs"
                          >
                            <Check className="w-4 h-4" />
                            <span>Apply Photo</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => galleryInputRef.current?.click()}
                            aria-label="Choose photo from gallery"
                            title="Choose from Gallery"
                            className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-purple-400/40 dark:border-purple-300/25 text-purple-700 dark:text-purple-200 hover:bg-purple-300/35 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!cameraReady || Boolean(cameraError)}
                            onClick={handleCaptureSelfieDirect}
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-45 transition-colors cursor-pointer shadow-xs"
                          >
                            <Camera className="w-4 h-4" />
                            <span>Click Picture</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Right Column: Account Details, Name Lock Request & Payment Setup */}
          <section
            aria-label="Profile Settings Form"
            className="rounded-3xl border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#251745]/90 p-6 sm:p-7 shadow-sm space-y-6"
          >
            {/* Linked Google Account Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-purple-400/20 dark:border-purple-300/15 text-xs">
              <span className="inline-flex items-center gap-2 text-[#210F3F] dark:text-purple-100 min-w-0 font-medium">
                <Mail className="w-4 h-4 text-purple-700 dark:text-purple-300 shrink-0" />
                <span className="truncate">{linkedEmail}</span>
              </span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                Google Verified
              </span>
            </div>

            {/* Full Name (with Inline Name-Change Request Drawer) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="edit-profile-full-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#2B174D] dark:text-purple-200"
                >
                  Full Name
                </label>
                {!canEditName ? (
                  <button
                    type="button"
                    onClick={() => setShowNameRequestPanel((prev) => !prev)}
                    className="text-xs font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    {isNamePending
                      ? 'Pending Founder Approval'
                      : showNameRequestPanel
                        ? 'Hide Request'
                        : 'Request Name Change'}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Approved (1-Time Edit)</span>
                  </span>
                )}
              </div>

              <div className="relative">
                <User className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="edit-profile-full-name"
                  type="text"
                  required={canEditName}
                  readOnly={!canEditName}
                  value={fullName}
                  onClick={() => {
                    if (!canEditName) setShowNameRequestPanel((prev) => !prev);
                  }}
                  onChange={(e) => {
                    if (!canEditName) return;
                    setFullName(e.target.value);
                    setSavedNotice(false);
                    setError(null);
                  }}
                  placeholder="Enter your full name"
                  className={`w-full pl-10 pr-11 py-3 rounded-xl text-sm border outline-none transition-colors ${
                    canEditName
                      ? 'bg-white dark:bg-[#1B1034] border-purple-400/45 dark:border-purple-300/25 focus:border-purple-600 text-[#210F3F] dark:text-white'
                      : 'bg-[#EDE6FC] dark:bg-[#1C1136] border-purple-400/25 dark:border-purple-300/15 text-[#3B2168] dark:text-purple-200/80 cursor-pointer'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!canEditName) setShowNameRequestPanel((prev) => !prev);
                  }}
                  aria-label={
                    canEditName
                      ? 'Name editing unlocked'
                      : 'Name editing locked — toggle request drawer'
                  }
                  className={`absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                    canEditName
                      ? 'text-emerald-600 dark:text-emerald-400 cursor-default'
                      : 'text-purple-700 dark:text-purple-200 hover:bg-purple-400/20 cursor-pointer'
                  }`}
                >
                  {canEditName ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </button>
              </div>

              {canEditName && (
                <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl border border-red-500/35 bg-red-500/10 text-xs font-medium text-red-700 dark:text-red-300 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    You can save a new name once. Double-check spelling before saving.
                  </span>
                </div>
              )}

              <AnimatePresence initial={false}>
                {!canEditName && showNameRequestPanel && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="p-4 rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EFE8FD] dark:bg-[#1E1239] space-y-3">
                      <p className="text-xs leading-relaxed text-[#3B1E6D] dark:text-purple-200/90">
                        {isNamePending
                          ? 'Your name change request is already with the Community Founder. You will get a notification as soon as it is approved.'
                          : 'Name changes require one-time approval from the Community Founder to prevent impersonation.'}
                      </p>
                      {!isNamePending && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowNameRequestPanel(false)}
                            className="px-3 py-2 rounded-xl text-xs font-semibold text-[#442874] dark:text-purple-200 hover:bg-purple-300/35 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={requestingNameChange}
                            onClick={() => void handleSubmitNameRequest()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <span>
                              {requestingNameChange ? 'Sending Request…' : 'Send Request'}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {requestNotice && (
                <div className="px-3.5 py-2.5 rounded-xl border border-purple-500/35 bg-purple-500/12 text-xs text-[#210F3F] dark:text-purple-100">
                  {requestNotice}
                </div>
              )}
            </div>

            {/* About / Bio */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="edit-profile-bio"
                  className="block text-xs font-bold uppercase tracking-wider text-[#2B174D] dark:text-purple-200"
                >
                  About / Bio
                </label>
                <span className="font-mono text-[11px] text-purple-700 dark:text-purple-300 tabular-nums">
                  {bio.length} / 120
                </span>
              </div>
              <div className="relative">
                <FileText className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-3.5 pointer-events-none" />
                <textarea
                  id="edit-profile-bio"
                  rows={2}
                  maxLength={120}
                  value={bio}
                  onChange={(e) => {
                    setBio(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Write a short note about yourself…"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#1B1034] border border-purple-400/40 dark:border-purple-300/20 focus:border-purple-600 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50 outline-none resize-none transition-colors"
                />
              </div>
            </div>

            {/* 14M28 Neon World Profile Badge Sync */}
            {onUpdateGameBadge && (
              <div className="pt-1 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowGameBadgePicker((prev) => !prev)}
                  aria-expanded={showGameBadgePicker}
                  className="w-full p-4 rounded-2xl border border-purple-500/35 dark:border-fuchsia-400/25 bg-purple-500/10 dark:bg-[#1D1038]/80 hover:bg-purple-500/16 dark:hover:bg-[#26164A] transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-11 h-11 rounded-2xl bg-purple-500/20 text-purple-700 dark:text-fuchsia-300 flex items-center justify-center shrink-0">
                      {activeGameBadge ? (
                        <GameBadgeCrest badge={activeGameBadge} size="sm" />
                      ) : (
                        <Award className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#180A33] dark:text-white">
                        <span>14M28 Neon World Badge</span>
                        <span
                          aria-hidden="true"
                          className="text-neutral-400 dark:text-purple-400 font-normal"
                        >
                          ·
                        </span>
                        <span className="text-xs font-semibold text-purple-700 dark:text-fuchsia-300">
                          {activeGameBadge ? activeGameBadge.titleTag : 'None Selected'}
                        </span>
                      </div>
                      <p className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
                        Sync your earned Reward Vault crest to your Menu &amp; Chat avatar
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 text-purple-700 dark:text-fuchsia-300 transition-transform shrink-0 ${
                      showGameBadgePicker ? 'rotate-90' : 'group-hover:translate-x-1'
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {showGameBadgePicker && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="p-3.5 rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EFE8FD] dark:bg-[#1A0E34] space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                          {GAME_BADGES.map((badge) => {
                            const isSelected = member.gameBadgeId === badge.id;
                            return (
                              <button
                                key={badge.id}
                                type="button"
                                onClick={() => onUpdateGameBadge(isSelected ? '' : badge.id)}
                                className={`relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer flex flex-col ${
                                  isSelected
                                    ? 'border-fuchsia-500 ring-2 ring-fuchsia-400/50'
                                    : 'border-purple-400/30 hover:border-purple-400'
                                }`}
                              >
                                <div className="h-14 w-full relative">
                                  <GameBadgeCrest badge={badge} size="preview" />
                                  {isSelected && (
                                    <span className="absolute top-1 right-1 z-30 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                                      <Check className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                </div>
                                <div className="p-1.5 bg-[#1B0B36] text-white">
                                  <div className="text-[10px] font-bold truncate">
                                    {badge.titleTag}
                                  </div>
                                  <div className="text-[9px] text-purple-300/80 truncate">
                                    {badge.rarity} · T{badge.tier}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {member.gameBadgeId && (
                          <button
                            type="button"
                            onClick={() => onUpdateGameBadge('')}
                            className="w-full py-2 rounded-xl border border-purple-400/30 text-xs font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-500/15 transition-colors cursor-pointer"
                          >
                            Remove Game Badge
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Payment Method (UPI & Banking) Full-Page Navigation */}
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenPaymentSetup}
                className="w-full p-4 rounded-2xl border border-emerald-500/35 dark:border-emerald-400/25 bg-emerald-500/10 dark:bg-emerald-950/30 hover:bg-emerald-500/16 dark:hover:bg-emerald-950/45 transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#180A33] dark:text-white">
                      <span>Payment Method (UPI &amp; Banking)</span>
                      <span
                        aria-hidden="true"
                        className="text-neutral-400 dark:text-purple-400 font-normal"
                      >
                        ·
                      </span>
                      <span
                        className={
                          member.paymentConfigured
                            ? 'text-xs font-semibold text-emerald-700 dark:text-emerald-300'
                            : 'text-xs font-semibold text-purple-700 dark:text-purple-300'
                        }
                      >
                        {member.paymentConfigured ? 'Configured' : 'Set Up'}
                      </span>
                    </div>
                    <p className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
                      {member.paymentConfigured
                        ? 'Private UPI & bank details saved — PIN protected, open to review or update'
                        : 'Add your private UPI ID to send and receive real-time payments'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-emerald-700 dark:text-emerald-300 group-hover:translate-x-1 transition-transform shrink-0" />
              </button>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-xl border border-red-500/35 bg-red-500/12 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}

            {savedNotice && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="px-4 py-3 rounded-xl border border-emerald-500/35 bg-emerald-500/12 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Profile updated and synced across BeepBoop.</span>
              </motion.div>
            )}

            {/* Footer Save Actions */}
            <div className="pt-2 border-t border-purple-400/20 dark:border-purple-300/15 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  stopAvatarCamera();
                  onBackToChat();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-semibold text-[#442874] dark:text-purple-200 hover:bg-purple-400/15 transition-colors cursor-pointer"
              >
                Back to Chat
              </button>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={submitting}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <span>Save Profile</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </div>
          </section>
        </form>

        <PoweredByEcoFooter className="pt-2" />
      </div>
    </div>
  );
};
