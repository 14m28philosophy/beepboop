import { useCallback, useEffect, useRef, useState } from 'react';
import { CallParticipant } from '../types/chat';
import { playCallJoinCue, playCallLeaveCue } from '../utils/callSounds';

export interface CallSignalPayload {
  kind: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface UseVoiceCallOptions {
  currentMemberId: string | null;
  getIdToken?: () => Promise<string | null>;
  serverMuted?: boolean;
  isFounder?: boolean;
  founderName?: string;
  mutedMembersForVoiceCommand?: Array<{ id: string; fullName: string }>;
  callParticipants: CallParticipant[];
  serverCallStartedAt: number | null;
  sendWsMessage: (payload: unknown) => boolean;
  onErrorNotice: (msg: string) => void;
  onAudioAbuseDetected?: (info: {
    mutedUntil?: number | null;
    muteLabel?: string;
    reason?: string;
  }) => Promise<void> | void;
  onFounderVoiceUnmute?: (targetId: string, targetName: string) => Promise<void> | void;
  onPingMember?: (targetMemberId?: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function computeRmsLevel(analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>): number {
  analyser.getByteTimeDomainData(buf);
  let sumSq = 0;
  for (let i = 0; i < buf.length; i++) {
    const norm = (buf[i] - 128) / 128;
    sumSq += norm * norm;
  }
  const rms = Math.sqrt(sumSq / buf.length);
  return Math.min(1, Math.max(0, (rms - 0.01) / 0.14));
}

export function useVoiceCall({
  currentMemberId,
  getIdToken,
  serverMuted = false,
  isFounder = false,
  founderName = 'Founder',
  mutedMembersForVoiceCommand = [],
  callParticipants,
  serverCallStartedAt,
  sendWsMessage,
  onErrorNotice,
  onAudioAbuseDetected,
  onFounderVoiceUnmute,
  onPingMember,
}: UseVoiceCallOptions) {
  const [inCall, setInCall] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [noiseGuard, setNoiseGuard] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [callElapsedSec, setCallElapsedSec] = useState(0);
  const [audioLevels, setAudioLevels] = useState<Record<string, number>>({});
  const [remoteStreams, setRemoteStreams] = useState<
    Array<{ memberId: string; stream: MediaStream }>
  >([]);

  const rawStreamRef = useRef<MediaStream | null>(null);
  const processedStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const highPassRef = useRef<BiquadFilterNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const localAnalyserRef = useRef<{
    analyser: AnalyserNode;
    buf: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const remoteAnalysersRef = useRef<
    Map<
      string,
      {
        source: MediaStreamAudioSourceNode;
        analyser: AnalyserNode;
        buf: Uint8Array<ArrayBuffer>;
      }
    >
  >(new Map());

  const vadTimerRef = useRef<number | null>(null);
  const callTimerRef = useRef<number | null>(null);
  const callStartedAtRef = useRef<number>(0);

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const remoteStreamsMapRef = useRef<Map<string, MediaStream>>(new Map());

  const isMutedRef = useRef(isMuted);
  const serverMutedRef = useRef(serverMuted);
  const getIdTokenRef = useRef(getIdToken);
  const onAudioAbuseDetectedRef = useRef(onAudioAbuseDetected);
  const onFounderVoiceUnmuteRef = useRef(onFounderVoiceUnmute);
  const onPingMemberRef = useRef(onPingMember);
  const isFounderRef = useRef(isFounder);
  const founderNameRef = useRef(founderName);
  const mutedMembersRef = useRef(mutedMembersForVoiceCommand);
  const hadSpeechSliceRef = useRef(false);
  const noiseGuardRef = useRef(noiseGuard);
  const isSpeakingRef = useRef(isSpeaking);
  const inCallRef = useRef(inCall);
  const currentMemberIdRef = useRef(currentMemberId);
  const prevParticipantIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    serverMutedRef.current = serverMuted;
  }, [serverMuted]);

  useEffect(() => {
    getIdTokenRef.current = getIdToken;
  }, [getIdToken]);

  useEffect(() => {
    onAudioAbuseDetectedRef.current = onAudioAbuseDetected;
  }, [onAudioAbuseDetected]);

  useEffect(() => {
    onFounderVoiceUnmuteRef.current = onFounderVoiceUnmute;
  }, [onFounderVoiceUnmute]);

  useEffect(() => {
    onPingMemberRef.current = onPingMember;
  }, [onPingMember]);

  useEffect(() => {
    isFounderRef.current = isFounder;
  }, [isFounder]);

  useEffect(() => {
    founderNameRef.current = founderName;
  }, [founderName]);

  useEffect(() => {
    mutedMembersRef.current = mutedMembersForVoiceCommand;
  }, [mutedMembersForVoiceCommand]);

  useEffect(() => {
    noiseGuardRef.current = noiseGuard;
  }, [noiseGuard]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    currentMemberIdRef.current = currentMemberId;
  }, [currentMemberId]);

  // Immediately enforce server mute in active call without leaving
  useEffect(() => {
    if (!inCall || !serverMuted) return;
    setIsMuted(true);
    setIsSpeaking(false);
    rawStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = false;
    });
    sendWsMessage({ type: 'call:state', muted: true, speaking: false });
  }, [inCall, sendWsMessage, serverMuted]);

  // Shared server-authoritative call elapsed clock (works inside call and in chat banner)
  useEffect(() => {
    const startTs = serverCallStartedAt ?? (inCall ? callStartedAtRef.current : null);
    if (!startTs) {
      setCallElapsedSec(0);
      return;
    }

    const tick = () => {
      setCallElapsedSec(Math.max(0, Math.floor((Date.now() - startTs) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [inCall, serverCallStartedAt]);

  // Play subtle join/leave cue when another participant enters or exits while in call
  useEffect(() => {
    const nextIds = new Set(callParticipants.map((p) => p.memberId));
    if (inCall && currentMemberId) {
      let someoneJoined = false;
      let someoneLeft = false;
      for (const id of nextIds) {
        if (id !== currentMemberId && !prevParticipantIdsRef.current.has(id)) {
          someoneJoined = true;
        }
      }
      for (const oldId of prevParticipantIdsRef.current) {
        if (oldId !== currentMemberId && !nextIds.has(oldId)) {
          someoneLeft = true;
        }
      }
      if (someoneJoined) playCallJoinCue();
      else if (someoneLeft) playCallLeaveCue();
    }
    prevParticipantIdsRef.current = nextIds;
  }, [callParticipants, currentMemberId, inCall]);

  const syncRemoteStreamsState = useCallback(() => {
    setRemoteStreams(
      Array.from(remoteStreamsMapRef.current.entries()).map(([memberId, stream]) => ({
        memberId,
        stream,
      }))
    );
  }, []);

  const detachRemoteAnalyser = useCallback((remoteMemberId: string) => {
    const entry = remoteAnalysersRef.current.get(remoteMemberId);
    if (entry) {
      try {
        entry.source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      remoteAnalysersRef.current.delete(remoteMemberId);
    }
  }, []);

  const attachRemoteAnalyser = useCallback(
    (remoteMemberId: string, stream: MediaStream) => {
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state === 'closed') return;
      detachRemoteAnalyser(remoteMemberId);
      try {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        // Intentionally NOT connected to ctx.destination so <audio> handles speakerMuted cleanly
        remoteAnalysersRef.current.set(remoteMemberId, {
          source,
          analyser,
          buf: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
        });
      } catch {
        // Ignore streams without audio tracks yet
      }
    },
    [detachRemoteAnalyser]
  );

  const closePeerConnection = useCallback(
    (remoteMemberId: string) => {
      const pc = peersRef.current.get(remoteMemberId);
      if (pc) {
        try {
          pc.ontrack = null;
          pc.onicecandidate = null;
          pc.oniceconnectionstatechange = null;
          pc.onconnectionstatechange = null;
          pc.close();
        } catch {
          // Ignore close errors
        }
        peersRef.current.delete(remoteMemberId);
      }
      makingOfferRef.current.delete(remoteMemberId);
      pendingIceRef.current.delete(remoteMemberId);
      detachRemoteAnalyser(remoteMemberId);
      if (remoteStreamsMapRef.current.delete(remoteMemberId)) {
        syncRemoteStreamsState();
      }
    },
    [detachRemoteAnalyser, syncRemoteStreamsState]
  );

  const teardownLocalAudio = useCallback(() => {
    inCallRef.current = false;

    if (vadTimerRef.current) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (callTimerRef.current) {
      window.clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }

    for (const remoteId of Array.from(peersRef.current.keys())) {
      closePeerConnection(remoteId);
    }

    rawStreamRef.current?.getTracks().forEach((t) => t.stop());
    rawStreamRef.current = null;
    processedStreamRef.current?.getTracks().forEach((t) => t.stop());
    processedStreamRef.current = null;
    localAnalyserRef.current = null;

    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    highPassRef.current = null;
    compressorRef.current = null;

    setAudioLevels({});
    setIsSpeaking(false);
    setInCall(false);
    setIsConnecting(false);
  }, [closePeerConnection]);

  const getOrCreatePeerConnection = useCallback(
    (remoteMemberId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remoteMemberId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(remoteMemberId, pc);

      const streamToSend = processedStreamRef.current || rawStreamRef.current;
      if (streamToSend) {
        for (const track of streamToSend.getAudioTracks()) {
          pc.addTrack(track, streamToSend);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsMessage({
            type: 'call:signal',
            toMemberId: remoteMemberId,
            signal: {
              kind: 'ice',
              candidate: event.candidate.toJSON(),
            } satisfies CallSignalPayload,
          });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams?.[0] ?? new MediaStream([event.track]);
        remoteStreamsMapRef.current.set(remoteMemberId, stream);
        attachRemoteAnalyser(remoteMemberId, stream);
        syncRemoteStreamsState();
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          const selfId = currentMemberIdRef.current;
          if (selfId && selfId < remoteMemberId && typeof pc.restartIce === 'function') {
            pc.restartIce();
            void pc
              .createOffer({ iceRestart: true, offerToReceiveAudio: true })
              .then((offer) => pc.setLocalDescription(offer))
              .then(() => {
                if (pc.localDescription) {
                  sendWsMessage({
                    type: 'call:signal',
                    toMemberId: remoteMemberId,
                    signal: {
                      kind: 'offer',
                      sdp: pc.localDescription,
                    } satisfies CallSignalPayload,
                  });
                }
              })
              .catch(() => {});
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'closed') {
          closePeerConnection(remoteMemberId);
        }
      };

      return pc;
    },
    [attachRemoteAnalyser, closePeerConnection, sendWsMessage, syncRemoteStreamsState]
  );

  // Manage WebRTC mesh connections whenever active callParticipants list changes
  useEffect(() => {
    if (!inCall || !currentMemberId) return;

    const activeRemoteIds = new Set(
      callParticipants
        .filter((p) => p.memberId !== currentMemberId)
        .map((p) => p.memberId)
    );

    // Close peers who left the call
    for (const existingRemoteId of Array.from(peersRef.current.keys())) {
      if (!activeRemoteIds.has(existingRemoteId)) {
        closePeerConnection(existingRemoteId);
      }
    }

    // Connect to peers who are in the call (lexicographical tie-breaker prevents offer glare)
    for (const remoteId of activeRemoteIds) {
      if (!peersRef.current.has(remoteId)) {
        const pc = getOrCreatePeerConnection(remoteId);
        if (currentMemberId < remoteId) {
          makingOfferRef.current.set(remoteId, true);
          void pc
            .createOffer({ offerToReceiveAudio: true })
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              if (pc.localDescription) {
                sendWsMessage({
                  type: 'call:signal',
                  toMemberId: remoteId,
                  signal: {
                    kind: 'offer',
                    sdp: pc.localDescription,
                  } satisfies CallSignalPayload,
                });
              }
            })
            .catch(() => {
              // Ignore transient negotiation errors
            })
            .finally(() => {
              makingOfferRef.current.set(remoteId, false);
            });
        }
      }
    }
  }, [
    callParticipants,
    closePeerConnection,
    currentMemberId,
    getOrCreatePeerConnection,
    inCall,
    sendWsMessage,
  ]);

  const handleCallSignal = useCallback(
    async (fromMemberId: string, signal: CallSignalPayload) => {
      if (!inCallRef.current || !currentMemberId) return;
      const pc = getOrCreatePeerConnection(fromMemberId);
      const isPolite = currentMemberId > fromMemberId;

      try {
        if (signal.kind === 'offer' && signal.sdp) {
          const offerCollision =
            Boolean(makingOfferRef.current.get(fromMemberId)) ||
            pc.signalingState !== 'stable';
          if (offerCollision && !isPolite) {
            return;
          }

          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const queued = pendingIceRef.current.get(fromMemberId) || [];
          pendingIceRef.current.delete(fromMemberId);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription) {
            sendWsMessage({
              type: 'call:signal',
              toMemberId: fromMemberId,
              signal: {
                kind: 'answer',
                sdp: pc.localDescription,
              } satisfies CallSignalPayload,
            });
          }
        } else if (signal.kind === 'answer' && signal.sdp) {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const queued = pendingIceRef.current.get(fromMemberId) || [];
            pendingIceRef.current.delete(fromMemberId);
            for (const cand of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            }
          }
        } else if (signal.kind === 'ice' && signal.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            const list = pendingIceRef.current.get(fromMemberId) || [];
            list.push(signal.candidate);
            pendingIceRef.current.set(fromMemberId, list);
          }
        }
      } catch {
        // Ignore stale ICE/SDP race
      }
    },
    [currentMemberId, getOrCreatePeerConnection, sendWsMessage]
  );

  const joinCall = useCallback(async () => {
    if (inCallRef.current || isConnecting || !currentMemberId) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      onErrorNotice('Voice calling is not supported in this browser.');
      return;
    }

    setIsConnecting(true);

    try {
      const rawStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });

      rawStreamRef.current = rawStream;

      // Low-latency Web Audio noise-protection & anti-clipping pipeline + per-participant live meter
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        let ctx: AudioContext;
        try {
          ctx = new AudioCtx({ latencyHint: 'interactive' });
        } catch {
          ctx = new AudioCtx();
        }
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        audioCtxRef.current = ctx;

        const source = ctx.createMediaStreamSource(rawStream);
        const highPass = ctx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.frequency.value = noiseGuardRef.current ? 85 : 10;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 18;
        compressor.ratio.value = noiseGuardRef.current ? 4 : 1;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.2;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;

        const destination = ctx.createMediaStreamDestination();

        source.connect(highPass);
        highPass.connect(compressor);
        compressor.connect(analyser);
        analyser.connect(destination);

        highPassRef.current = highPass;
        compressorRef.current = compressor;
        processedStreamRef.current = destination.stream;
        localAnalyserRef.current = {
          analyser,
          buf: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
        };

        let holdUntil = 0;

        vadTimerRef.current = window.setInterval(() => {
          const nextLevels: Record<string, number> = {};
          const selfId = currentMemberIdRef.current;

          if (selfId && localAnalyserRef.current) {
            if (isMutedRef.current) {
              nextLevels[selfId] = 0;
              if (isSpeakingRef.current) {
                setIsSpeaking(false);
                sendWsMessage({ type: 'call:state', speaking: false });
              }
            } else {
              const lvl = computeRmsLevel(
                localAnalyserRef.current.analyser,
                localAnalyserRef.current.buf
              );
              nextLevels[selfId] = lvl;
              if (lvl > 0.06) {
                hadSpeechSliceRef.current = true;
              }
              const now = Date.now();
              if (lvl > 0.12) {
                holdUntil = now + 450;
              }
              const nextSpeaking = lvl > 0.12 || now < holdUntil;
              if (nextSpeaking !== isSpeakingRef.current) {
                setIsSpeaking(nextSpeaking);
                sendWsMessage({ type: 'call:state', speaking: nextSpeaking });
              }
            }
          }

          for (const [remoteId, entry] of remoteAnalysersRef.current.entries()) {
            nextLevels[remoteId] = computeRmsLevel(entry.analyser, entry.buf);
          }

          setAudioLevels(nextLevels);
        }, 120);
      } else {
        processedStreamRef.current = rawStream;
      }

      const startMuted = Boolean(serverMutedRef.current);
      rawStream.getAudioTracks().forEach((track) => {
        track.enabled = !startMuted;
      });

      setIsMuted(startMuted);
      setSpeakerMuted(false);
      callStartedAtRef.current = serverCallStartedAt || Date.now();
      // Set ref synchronously before signaling call:join so immediate offers aren't dropped
      inCallRef.current = true;
      setInCall(true);
      setIsConnecting(false);

      const sent = sendWsMessage({
        type: 'call:join',
        muted: startMuted,
        noiseGuard: noiseGuardRef.current,
      });

      if (!sent) {
        teardownLocalAudio();
        onErrorNotice('Reconnecting to live server… please try joining the call again.');
        return;
      }

      playCallJoinCue();
    } catch {
      teardownLocalAudio();
      onErrorNotice('Microphone permission is required to join the audio call.');
    }
  }, [
    currentMemberId,
    isConnecting,
    onErrorNotice,
    sendWsMessage,
    serverCallStartedAt,
    teardownLocalAudio,
  ]);

  const leaveCall = useCallback(() => {
    if (!inCallRef.current && !isConnecting) return;
    sendWsMessage({ type: 'call:leave' });
    teardownLocalAudio();
    playCallLeaveCue();
  }, [isConnecting, sendWsMessage, teardownLocalAudio]);

  const endCallForEveryone = useCallback(() => {
    if (!inCallRef.current && !isConnecting) return;
    sendWsMessage({ type: 'call:end_all' });
    teardownLocalAudio();
    playCallLeaveCue();
  }, [isConnecting, sendWsMessage, teardownLocalAudio]);

  const forceLeaveOnHostEnd = useCallback(() => {
    if (!inCallRef.current && !isConnecting) return;
    teardownLocalAudio();
    playCallLeaveCue();
  }, [isConnecting, teardownLocalAudio]);

  const ringMember = useCallback(
    (targetMemberId?: string) => {
      if (!inCallRef.current) return false;
      const ok = sendWsMessage({
        type: 'call:ping',
        targetMemberId,
      });
      if (ok) {
        onPingMemberRef.current?.(targetMemberId);
      }
      return ok;
    },
    [sendWsMessage]
  );

  const toggleMute = useCallback(() => {
    if (serverMutedRef.current) {
      setIsMuted(true);
      rawStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
      onErrorNotice('Your microphone is muted for this account right now.');
      return;
    }
    setIsMuted((prev) => {
      const next = !prev;
      rawStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
      if (next && isSpeakingRef.current) {
        setIsSpeaking(false);
      }
      sendWsMessage({
        type: 'call:state',
        muted: next,
        speaking: next ? false : isSpeakingRef.current,
      });
      return next;
    });
  }, [onErrorNotice, sendWsMessage]);

  const toggleNoiseGuard = useCallback(() => {
    setNoiseGuard((prev) => {
      const next = !prev;
      if (highPassRef.current) {
        highPassRef.current.frequency.value = next ? 85 : 10;
      }
      if (compressorRef.current) {
        compressorRef.current.ratio.value = next ? 4 : 1;
      }
      rawStreamRef.current?.getAudioTracks().forEach((track) => {
        void track
          .applyConstraints({
            echoCancellation: true,
            noiseSuppression: next,
            autoGainControl: next,
          })
          .catch(() => {});
      });
      sendWsMessage({ type: 'call:state', noiseGuard: next });
      return next;
    });
  }, [sendWsMessage]);

  const toggleSpeakerMute = useCallback(() => {
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    setSpeakerMuted((prev) => !prev);
  }, []);

  // Silent server-side audio safety guard & Founder voice-unmute listener during active calls
  useEffect(() => {
    if (
      !inCall ||
      isMuted ||
      serverMuted ||
      !getIdTokenRef.current ||
      typeof MediaRecorder === 'undefined' ||
      !rawStreamRef.current
    ) {
      return;
    }

    let cancelled = false;
    let activeRecorder: MediaRecorder | null = null;
    let sliceTimeoutId: number | null = null;
    let restartTimeoutId: number | null = null;

    const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

    const startSlice = () => {
      if (
        cancelled ||
        !inCallRef.current ||
        isMutedRef.current ||
        serverMutedRef.current ||
        !rawStreamRef.current
      ) {
        return;
      }

      const chunks: Blob[] = [];
      hadSpeechSliceRef.current = false;

      try {
        const recorder = preferredMime
          ? new MediaRecorder(rawStreamRef.current, { mimeType: preferredMime })
          : new MediaRecorder(rawStreamRef.current);
        activeRecorder = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunks.push(event.data);
          }
        };

        recorder.onstop = () => {
          const hadSpeech = hadSpeechSliceRef.current;
          const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
          const isFounderSpeaker = isFounderRef.current;
          const mutedList = mutedMembersRef.current;
          const shouldCheckSlice =
            !cancelled &&
            hadSpeech &&
            chunks.length > 0 &&
            Boolean(getIdTokenRef.current) &&
            (!isFounderSpeaker || mutedList.length > 0);

          if (shouldCheckSlice && getIdTokenRef.current) {
            const blob = new Blob(chunks, { type: mimeType });
            if (blob.size > 1500) {
              const reader = new FileReader();
              reader.onload = () => {
                const audioDataUrl = String(reader.result || '');
                if (!audioDataUrl || cancelled || !getIdTokenRef.current) return;
                void (async () => {
                  try {
                    const token = await getIdTokenRef.current?.();
                    if (!token || cancelled) return;
                    const res = await fetch('/api/community/call/audio-check', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({
                        audioDataUrl,
                        founderName: founderNameRef.current,
                        ...(isFounderSpeaker ? { mutedMembers: mutedMembersRef.current } : {}),
                      }),
                    });
                    if (res.ok && !cancelled) {
                      const data = (await res.json()) as {
                        isAbusive?: boolean;
                        mutedUntil?: number | null;
                        muteLabel?: string;
                        reason?: string;
                        unmuteTargetId?: string;
                        unmuteTargetName?: string;
                      };
                      if (data.unmuteTargetId && data.unmuteTargetName) {
                        void onFounderVoiceUnmuteRef.current?.(
                          data.unmuteTargetId,
                          data.unmuteTargetName
                        );
                      } else if (data.isAbusive && !isFounderRef.current) {
                        void onAudioAbuseDetectedRef.current?.({
                          mutedUntil: data.mutedUntil ?? null,
                          muteLabel: data.muteLabel,
                          reason: data.reason,
                        });
                      }
                    }
                  } catch {
                    // Ignore transient network errors
                  }
                })();
              };
              reader.onerror = () => {
                // Ignore transient recorded audio slice read failures
              };
              reader.readAsDataURL(blob);
            }
          }

          if (!cancelled) {
            restartTimeoutId = window.setTimeout(startSlice, 150);
          }
        };

        recorder.start();
        sliceTimeoutId = window.setTimeout(() => {
          if (recorder.state !== 'inactive') {
            try {
              recorder.stop();
            } catch {
              // Ignore stop errors on unmounted tracks
            }
          }
        }, 4200);
      } catch {
        // Ignore recorder initialization errors silently
      }
    };

    startSlice();

    return () => {
      cancelled = true;
      if (sliceTimeoutId) window.clearTimeout(sliceTimeoutId);
      if (restartTimeoutId) window.clearTimeout(restartTimeoutId);
      if (activeRecorder && activeRecorder.state !== 'inactive') {
        try {
          activeRecorder.stop();
        } catch {
          // Ignore stop errors
        }
      }
    };
  }, [inCall, isMuted, serverMuted]);

  useEffect(() => {
    return () => {
      teardownLocalAudio();
    };
  }, [teardownLocalAudio]);

  return {
    inCall,
    isConnecting,
    isMuted,
    speakerMuted,
    noiseGuard,
    callElapsedSec,
    audioLevels,
    remoteStreams,
    joinCall,
    leaveCall,
    endCallForEveryone,
    forceLeaveOnHostEnd,
    ringMember,
    toggleMute,
    toggleSpeakerMute,
    toggleNoiseGuard,
    handleCallSignal,
  };
}
