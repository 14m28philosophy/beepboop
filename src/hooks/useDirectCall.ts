import { useCallback, useEffect, useRef, useState } from 'react';
import type { DirectCallMode, MemberProfile } from '../types/chat';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export type DirectCallStatus = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active';

interface UseDirectCallOptions {
  currentMember: MemberProfile | null;
  memberById: Record<string, MemberProfile>;
  sendWsMessage: (payload: Record<string, unknown>) => boolean;
  onCallEnded?: (info: {
    peerId: string;
    peerName: string;
    mode: DirectCallMode;
    durationSec: number;
    wasConnected: boolean;
  }) => void;
}

export function useDirectCall({
  currentMember,
  memberById,
  sendWsMessage,
  onCallEnded,
}: UseDirectCallOptions) {
  const [callStatus, setCallStatus] = useState<DirectCallStatus>('idle');
  const [callMode, setCallMode] = useState<DirectCallMode>('audio');
  const [callId, setCallId] = useState<string | null>(null);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraEnabled, setIsCameraEnabled] = useState(true);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [peerMicMuted, setPeerMicMuted] = useState(false);
  const [peerCameraEnabled, setPeerCameraEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [canFlipCamera, setCanFlipCamera] = useState(false);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [callError, setCallError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const callModeRef = useRef<DirectCallMode>('audio');
  const callStatusRef = useRef<DirectCallStatus>('idle');
  const connectedAtMsRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const currentMemberRef = useRef<MemberProfile | null>(currentMember);
  const onCallEndedRef = useRef(onCallEnded);
  const memberByIdRef = useRef(memberById);

  currentMemberRef.current = currentMember;
  onCallEndedRef.current = onCallEnded;
  memberByIdRef.current = memberById;
  callIdRef.current = callId;
  peerIdRef.current = peerId;
  callModeRef.current = callMode;
  callStatusRef.current = callStatus;

  const detectFlipCapability = useCallback(async () => {
    try {
      const devices = navigator.mediaDevices?.enumerateDevices
        ? await navigator.mediaDevices.enumerateDevices()
        : [];
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      setCanFlipCamera(videoInputs.length >= 2 || isCoarsePointer);
    } catch {
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      setCanFlipCamera(isCoarsePointer);
    }
  }, []);

  useEffect(() => {
    void detectFlipCapability();
  }, [detectFlipCapability]);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cleanupMediaAndPc = useCallback(() => {
    stopTimer();
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      localStreamRef.current = null;
    }
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setIsMicMuted(false);
    setIsCameraEnabled(true);
    setIsSpeakerMuted(false);
    setPeerMicMuted(false);
    setPeerCameraEnabled(true);
    setFacingMode('user');
    setCallDurationSec(0);
    setCallStatus('idle');
    setCallId(null);
    setPeerId(null);
    connectedAtMsRef.current = null;
  }, [stopTimer]);

  const finalizeCallSession = useCallback(
    (emitLog: boolean) => {
      const activePeerId = peerIdRef.current;
      const activeMode = callModeRef.current;
      const wasConnected = connectedAtMsRef.current !== null;
      const durSec = wasConnected
        ? Math.max(1, Math.round((Date.now() - connectedAtMsRef.current!) / 1000))
        : 0;

      cleanupMediaAndPc();

      if (emitLog && activePeerId && onCallEndedRef.current) {
        const peerName = memberByIdRef.current[activePeerId]?.fullName || 'Member';
        onCallEndedRef.current({
          peerId: activePeerId,
          peerName,
          mode: activeMode,
          durationSec: durSec,
          wasConnected,
        });
      }
    },
    [cleanupMediaAndPc]
  );

  const createPeerConnection = useCallback(
    (targetCallId: string, targetPeerId: string, stream: MediaStream): RTCPeerConnection => {
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsMessage({
            type: 'dm:call:signal',
            callId: targetCallId,
            toMemberId: targetPeerId,
            signal: {
              kind: 'ice',
              candidate: event.candidate.toJSON(),
            },
          });
        }
      };

      pc.ontrack = (event) => {
        const incomingStream = event.streams[0];
        if (incomingStream) {
          setRemoteStream(incomingStream);
        } else {
          setRemoteStream((prev) => {
            const next = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
            next.addTrack(event.track);
            return next;
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          if (connectedAtMsRef.current === null) {
            connectedAtMsRef.current = Date.now();
            setCallDurationSec(0);
            stopTimer();
            timerRef.current = window.setInterval(() => {
              if (connectedAtMsRef.current !== null) {
                setCallDurationSec(
                  Math.max(0, Math.floor((Date.now() - connectedAtMsRef.current) / 1000))
                );
              }
            }, 1000);
          }
          setCallStatus('active');
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          finalizeCallSession(false);
        }
      };

      return pc;
    },
    [finalizeCallSession, sendWsMessage, stopTimer]
  );

  const captureMedia = useCallback(
    async (mode: DirectCallMode, camFacing: 'user' | 'environment'): Promise<MediaStream> => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone/camera permissions require a supported browser context.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video:
          mode === 'video'
            ? {
                facingMode: camFacing,
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }
            : false,
      });
      await detectFlipCapability();
      return stream;
    },
    [detectFlipCapability]
  );

  const startDirectCall = useCallback(
    async (peer: MemberProfile, mode: DirectCallMode) => {
      if (!currentMember || callStatusRef.current !== 'idle') return;
      if (peer.availabilityStatus === 'dnd') {
        setCallError(`${peer.fullName} is on Do Not Disturb right now.`);
        return;
      }
      setCallError(null);
      const newCallId = `dmcall_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const stream = await captureMedia(mode, 'user');
        localStreamRef.current = stream;
        setLocalStream(stream);
        setCallMode(mode);
        setFacingMode('user');
        setIsCameraEnabled(mode === 'video');
        setPeerCameraEnabled(mode === 'video');
        setCallId(newCallId);
        setPeerId(peer.id);
        callIdRef.current = newCallId;
        peerIdRef.current = peer.id;
        callModeRef.current = mode;
        setCallStatus('outgoing');

        createPeerConnection(newCallId, peer.id, stream);

        const threadId = [currentMember.id, peer.id].sort().join('__');
        const sent = sendWsMessage({
          type: 'dm:call:invite',
          callId: newCallId,
          threadId,
          toMemberId: peer.id,
          mode,
        });
        if (!sent) {
          throw new Error('Real-time call server is currently disconnected.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to start call.';
        setCallError(msg);
        cleanupMediaAndPc();
      }
    },
    [captureMedia, cleanupMediaAndPc, createPeerConnection, currentMember, sendWsMessage]
  );

  const acceptIncomingCall = useCallback(async () => {
    const activeCallId = callIdRef.current;
    const activePeerId = peerIdRef.current;
    const activeMode = callModeRef.current;
    if (!activeCallId || !activePeerId || callStatusRef.current !== 'incoming') return;

    setCallError(null);
    setCallStatus('connecting');
    try {
      const stream = await captureMedia(activeMode, 'user');
      localStreamRef.current = stream;
      setLocalStream(stream);
      setFacingMode('user');
      setIsCameraEnabled(activeMode === 'video');

      createPeerConnection(activeCallId, activePeerId, stream);
      sendWsMessage({
        type: 'dm:call:accept',
        callId: activeCallId,
        toMemberId: activePeerId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone or camera access denied.';
      setCallError(msg);
      sendWsMessage({
        type: 'dm:call:decline',
        callId: activeCallId,
        toMemberId: activePeerId,
        reason: 'Media permission denied',
      });
      cleanupMediaAndPc();
    }
  }, [captureMedia, cleanupMediaAndPc, createPeerConnection, sendWsMessage]);

  const declineIncomingCall = useCallback(
    (reason = 'Declined') => {
      const activeCallId = callIdRef.current;
      const activePeerId = peerIdRef.current;
      if (activeCallId && activePeerId) {
        sendWsMessage({
          type: 'dm:call:decline',
          callId: activeCallId,
          toMemberId: activePeerId,
          reason,
        });
      }
      cleanupMediaAndPc();
    },
    [cleanupMediaAndPc, sendWsMessage]
  );

  const endDirectCall = useCallback(() => {
    const activeCallId = callIdRef.current;
    const activePeerId = peerIdRef.current;
    const wasOutgoing = callStatusRef.current === 'outgoing';
    if (activeCallId && activePeerId) {
      sendWsMessage({
        type: 'dm:call:end',
        callId: activeCallId,
        toMemberId: activePeerId,
      });
    }
    finalizeCallSession(!wasOutgoing);
  }, [finalizeCallSession, sendWsMessage]);

  const toggleMicMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setIsMicMuted((prev) => {
      const next = !prev;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      if (callIdRef.current && peerIdRef.current) {
        sendWsMessage({
          type: 'dm:call:state',
          callId: callIdRef.current,
          toMemberId: peerIdRef.current,
          micMuted: next,
        });
      }
      return next;
    });
  }, [sendWsMessage]);

  const toggleCameraEnabled = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || callModeRef.current !== 'video') return;
    setIsCameraEnabled((prev) => {
      const next = !prev;
      stream.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
      if (callIdRef.current && peerIdRef.current) {
        sendWsMessage({
          type: 'dm:call:state',
          callId: callIdRef.current,
          toMemberId: peerIdRef.current,
          cameraEnabled: next,
        });
      }
      return next;
    });
  }, [sendWsMessage]);

  const flipCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    if (!stream || callModeRef.current !== 'video' || !navigator.mediaDevices?.getUserMedia) return;

    const nextFacing: 'user' | 'environment' =
      facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextCamStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      const newVideoTrack = nextCamStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = isCameraEnabled;

      const oldVideoTrack = stream.getVideoTracks()[0];
      if (pc) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(newVideoTrack);
        }
      }
      if (oldVideoTrack) {
        stream.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      stream.addTrack(newVideoTrack);
      setLocalStream(new MediaStream(stream.getTracks()));
      setFacingMode(nextFacing);
    } catch (err) {
      setCallError(
        err instanceof Error ? err.message : 'Unable to switch camera on this device.'
      );
    }
  }, [facingMode, isCameraEnabled]);

  const toggleSpeakerMute = useCallback(() => {
    setIsSpeakerMuted((prev) => !prev);
  }, []);

  const handleDirectCallWsMessage = useCallback(
    async (data: Record<string, unknown>) => {
      const msgType = typeof data.type === 'string' ? data.type : '';
      const fromId = typeof data.fromMemberId === 'string' ? data.fromMemberId : '';
      const msgCallId = typeof data.callId === 'string' ? data.callId : '';

      if (msgType === 'dm:call:invite') {
        if (!fromId || !msgCallId) return;
        const me = currentMemberRef.current;
        if (!me || me.availabilityStatus === 'dnd' || callStatusRef.current !== 'idle') {
          sendWsMessage({
            type: 'dm:call:decline',
            callId: msgCallId,
            toMemberId: fromId,
            reason: me?.availabilityStatus === 'dnd' ? 'Do Not Disturb' : 'Busy on another call',
          });
          return;
        }
        const incomingMode: DirectCallMode = data.mode === 'video' ? 'video' : 'audio';
        setCallId(msgCallId);
        setPeerId(fromId);
        callIdRef.current = msgCallId;
        peerIdRef.current = fromId;
        setCallMode(incomingMode);
        callModeRef.current = incomingMode;
        setPeerCameraEnabled(incomingMode === 'video');
        setCallError(null);
        setCallStatus('incoming');
        return;
      }

      if (msgType === 'dm:call:accept') {
        if (msgCallId !== callIdRef.current || !pcRef.current) return;
        setCallStatus('connecting');
        try {
          const offer = await pcRef.current.createOffer();
          await pcRef.current.setLocalDescription(offer);
          sendWsMessage({
            type: 'dm:call:signal',
            callId: msgCallId,
            toMemberId: fromId,
            signal: {
              kind: 'offer',
              sdp: offer.sdp,
            },
          });
        } catch (err) {
          setCallError(err instanceof Error ? err.message : 'Failed to negotiate call.');
          cleanupMediaAndPc();
        }
        return;
      }

      if (msgType === 'dm:call:decline') {
        if (msgCallId !== callIdRef.current) return;
        const reason = typeof data.reason === 'string' ? data.reason : 'Call declined';
        setCallError(reason);
        cleanupMediaAndPc();
        return;
      }

      if (msgType === 'dm:call:peer_status') {
        if (msgCallId !== callIdRef.current) return;
        if (data.online === false) {
          const targetName = memberByIdRef.current[peerIdRef.current || '']?.fullName || 'Member';
          setCallError(`${targetName} is currently offline.`);
          cleanupMediaAndPc();
        }
        return;
      }

      if (msgType === 'dm:call:end') {
        if (msgCallId !== callIdRef.current) return;
        finalizeCallSession(false);
        return;
      }

      if (msgType === 'dm:call:state') {
        if (msgCallId !== callIdRef.current) return;
        if (typeof data.micMuted === 'boolean') setPeerMicMuted(data.micMuted);
        if (typeof data.cameraEnabled === 'boolean') setPeerCameraEnabled(data.cameraEnabled);
        return;
      }

      if (msgType === 'dm:call:signal') {
        if (msgCallId !== callIdRef.current || !pcRef.current) return;
        const signal = data.signal as Record<string, unknown> | undefined;
        if (!signal) return;
        const pc = pcRef.current;

        try {
          if (signal.kind === 'offer' && typeof signal.sdp === 'string') {
            await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
            for (const candidate of pendingIceRef.current) {
              await pc.addIceCandidate(candidate).catch(() => {});
            }
            pendingIceRef.current = [];
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendWsMessage({
              type: 'dm:call:signal',
              callId: msgCallId,
              toMemberId: fromId,
              signal: {
                kind: 'answer',
                sdp: answer.sdp,
              },
            });
          } else if (signal.kind === 'answer' && typeof signal.sdp === 'string') {
            await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
            for (const candidate of pendingIceRef.current) {
              await pc.addIceCandidate(candidate).catch(() => {});
            }
            pendingIceRef.current = [];
          } else if (signal.kind === 'ice' && signal.candidate) {
            const ice = signal.candidate as RTCIceCandidateInit;
            if (pc.remoteDescription) {
              await pc.addIceCandidate(ice).catch(() => {});
            } else {
              pendingIceRef.current.push(ice);
            }
          }
        } catch {
          // Ignore transient ICE/SDP negotiation race
        }
      }
    },
    [cleanupMediaAndPc, finalizeCallSession, sendWsMessage]
  );

  useEffect(() => {
    return () => {
      cleanupMediaAndPc();
    };
  }, [cleanupMediaAndPc]);

  const peerMember = peerId ? memberById[peerId] || null : null;

  return {
    callStatus,
    callMode,
    callId,
    peerMember,
    localStream,
    remoteStream,
    isMicMuted,
    isCameraEnabled,
    isSpeakerMuted,
    peerMicMuted,
    peerCameraEnabled,
    facingMode,
    canFlipCamera,
    callDurationSec,
    callError,
    clearCallError: () => setCallError(null),
    startDirectCall,
    acceptIncomingCall,
    declineIncomingCall,
    endDirectCall,
    toggleMicMute,
    toggleCameraEnabled,
    flipCamera,
    toggleSpeakerMute,
    handleDirectCallWsMessage,
  };
}
