import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  Image as ImageIcon,
  IndianRupee,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  FileText,
  Trash2,
  Unlock,
  User,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { auth, extractFriendlyFirestoreMessage } from '../firebase';
import {
  checkCommunityStatus,
  createFounderCommunity,
  fetchOwnBanDetails,
  fetchOwnMemberAndEmail,
  generateCommunityCode,
  joinMemberWithCode,
  normalizeCommunityCode,
  submitNameChangeRequest,
  updateOwnProfile,
} from '../services/communityFirestore';
import { BanDetails, MemberProfile } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { BannedAppealScreen } from './BannedAppealScreen';
import { BeepBoopIcon } from './BeepBoopIcon';
import { BeepBoopLoader } from './BeepBoopLoader';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';
import { VerifiedBadge } from './VerifiedBadge';



interface CommunityEntryGateProps {
  initialProfile: MemberProfile | null;
  initialNotice?: string | null;
  isModal?: boolean;
  onEntered?: (member: MemberProfile) => void;
  onProfileUpdated?: (member: MemberProfile) => void;
  onMemberUpdated?: (member: MemberProfile) => void;
  onOpenPaymentSetup?: () => void;
  onCancel?: () => void;
}

export const CommunityEntryGate: React.FC<CommunityEntryGateProps> = ({
  initialProfile,
  initialNotice = null,
  isModal = false,
  onEntered,
  onProfileUpdated,
  onMemberUpdated,
  onOpenPaymentSetup,
  onCancel,
}) => {
  const {
    firebaseUser,
    authReady,
    signingIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutFirebase,
  } = useFirebase();

  const [checkingAccount, setCheckingAccount] = useState(false);
  const [isFirstMember, setIsFirstMember] = useState(false);
  const [banDetails, setBanDetails] = useState<BanDetails | null>(null);

  const [communityCode, setCommunityCode] = useState('');
  const [fullName, setFullName] = useState(initialProfile?.fullName || '');
  const [bio, setBio] = useState(initialProfile?.bio || '');
  const [avatarDraft, setAvatarDraft] = useState<string>(initialProfile?.avatarUrl || '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice || null);

  const [showNameRequestPopup, setShowNameRequestPopup] = useState(false);
  const [requestingNameChange, setRequestingNameChange] = useState(false);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);

  // Camera-only animated avatar studio (inside Edit Profile pencil flow)
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [generatingAvatar, setGeneratingAvatar] = useState(false);
  const [generatedAvatarPreview, setGeneratedAvatarPreview] = useState<string | null>(null);
  const [avatarStudioError, setAvatarStudioError] = useState<string | null>(null);

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const canEditName = !isModal || Boolean(initialProfile?.nameChangeApproved);
  const isNamePending = Boolean(isModal && initialProfile?.nameChangePending);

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
        'Live camera is not supported in this browser. Profile picture can only be created with a live camera selfie.'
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
        'Camera permission denied or unavailable. Please allow camera access to take a selfie.'
      );
    }
  }, [stopAvatarCamera]);

  useEffect(() => {
    if (showAvatarStudio && !generatedAvatarPreview && !generatingAvatar) {
      void startAvatarCamera();
    } else if (!showAvatarStudio) {
      stopAvatarCamera();
    }
  }, [showAvatarStudio, generatedAvatarPreview, generatingAvatar, startAvatarCamera, stopAvatarCamera]);

  useEffect(() => {
    return () => {
      stopAvatarCamera();
    };
  }, [stopAvatarCamera]);

  useEffect(() => {
    if (initialNotice) {
      setError(initialNotice);
    }
  }, [initialNotice]);

  useEffect(() => {
    if (authError) {
      setError(authError);
    }
  }, [authError]);

  useEffect(() => {
    if (isModal && initialProfile) {
      setFullName(initialProfile.fullName || '');
      setBio(initialProfile.bio || '');
      setAvatarDraft(initialProfile.avatarUrl || '');
    }
  }, [
    isModal,
    initialProfile?.id,
    initialProfile?.fullName,
    initialProfile?.bio,
    initialProfile?.avatarUrl,
    initialProfile?.nameChangeApproved,
  ]);

  const inspectSignedInAccount = useCallback(async () => {
    if (isModal || !authReady || !firebaseUser) return;
    if (!auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
      setCheckingAccount(false);
      return;
    }
    setCheckingAccount(true);
    setError(null);
    setBanDetails(null);
    try {
      const ban = await fetchOwnBanDetails(firebaseUser.uid);
      if (ban) {
        setBanDetails(ban);
        setError(ban.reason);
        return;
      }

      const existing = await fetchOwnMemberAndEmail(firebaseUser.uid);
      if (existing) {
        onEntered?.(existing);
        return;
      }

      const status = await checkCommunityStatus();
      const first = !status.initialized;
      setIsFirstMember(first);
      setFullName((prev) => prev || firebaseUser.displayName || '');
      if (first) {
        setCommunityCode((prev) => prev || generateCommunityCode());
      } else {
        setCommunityCode('');
      }
    } catch (err) {
      setError(
        extractFriendlyFirestoreMessage(err, 'Could not check your community account.')
      );
    } finally {
      setCheckingAccount(false);
    }
  }, [authReady, firebaseUser, isModal, onEntered]);

  // Whenever Google auth succeeds in gate mode, check if user already has a permanent profile
  useEffect(() => {
    if (isModal || !authReady) return;
    if (!firebaseUser) {
      setCheckingAccount(false);
      setBanDetails(null);
      return;
    }

    let cancelled = false;
    const run = async () => {
      if (!auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
        setCheckingAccount(false);
        return;
      }
      setCheckingAccount(true);
      setError(null);
      setBanDetails(null);
      try {
        const ban = await fetchOwnBanDetails(firebaseUser.uid);
        if (cancelled) return;
        if (ban) {
          setBanDetails(ban);
          setError(ban.reason);
          return;
        }

        const existing = await fetchOwnMemberAndEmail(firebaseUser.uid);
        if (cancelled) return;
        if (existing) {
          onEntered?.(existing);
          return;
        }

        const status = await checkCommunityStatus();
        if (cancelled) return;
        const first = !status.initialized;
        setIsFirstMember(first);
        setFullName((prev) => prev || firebaseUser.displayName || '');
        if (first) {
          setCommunityCode((prev) => prev || generateCommunityCode());
        } else {
          setCommunityCode('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            extractFriendlyFirestoreMessage(err, 'Could not check your community account.')
          );
        }
      } finally {
        if (!cancelled) setCheckingAccount(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, isModal, onEntered]);

  const handleGoogleLogin = async () => {
    setError(null);
    clearAuthError();
    await signInWithGoogle();
  };

  const handleSwitchGoogleAccount = async () => {
    setError(null);
    setBanDetails(null);
    clearAuthError();
    await signOutFirebase();
  };

  const handleSubmitNameRequest = async () => {
    if (!initialProfile || requestingNameChange) return;
    setRequestingNameChange(true);
    setError(null);
    try {
      const updated = await submitNameChangeRequest(initialProfile);
      onMemberUpdated?.(updated);
      setRequestNotice(
        'Name change request submitted. You can edit your name once the Founder approves it.'
      );
      setShowNameRequestPopup(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not submit your name change request.'
      );
      setShowNameRequestPopup(false);
    } finally {
      setRequestingNameChange(false);
    }
  };

  const galleryInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleCloseAvatarStudio = () => {
    stopAvatarCamera();
    setGeneratedAvatarPreview(null);
    setAvatarStudioError(null);
    setCameraError(null);
    setShowAvatarStudio(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isModal && initialProfile) {
      const cleanName = fullName.trim();
      if (canEditName && cleanName.length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }

      const currentSavedAvatar = initialProfile.avatarUrl || '';
      const avatarChanged = avatarDraft !== currentSavedAvatar;

      setSubmitting(true);
      try {
        const updated = await updateOwnProfile({
          member: initialProfile,
          fullName: canEditName ? cleanName : initialProfile.fullName,
          bio: bio.trim(),
          avatarUrl: avatarChanged ? avatarDraft : undefined,
        });
        onProfileUpdated?.(updated);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Could not update your profile.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!firebaseUser) {
      setError('Please sign in with Google first.');
      return;
    }

    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    const cleanCode = normalizeCommunityCode(communityCode);
    if (cleanCode.length < 4) {
      setError(
        isFirstMember
          ? 'Please create a Group / Community Code (at least 4 characters).'
          : 'Please enter the Group / Community Code from the Founder.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const email = firebaseUser.email || `${firebaseUser.uid}@google.local`;
      const member = isFirstMember
        ? await createFounderCommunity({
            uid: firebaseUser.uid,
            email,
            fullName: cleanName,
            bio: bio.trim(),
            communityCode: cleanCode,
          })
        : await joinMemberWithCode({
            uid: firebaseUser.uid,
            email,
            fullName: cleanName,
            bio: bio.trim(),
            communityCode: cleanCode,
          });
      onEntered?.(member);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete your community setup.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isModal && authReady && !checkingAccount && firebaseUser && banDetails) {
    return (
      <BannedAppealScreen
        uid={firebaseUser.uid}
        email={firebaseUser.email || `${firebaseUser.uid}@google.local`}
        displayName={firebaseUser.displayName}
        banDetails={banDetails}
        onLogout={handleSwitchGoogleAccount}
        onBanLifted={inspectSignedInAccount}
      />
    );
  }

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/70 backdrop-blur-xs overflow-y-auto'
          : 'min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-[#E4D8FA] via-[#DDD0F4] to-[#D1C0F0] dark:from-[#22153D] dark:via-[#1E1336] dark:to-[#180E2E] overflow-y-auto'
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BeepBoopIcon
              size={34}
              variant="brand"
              className="shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-xl font-semibold text-[#210F3F] dark:text-white truncate">
                  BeepBoop
                </h1>
                <VerifiedBadge size={17} />
              </div>
              <p className="text-xs text-purple-700 dark:text-purple-300 truncate">
                Community Chat
              </p>
            </div>
          </div>

          {isModal && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close modal"
              className="p-2 rounded-xl text-purple-700 dark:text-purple-300 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        {isModal ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h2 className="text-base font-semibold text-[#210F3F] dark:text-white">
                  Edit Your Profile
                </h2>
                <p className="text-xs text-[#442874] dark:text-purple-200/85 leading-relaxed">
                  Role: {initialProfile?.roleTitle || 'Member'}
                </p>
              </div>
              {avatarDraft !== (initialProfile?.avatarUrl || '') && (
                <span className="px-2 py-1 rounded-lg bg-purple-600/15 dark:bg-purple-400/20 text-[10px] font-semibold text-purple-800 dark:text-purple-200 shrink-0">
                  Avatar unsaved
                </span>
              )}
            </div>

            {/* Optional Camera-Only Animated Avatar Card (Pencil Icon Entry) */}
            <div className="p-3.5 rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DFD2F7]/90 dark:bg-[#312056] flex items-center gap-3.5">
              <div className="relative shrink-0">
                {avatarDraft ? (
                  <img
                    src={avatarDraft}
                    alt={`${fullName || initialProfile?.fullName || 'Member'} animated avatar`}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover ring-2 ring-purple-500/70 dark:ring-purple-300/60 shadow-sm"
                  />
                ) : (
                  <div
                    className={`w-16 h-16 rounded-full ${getAvatarColorClass(
                      initialProfile?.avatarColor
                    )} font-semibold text-xl flex items-center justify-center ring-2 ring-purple-400/45 shadow-sm`}
                  >
                    {getFirstLetter(fullName || initialProfile?.fullName)}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAvatarStudioError(null);
                    setGeneratedAvatarPreview(null);
                    setShowAvatarStudio(true);
                  }}
                  aria-label="Create animated profile picture using camera"
                  title="Click selfie to create animated avatar"
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white border-2 border-[#DFD2F7] dark:border-[#312056] flex items-center justify-center shadow-md transition-transform hover:scale-105 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-semibold text-[#210F3F] dark:text-white">
                  Profile Picture
                </div>
                <p className="text-[11px] text-[#442874] dark:text-purple-200/80 leading-snug">
                  Tap the pencil icon to take a live selfie or choose a photo from your gallery.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarStudioError(null);
                      setGeneratedAvatarPreview(null);
                      setShowAvatarStudio(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{avatarDraft ? 'Change Photo' : 'Click Picture'}</span>
                  </button>
                  {avatarDraft && (
                    <button
                      type="button"
                      onClick={() => setAvatarDraft('')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-300 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Linked Google Email */}
            <div className="px-3.5 py-2.5 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#DFD2F7]/80 dark:bg-[#312056] flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 text-[#2B174D] dark:text-purple-100 min-w-0">
                <Mail className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                <span className="truncate font-medium">
                  {initialProfile?.email || firebaseUser?.email || 'Google Account'}
                </span>
              </span>
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                Google Verified
              </span>
            </div>

            {/* Full Name (Locked behind Founder approval in Edit Mode) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="beepboop-full-name"
                  className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
                >
                  Full Name
                </label>
                {!canEditName && (
                  <button
                    type="button"
                    onClick={() => setShowNameRequestPopup(true)}
                    className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    {isNamePending ? 'Pending Approval' : 'Request Change'}
                  </button>
                )}
                {canEditName && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <Unlock className="w-3 h-3" />
                    <span>Approved (1-Time Edit)</span>
                  </span>
                )}
              </div>

              <div className="relative">
                <User className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="beepboop-full-name"
                  type="text"
                  required={canEditName}
                  autoFocus={canEditName}
                  readOnly={!canEditName}
                  value={fullName}
                  onClick={() => {
                    if (!canEditName) {
                      setShowNameRequestPopup(true);
                    }
                  }}
                  onChange={(e) => {
                    if (!canEditName) return;
                    setFullName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter your name"
                  className={`w-full pl-10 pr-11 py-2.5 rounded-xl text-sm border outline-none transition-colors ${
                    canEditName
                      ? 'bg-[#DFD2F7] dark:bg-[#332258] border-purple-400/35 dark:border-purple-300/20 focus:border-purple-500 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50'
                      : 'bg-[#D7C7F5]/75 dark:bg-[#241640] border-purple-400/25 dark:border-purple-300/15 text-[#3B2168] dark:text-purple-200/80 cursor-pointer'
                  }`}
                />

                <button
                  type="button"
                  onClick={() => {
                    if (!canEditName) {
                      setShowNameRequestPopup(true);
                    }
                  }}
                  aria-label={
                    canEditName
                      ? 'Name editing unlocked for one-time update'
                      : 'Name editing locked. Click to request name change.'
                  }
                  className={`absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                    canEditName
                      ? 'text-emerald-600 dark:text-emerald-400 cursor-default'
                      : 'text-purple-700 dark:text-purple-200 hover:bg-purple-400/25 cursor-pointer'
                  }`}
                >
                  {canEditName ? (
                    <Unlock className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                </button>
              </div>

              {canEditName && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-red-500/40 bg-red-500/12 text-[11px] font-medium text-red-700 dark:text-red-300 leading-relaxed">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Warning: You can edit your name only once. If you enter an
                    incorrect name, you will have to submit a request again.
                  </span>
                </div>
              )}

              {!canEditName && isNamePending && (
                <p className="text-[11px] text-purple-700 dark:text-purple-300">
                  Your name change request is pending approval from the Community Founder.
                </p>
              )}

              {requestNotice && (
                <div className="px-3 py-2 rounded-xl border border-purple-500/35 bg-purple-500/15 text-[11px] text-[#210F3F] dark:text-purple-100">
                  {requestNotice}
                </div>
              )}
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <label
                htmlFor="beepboop-bio"
                className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
              >
                About / Bio (Optional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="beepboop-bio"
                  type="text"
                  maxLength={120}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="A short note about you…"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#DFD2F7] dark:bg-[#332258] border border-purple-400/35 dark:border-purple-300/20 focus:border-purple-500 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50 outline-none transition-colors"
                />
              </div>
            </div>

            {/* Payment Method (UPI & Banking) Option */}
            {onOpenPaymentSetup && (
              <button
                type="button"
                onClick={() => onOpenPaymentSetup()}
                className="w-full p-3.5 rounded-2xl border border-emerald-500/35 dark:border-emerald-400/25 bg-emerald-500/10 dark:bg-emerald-950/30 hover:bg-emerald-500/15 dark:hover:bg-emerald-950/45 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#210F3F] dark:text-white">
                        Payment Method (UPI &amp; Banking)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          initialProfile?.paymentConfigured
                            ? 'bg-emerald-600/20 text-emerald-800 dark:text-emerald-300'
                            : 'bg-purple-600/15 text-purple-800 dark:text-purple-200'
                        }`}
                      >
                        {initialProfile?.paymentConfigured ? 'Configured' : 'Set Up'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#442874] dark:text-purple-200/80 truncate">
                      {initialProfile?.paymentConfigured
                        ? 'Private UPI & bank details saved · Tap to view or update'
                        : 'Add your private UPI ID to send & receive real-time payments'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-emerald-700 dark:text-emerald-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            )}

            {error && (
              <div className="px-3.5 py-2 rounded-xl border border-red-500/35 bg-red-500/15 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}

            <div className="pt-1 flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Synced with Firestore</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
              >
                <span>{submitting ? 'Saving…' : 'Save Profile'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        ) : !authReady || checkingAccount ? (
          <div className="p-8 text-center flex flex-col items-center justify-center">
            <BeepBoopLoader
              size={72}
              label={
                !authReady
                  ? 'Connecting to Firebase…'
                  : 'Loading your permanent BeepBoop account…'
              }
            />
          </div>
        ) : !firebaseUser ? (
          <div className="p-6 space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#210F3F] dark:text-white">
                Sign In with Google
              </h2>
              <p className="text-xs text-[#442874] dark:text-purple-200/85 leading-relaxed">
                Sign in with your Google account for a permanent profile saved in Firestore. Returning accounts enter immediately without needing any code again.
              </p>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl border border-red-500/35 bg-red-500/15 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleLogin()}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl text-sm font-semibold bg-white text-[#210F3F] hover:bg-purple-50 border border-purple-400/40 dark:border-purple-300/25 shadow-sm transition-colors disabled:opacity-55 cursor-pointer"
            >
              <svg
                aria-hidden="true"
                className="w-4 h-4 shrink-0"
                viewBox="0 0 24 24"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Real-time Google Auth · Permanent Database Account</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Signed-in Google Account strip */}
            <div className="px-3.5 py-2.5 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#DFD2F7]/85 dark:bg-[#312056] flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                <span className="truncate font-medium text-[#210F3F] dark:text-white">
                  {firebaseUser.email}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleSwitchGoogleAccount()}
                className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline shrink-0 cursor-pointer"
              >
                Switch
              </button>
            </div>

            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#210F3F] dark:text-white">
                {isFirstMember
                  ? 'Set Up Community & Founder Profile'
                  : 'Complete Member Profile'}
              </h2>
              <p className="text-xs text-[#442874] dark:text-purple-200/85 leading-relaxed">
                {isFirstMember
                  ? 'You are starting this BeepBoop community. No entry code is needed for you—add your name, bio, and create a Group Code for future members.'
                  : 'Enter the Group Code held by the Community Founder, then add your name and bio.'}
              </p>
            </div>

            {/* Automatic Role Indicator */}
            <div className="px-3.5 py-2.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DFD2F7] dark:bg-[#332258] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-200">
                Assigned Role
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#210F3F] dark:text-white">
                <span>{isFirstMember ? 'Community Founder' : 'Member'}</span>
                {isFirstMember && <VerifiedBadge size={14} />}
              </span>
            </div>

            {/* Group / Community Code: Founder creates it once; subsequent users must enter it */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="beepboop-community-code"
                  className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
                >
                  {isFirstMember
                    ? 'Create Group / Community Code'
                    : 'Group / Community Code'}
                </label>
                {isFirstMember && (
                  <button
                    type="button"
                    onClick={() => setCommunityCode(generateCommunityCode())}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="beepboop-community-code"
                  type="text"
                  required
                  maxLength={32}
                  value={communityCode}
                  onChange={(e) => {
                    setCommunityCode(e.target.value.toUpperCase());
                    setError(null);
                  }}
                  placeholder={
                    isFirstMember
                      ? 'Create a Group Code (e.g. BB-GAMA-01)'
                      : 'Enter Founder Group Code'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm font-mono tracking-wider uppercase bg-[#DFD2F7] dark:bg-[#332258] border border-purple-400/35 dark:border-purple-300/20 focus:border-purple-500 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50 outline-none transition-colors"
                />
              </div>
              {isFirstMember && (
                <p className="text-[11px] text-[#442874] dark:text-purple-200/75">
                  This code stays stored for you in the Sidebar so you can invite members anytime.
                </p>
              )}
            </div>

            {/* Full Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="beepboop-full-name"
                className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="beepboop-full-name"
                  type="text"
                  required
                  maxLength={50}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#DFD2F7] dark:bg-[#332258] border border-purple-400/35 dark:border-purple-300/20 focus:border-purple-500 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50 outline-none transition-colors"
                />
              </div>
            </div>

            {/* Short Bio */}
            <div className="space-y-1.5">
              <label
                htmlFor="beepboop-bio"
                className="block text-xs font-semibold text-[#2B174D] dark:text-purple-200"
              >
                About / Bio (Optional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-purple-600 dark:text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="beepboop-bio"
                  type="text"
                  maxLength={120}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="A short note about you…"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-[#DFD2F7] dark:bg-[#332258] border border-purple-400/35 dark:border-purple-300/20 focus:border-purple-500 text-[#210F3F] dark:text-white placeholder:text-purple-600/60 dark:placeholder:text-purple-300/50 outline-none transition-colors"
                />
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2 rounded-xl border border-red-500/35 bg-red-500/15 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Saved permanently in Firestore</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
              >
                <span>
                  {submitting
                    ? 'Creating Account…'
                    : isFirstMember
                      ? 'Create Community'
                      : 'Join as Member'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </motion.div>

      {/* Nested Popup: Live Selfie or Gallery Picker */}
      <AnimatePresence>
        {isModal && showAvatarStudio && (
          <div
            className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#140B27]/80 backdrop-blur-sm"
            onClick={handleCloseAvatarStudio}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="Update Profile Picture"
              className="w-full max-w-sm rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#EAE2FB] dark:bg-[#291A48] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-purple-700 text-white dark:bg-purple-500 flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                      {generatedAvatarPreview ? 'Profile Picture Preview' : 'Click Live Selfie or Choose Gallery'}
                    </h3>
                    <p className="text-[11px] text-purple-700 dark:text-purple-300">
                      Circular preview frame
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseAvatarStudio}
                  aria-label="Close camera modal"
                  className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/45 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col items-center justify-center">
                {generatedAvatarPreview ? (
                  <div className="relative w-52 h-52 rounded-full overflow-hidden ring-4 ring-purple-500/75 dark:ring-purple-300/65 shadow-xl bg-[#DFD2F7] dark:bg-[#1E1336]">
                    <img
                      src={generatedAvatarPreview}
                      alt="Profile picture preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : cameraError ? (
                  <div className="w-full rounded-2xl border border-red-500/35 bg-red-500/12 p-4 text-center space-y-3">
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
                  <div className="relative w-56 h-56 rounded-full overflow-hidden ring-4 ring-purple-500/60 dark:ring-purple-300/50 shadow-xl bg-[#180E2E]">
                    <video
                      ref={cameraVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    {!cameraReady && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#180E2E]/85 text-purple-100 text-xs">
                        <Loader2 className="w-6 h-6 animate-spin" />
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

              <p className="text-[11px] text-center text-[#442874] dark:text-purple-200/80 leading-relaxed">
                {generatedAvatarPreview
                  ? 'Click Save to apply your new profile picture or click the cross icon to retake/choose another.'
                  : 'Center your face in the circle or click the gallery icon to pick a photo.'}
              </p>

              <input
                type="file"
                ref={galleryInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleGallerySelect}
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                {generatedAvatarPreview ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedAvatarPreview(null);
                        setAvatarStudioError(null);
                        void startAvatarCamera();
                      }}
                      aria-label="Discard photo and retake or choose again"
                      className="p-2.5 rounded-xl border border-purple-400/40 dark:border-purple-300/25 text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      title="Discard and retake / choose another"
                    >
                      <X className="w-5 h-5 text-red-600 dark:text-red-300" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarDraft(generatedAvatarPreview);
                        handleCloseAvatarStudio();
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer shadow-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      aria-label="Choose photo from gallery"
                      className="p-2.5 rounded-xl border border-purple-400/40 dark:border-purple-300/25 text-purple-700 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      title="Choose from Gallery"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!cameraReady || Boolean(cameraError)}
                      onClick={handleCaptureSelfieDirect}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-45 transition-colors cursor-pointer shadow-xs"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Click Picture</span>
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Nested Popup: Request Founder Permission to Change Locked Name */}
      <AnimatePresence>
        {isModal && showNameRequestPopup && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#140B27]/75 backdrop-blur-xs"
            onClick={() => setShowNameRequestPopup(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="Submit Name Change Request"
              className="w-full max-w-sm rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#EAE2FB] dark:bg-[#291A48] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-purple-700 text-white dark:bg-purple-500 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                      Name Editing Is Locked
                    </h3>
                    <p className="text-[11px] text-purple-700 dark:text-purple-300">
                      Founder approval required
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNameRequestPopup(false)}
                  aria-label="Close popup"
                  className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/45 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[#442874] dark:text-purple-100/90">
                {isNamePending
                  ? 'Your name-change request has already been sent. Please wait for the Community Founder to accept your request. You will receive a notification once it is approved.'
                  : 'Submit a request by clicking Next below. Once your request is accepted by the Community Founder, you will be able to change your name once.'}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNameRequestPopup(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#442874] dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {isNamePending ? 'Close' : 'Cancel'}
                </button>

                {!isNamePending && (
                  <button
                    type="button"
                    disabled={requestingNameChange}
                    onClick={() => void handleSubmitNameRequest()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span>{requestingNameChange ? 'Sending…' : 'Next'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {!isModal && <PoweredByEcoFooter className="mt-4" />}
    </div>
  );
};
