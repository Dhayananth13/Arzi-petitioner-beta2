/**
 * Audio capture, adaptive RMS voice-activity detection (VAD) via Web Audio AnalyserNode,
 * 16 kHz mono resampling via OfflineAudioContext, 16-bit PCM WAV encoding,
 * and base64 serialization for Gemini speech transcription.
 */

import { encodePcm16Wav } from './wav.js';

export { encodePcm16Wav };

export type MicStopReason = 'manual' | 'silence' | 'max_duration' | 'no_speech';

export const MIC_AUDIO_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
  },
};

export interface MicRecordingOptions {
  /** Called once when VAD or the turn timer stops capture automatically. */
  onAutoStop?: (reason: Exclude<MicStopReason, 'manual'>) => void;
  /** Duration of below-threshold silence after speech before auto-stopping (default 1500ms). */
  silenceMs?: number;
  /** Initial room-noise calibration window in milliseconds (default 500ms). */
  calibrationMs?: number;
  /** Minimum sustained speech burst duration to count as real speech (default 600ms). */
  minSpeechBurstMs?: number;
  /** Hard maximum turn length in milliseconds (default 30000ms). */
  maxDurationMs?: number;
  /** Time after calibration with zero detected speech before signaling no_speech (default 7000ms). */
  noSpeechTimeoutMs?: number;
  /** Disable VAD auto-stop (e.g. manual-only recording). Defaults to true (VAD enabled). */
  enableVad?: boolean;
  /** When true, raises the VAD noise threshold further for crowded rooms. */
  noisyRoomMode?: boolean;
  /** When false (hold-to-talk), VAD still filters noise/bursts but does not auto-stop on silence. */
  autoStopOnSilence?: boolean;
}

export interface ActiveRecording {
  stop: () => Promise<string>;
  cancel: () => void;
  hadSpeech: () => boolean;
  getSpeechDurationMs: () => number;
}

export const DEFAULT_SILENCE_MS = 1500;
export const DEFAULT_CALIBRATION_MS = 500;
export const DEFAULT_MIN_SPEECH_BURST_MS = 600;
export const DEFAULT_MAX_TURN_MS = 30_000;
export const DEFAULT_NO_SPEECH_TIMEOUT_MS = 7000;

/**
 * Computes root-mean-square (RMS) amplitude of a PCM sample frame in [-1, 1].
 */
export function calculateRms(samples: ArrayLike<number>): number {
  const len = samples.length;
  if (!len) return 0;
  let sumSq = 0;
  for (let i = 0; i < len; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / len);
}

/**
 * Computes an adaptive speech-activity RMS threshold from the measured
 * room background noise floor (captured during the initial 500ms).
 * Normal mode requires sound clearly louder than background (~2.5x).
 * Noisy room mode raises the threshold further (~3.8x + higher floor).
 */
export function computeAdaptiveVadThreshold(
  noiseFloorRms: number,
  noisyRoomMode = false
): number {
  const safeFloor = Number.isFinite(noiseFloorRms) && noiseFloorRms > 0 ? noiseFloorRms : 0;
  if (noisyRoomMode) {
    return Math.min(0.32, Math.max(0.032, safeFloor * 3.8 + 0.025));
  }
  return Math.min(0.2, Math.max(0.015, safeFloor * 2.5 + 0.01));
}

export interface AdaptiveVadConfig {
  calibrationMs?: number;
  silenceMs?: number;
  minSpeechBurstMs?: number;
  maxDurationMs?: number;
  noSpeechTimeoutMs?: number;
  noisyRoomMode?: boolean;
  autoStopOnSilence?: boolean;
}

export interface VadStepResult {
  action: 'continue' | 'stop';
  reason?: Exclude<MicStopReason, 'manual'>;
  calibrated: boolean;
  threshold: number;
  hasDetectedSpeech: boolean;
  speechDurationMs: number;
}

const MAX_INTRA_WORD_DIP_MS = 150;

/**
 * Pure, deterministic state machine for adaptive RMS voice-activity detection:
 * 1. First 500ms: calibrates room background noise floor.
 * 2. Counts only sound clearly louder than background (2.5x normal, 3.8x noisy room).
 * 3. Ignores speech bursts shorter than 600ms (coughs, clatter, passing words).
 * 4. Treats speech as ended after 1500ms continuously below threshold (unless hold-to-talk).
 * 5. Caps any turn at 30 seconds and detects silent turns after noSpeechTimeoutMs.
 */
export function createAdaptiveVadMonitor(
  startedAtMs: number,
  config: AdaptiveVadConfig = {}
) {
  const calibrationMs = config.calibrationMs ?? DEFAULT_CALIBRATION_MS;
  const silenceMs = config.silenceMs ?? DEFAULT_SILENCE_MS;
  const minSpeechBurstMs = config.minSpeechBurstMs ?? DEFAULT_MIN_SPEECH_BURST_MS;
  const maxDurationMs = config.maxDurationMs ?? DEFAULT_MAX_TURN_MS;
  const noSpeechTimeoutMs = config.noSpeechTimeoutMs ?? DEFAULT_NO_SPEECH_TIMEOUT_MS;
  const noisyRoomMode = Boolean(config.noisyRoomMode);
  const autoStopOnSilence = config.autoStopOnSilence !== false;

  const calibrationSamples: number[] = [];
  let calibrated = calibrationMs <= 0;
  let threshold = computeAdaptiveVadThreshold(0, noisyRoomMode);
  let hasDetectedSpeech = false;
  let speechBurstStartMs: number | null = null;
  let lastLoudFrameMs: number | null = null;
  let speechDurationMs = 0;
  let silenceStartedAt: number | null = null;
  let stopped = false;

  const finalizeCalibration = () => {
    if (calibrated) return;
    calibrated = true;
    if (calibrationSamples.length === 0) {
      threshold = computeAdaptiveVadThreshold(0, noisyRoomMode);
      return;
    }
    const sorted = [...calibrationSamples].sort((a, b) => a - b);
    // In hold-to-talk noisy room mode, use 20th percentile so speaking right after
    // pressing the button doesn't inflate the room-noise floor, while steady loud
    // ambient noise still keeps the floor high.
    let baseline: number;
    if (noisyRoomMode) {
      const idx = Math.floor((sorted.length - 1) * 0.2);
      baseline = sorted[idx];
    } else {
      const mid = Math.floor(sorted.length / 2);
      baseline =
        sorted.length % 2 === 1
          ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2;
    }
    threshold = computeAdaptiveVadThreshold(baseline, noisyRoomMode);
  };

  return {
    update(rms: number, nowMs: number): VadStepResult {
      if (stopped) {
        return {
          action: 'stop',
          calibrated,
          threshold,
          hasDetectedSpeech,
          speechDurationMs,
        };
      }

      const elapsed = Math.max(0, nowMs - startedAtMs);

      if (elapsed >= maxDurationMs) {
        stopped = true;
        return {
          action: 'stop',
          reason: hasDetectedSpeech ? 'max_duration' : 'no_speech',
          calibrated: true,
          threshold,
          hasDetectedSpeech,
          speechDurationMs,
        };
      }

      if (!calibrated) {
        if (elapsed < calibrationMs) {
          calibrationSamples.push(rms);
          return {
            action: 'continue',
            calibrated: false,
            threshold,
            hasDetectedSpeech,
            speechDurationMs,
          };
        }
        finalizeCalibration();
      }

      const isLoudFrame = rms >= threshold;

      if (isLoudFrame) {
        if (speechBurstStartMs === null) {
          speechBurstStartMs = nowMs;
        }
        lastLoudFrameMs = nowMs;
        const currentBurstMs = Math.max(0, nowMs - speechBurstStartMs);
        if (!hasDetectedSpeech && currentBurstMs >= minSpeechBurstMs) {
          hasDetectedSpeech = true;
        }
        if (hasDetectedSpeech) {
          speechDurationMs = Math.max(speechDurationMs, currentBurstMs);
          silenceStartedAt = null;
        }
      } else {
        if (!hasDetectedSpeech) {
          // Ignore coughs / clatter / passing words shorter than minSpeechBurstMs (600ms)
          if (
            speechBurstStartMs !== null &&
            lastLoudFrameMs !== null &&
            nowMs - lastLoudFrameMs > MAX_INTRA_WORD_DIP_MS
          ) {
            speechBurstStartMs = null;
            lastLoudFrameMs = null;
          }
          if (
            autoStopOnSilence &&
            noSpeechTimeoutMs > 0 &&
            elapsed - calibrationMs >= noSpeechTimeoutMs
          ) {
            stopped = true;
            return {
              action: 'stop',
              reason: 'no_speech',
              calibrated,
              threshold,
              hasDetectedSpeech,
              speechDurationMs,
            };
          }
        } else {
          if (silenceStartedAt === null) {
            silenceStartedAt = nowMs;
          } else if (autoStopOnSilence && nowMs - silenceStartedAt >= silenceMs) {
            stopped = true;
            return {
              action: 'stop',
              reason: 'silence',
              calibrated,
              threshold,
              hasDetectedSpeech,
              speechDurationMs,
            };
          }
        }
      }

      return {
        action: 'continue',
        calibrated,
        threshold,
        hasDetectedSpeech,
        speechDurationMs,
      };
    },
    getState() {
      return {
        calibrated,
        threshold,
        hasDetectedSpeech,
        speechDurationMs,
        stopped,
      };
    },
  };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function blobTo16kMonoWavBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const audioCtx = new AudioCtx();

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const channelData = rendered.getChannelData(0);
    const wavBuffer = encodePcm16Wav(channelData, targetSampleRate);
    return arrayBufferToBase64(wavBuffer);
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

export async function startMicRecording(
  options: MicRecordingOptions = {}
): Promise<ActiveRecording> {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw new Error(
      'Microphone requires a secure context (HTTPS or localhost). Open via HTTPS/localhost, or type below.'
    );
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error(
      'Microphone capture (getUserMedia) is unavailable in this browser or context. Please use HTTPS/localhost or type below.'
    );
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(MIC_AUDIO_CONSTRAINTS);
  } catch (err) {
    const domErr = err as { name?: string; message?: string };
    if (
      domErr?.name === 'NotAllowedError' ||
      domErr?.name === 'PermissionDeniedError'
    ) {
      throw new Error(
        'Microphone permission denied. Please allow microphone access in your browser settings and tap again.'
      );
    }
    if (domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError') {
      throw new Error('No microphone was found on this device.');
    }
    throw new Error(
      domErr?.message || 'Could not access microphone. Please check permissions.'
    );
  }

  const mimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  const supportedMimeType = mimeTypes.find(
    (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)
  );

  const recorder = supportedMimeType
    ? new MediaRecorder(stream, { mimeType: supportedMimeType })
    : new MediaRecorder(stream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.start(200);

  let isClosed = false;
  let vadIntervalId: number | null = null;
  let maxTurnTimerId: number | null = null;
  let vadAudioCtx: AudioContext | null = null;
  const maxDurationMs = options.maxDurationMs ?? DEFAULT_MAX_TURN_MS;
  const enableVad = options.enableVad !== false;
  const vadMonitor = createAdaptiveVadMonitor(Date.now(), {
    calibrationMs: options.calibrationMs ?? DEFAULT_CALIBRATION_MS,
    silenceMs: options.silenceMs ?? DEFAULT_SILENCE_MS,
    minSpeechBurstMs: options.minSpeechBurstMs ?? DEFAULT_MIN_SPEECH_BURST_MS,
    maxDurationMs,
    noSpeechTimeoutMs: options.noSpeechTimeoutMs ?? DEFAULT_NO_SPEECH_TIMEOUT_MS,
    noisyRoomMode: Boolean(options.noisyRoomMode),
    autoStopOnSilence: options.autoStopOnSilence !== false,
  });

  const cleanupVad = () => {
    if (vadIntervalId !== null) {
      window.clearInterval(vadIntervalId);
      vadIntervalId = null;
    }
    if (maxTurnTimerId !== null) {
      window.clearTimeout(maxTurnTimerId);
      maxTurnTimerId = null;
    }
    if (vadAudioCtx) {
      const ctx = vadAudioCtx;
      vadAudioCtx = null;
      void ctx.close().catch(() => undefined);
    }
  };

  const cleanupStream = () => {
    cleanupVad();
    stream.getTracks().forEach((track) => track.stop());
  };

  const triggerAutoStop = (reason: Exclude<MicStopReason, 'manual'>) => {
    if (isClosed) return;
    cleanupVad();
    options.onAutoStop?.(reason);
  };

  // Always enforce the 30s hard cap even if Web Audio AnalyserNode cannot initialize
  if (typeof window !== 'undefined' && maxDurationMs > 0) {
    maxTurnTimerId = window.setTimeout(() => {
      maxTurnTimerId = null;
      const state = vadMonitor.getState();
      triggerAutoStop(state.hasDetectedSpeech || !enableVad ? 'max_duration' : 'no_speech');
    }, maxDurationMs);
  }

  // Adaptive RMS Voice Activity Detection via Web Audio AnalyserNode
  if (enableVad && typeof window !== 'undefined') {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        vadAudioCtx = audioCtx;
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => undefined);
        }
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.2;
        source.connect(analyser);

        const floatBuffer = new Float32Array(analyser.fftSize);
        const byteBuffer = new Uint8Array(analyser.fftSize);

        vadIntervalId = window.setInterval(() => {
          if (isClosed) {
            cleanupVad();
            return;
          }
          let rms = 0;
          if (typeof analyser.getFloatTimeDomainData === 'function') {
            analyser.getFloatTimeDomainData(floatBuffer);
            rms = calculateRms(floatBuffer);
          } else {
            analyser.getByteTimeDomainData(byteBuffer);
            for (let i = 0; i < byteBuffer.length; i += 1) {
              floatBuffer[i] = (byteBuffer[i] - 128) / 128;
            }
            rms = calculateRms(floatBuffer);
          }

          const step = vadMonitor.update(rms, Date.now());
          if (step.action === 'stop' && step.reason) {
            triggerAutoStop(step.reason);
          }
        }, 50);
      }
    } catch {
      // Fall back safely to maxDurationMs / manual stop if Web Audio AnalyserNode fails
    }
  }

  return {
    stop: () =>
      new Promise<string>((resolve, reject) => {
        if (isClosed) {
          reject(new Error('Recorder already stopped.'));
          return;
        }
        isClosed = true;
        cleanupVad();

        recorder.onerror = () => {
          cleanupStream();
          reject(new Error('Recording failed.'));
        };

        recorder.onstop = async () => {
          cleanupStream();
          try {
            const audioBlob = new Blob(chunks, {
              type: recorder.mimeType || 'audio/webm',
            });
            const wavBase64 = await blobTo16kMonoWavBase64(audioBlob);
            resolve(wavBase64);
          } catch (err) {
            reject(
              err instanceof Error ? err : new Error('Failed to encode WAV audio.')
            );
          }
        };

        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          cleanupStream();
          reject(new Error('Recorder already stopped.'));
        }
      }),
    cancel: () => {
      isClosed = true;
      cleanupVad();
      if (recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.onerror = null;
        try {
          recorder.stop();
        } catch {
          // Ignore stop errors during cancel
        }
      }
      cleanupStream();
    },
    hadSpeech: () => vadMonitor.getState().hasDetectedSpeech,
    getSpeechDurationMs: () => vadMonitor.getState().speechDurationMs,
  };
}
