export interface ClientVoiceProfile {
  speciesSlug: string;
  personaName: string;
  voiceStyle: string;
  deepgramModel: string;
  pitchSemitones: number;
  speakingRate: number;
  formantBrightHz: number;
  warmthGainDb: number;
  airSparkleDb: number;
  chirpNotesHz: number[];
  chirpWave: 'sine' | 'triangle';
}

export interface ClientVoiceEmotionTone {
  emotion: string;
  label: string;
  pitchDelta: number;
  rateScale: number;
  warmthDeltaDb: number;
  brightnessDeltaDb: number;
  lowpassHz: number | null;
  volumeScale: number;
  contourMode: 'rise' | 'bounce' | 'fall' | 'steady' | 'swell';
  inflectionCents: number;
}

export interface SpeakResponsePayload {
  ok: boolean;
  source: 'deepgram' | 'local_chipmunk_tts' | 'browser_cute_voice';
  audioBase64: string | null;
  mimeType: string;
  preSlowedForChipmunk?: boolean;
  voiceProfile: ClientVoiceProfile;
  emotion?: string;
  emotionLabel?: string;
  emotionTone?: ClientVoiceEmotionTone;
  emotionPitchDelta?: number;
  emotionRateScale?: number;
}

let voiceCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;

export interface VoiceCaptionState {
  speaker: string;
  text: string;
  emotion?: string;
  emotionLabel?: string;
  active: boolean;
}

type CaptionListener = (caption: VoiceCaptionState | null) => void;
const captionListeners = new Set<CaptionListener>();
let currentCaption: VoiceCaptionState | null = null;

export function subscribeVoiceCaptions(listener: CaptionListener): () => void {
  captionListeners.add(listener);
  listener(currentCaption);
  return () => {
    captionListeners.delete(listener);
  };
}

export function emitVoiceCaption(speaker: string, text: string, emotion?: string, emotionLabel?: string): void {
  const clean = text.replace(/[*_~`#]/g, '').replace(/\s+/g, ' ').trim();
  currentCaption = clean ? { speaker, text: clean, emotion, emotionLabel, active: true } : null;
  captionListeners.forEach((fn) => fn(currentCaption));
}

export function clearVoiceCaption(): void {
  currentCaption = null;
  captionListeners.forEach((fn) => fn(null));
}

function getVoiceAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!voiceCtx) voiceCtx = new Ctx();
  if (voiceCtx.state === 'suspended') {
    void voiceCtx.resume().catch(() => {});
  }
  return voiceCtx;
}

export function stopCompanionSpeech(): void {
  clearVoiceCaption();
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {
      // ignore already stopped
    }
    try {
      activeSource.disconnect();
    } catch {
      // ignore
    }
    activeSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

// Clean WSOLA (Waveform Similarity Overlap-Add) time-stretcher:
// Slows normal-speed Deepgram Aura-2 audio smoothly WITHOUT altering pitch, so that
// playing it back at Chipmunk varispeed (1.35x..1.62x) produces the EXACT Alvin & the Chipmunks
// pitch + formant shift at crystal-clear natural English word speed!
function wsolaTimeStretchBuffer(ctx: AudioContext, input: AudioBuffer, stretchRatio: number): AudioBuffer {
  if (stretchRatio <= 1.03) return input;
  const sr = input.sampleRate;
  const numCh = input.numberOfChannels;
  const inLen = input.length;
  const outLen = Math.max(inLen, Math.floor(inLen * stretchRatio));
  const output = ctx.createBuffer(numCh, outLen, sr);

  const winSize = Math.floor(sr * 0.036); // 36ms grain window
  const synHop = Math.floor(winSize / 2); // 50% Hann overlap
  const anaHop = Math.max(1, Math.floor(synHop / stretchRatio));
  const searchRadius = Math.floor(sr * 0.008); // +-8ms similarity search for zero glitching

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  for (let ch = 0; ch < numCh; ch++) {
    const src = input.getChannelData(ch);
    const dst = output.getChannelData(ch);
    const norm = new Float32Array(outLen);

    let outPos = 0;
    let frameIdx = 0;
    let prevEndPos = 0;

    while (outPos + winSize < outLen) {
      const targetIn = Math.floor(frameIdx * anaHop);
      if (targetIn + winSize >= inLen) break;

      let bestIn = targetIn;
      if (frameIdx > 0 && prevEndPos + synHop < inLen) {
        // Cross-correlate against the expected continuation to lock waveform phase smoothly
        let bestCorr = -Infinity;
        const lo = Math.max(0, targetIn - searchRadius);
        const hi = Math.min(inLen - winSize - 1, targetIn + searchRadius);
        for (let cand = lo; cand <= hi; cand += 4) {
          let corr = 0;
          for (let j = 0; j < synHop; j += 4) {
            corr += src[cand + j] * src[prevEndPos + j];
          }
          if (corr > bestCorr) {
            bestCorr = corr;
            bestIn = cand;
          }
        }
      }

      for (let i = 0; i < winSize; i++) {
        const w = hann[i];
        dst[outPos + i] += src[bestIn + i] * w;
        norm[outPos + i] += w;
      }

      prevEndPos = bestIn + synHop;
      outPos += synHop;
      frameIdx += 1;
    }

    for (let i = 0; i < outLen; i++) {
      if (norm[i] > 0.001) dst[i] /= norm[i];
    }
  }

  return output;
}

export async function playModeledCompanionSpeech(
  payload: SpeakResponsePayload,
  fallbackText: string,
  onEnded?: () => void,
  speakerLabel = 'Companion',
): Promise<void> {
  stopCompanionSpeech();
  const profile = payload.voiceProfile;
  const tone = payload.emotionTone;
  const emotionKey = payload.emotion ?? tone?.emotion ?? 'happy';
  const emotionLabel = payload.emotionLabel ?? tone?.label;
  emitVoiceCaption(speakerLabel, fallbackText, emotionKey, emotionLabel);

  const finishPlayback = () => {
    clearVoiceCaption();
    onEnded?.();
  };

  const pitchDelta = Math.max(-0.18, Math.min(0.18, tone?.pitchDelta ?? payload.emotionPitchDelta ?? 0));
  const rateScale = Math.max(0.92, Math.min(1.05, tone?.rateScale ?? payload.emotionRateScale ?? 1.0));
  const volumeScale = Math.max(0.88, Math.min(1.02, tone?.volumeScale ?? 0.96));

  // Keep ONE unchanging character voice identity per species:
  // species pitch/formants and studio EQ stay locked so the voice never morphs or switches,
  // while subtle human pacing, gentle volume dynamics, and Aura-2 expressive phrasing carry real emotion.
  if (payload.ok && payload.audioBase64) {
    const ctx = getVoiceAudioContext();
    if (ctx) {
      try {
        const rawBuf = base64ToArrayBuffer(payload.audioBase64);
        const decoded = await ctx.decodeAudioData(rawBuf.slice(0));

        const totalSemi = Math.max(
          2.6,
          Math.min(5.5, (profile.pitchSemitones ?? 4.2) + pitchDelta),
        );
        const chipmunkRate = Math.pow(2, totalSemi / 12);

        // Gentle human tempo variation around the calm base word pace
        const emotionalWordPace = Math.max(
          0.77,
          Math.min(0.91, (profile.speakingRate ?? 0.96) * 0.85 * rateScale),
        );
        const stretchRatio = payload.preSlowedForChipmunk ? 1.1 / rateScale : chipmunkRate / emotionalWordPace;
        const finalBuf = wsolaTimeStretchBuffer(ctx, decoded, Math.max(1.0, stretchRatio));

        const src = ctx.createBufferSource();
        src.buffer = finalBuf;
        src.playbackRate.value = chipmunkRate;

        const now = ctx.currentTime + 0.02;

        // Consistent warm species EQ across every emotion so the character always sounds like ONE voice
        const warmShelf = ctx.createBiquadFilter();
        warmShelf.type = 'lowshelf';
        warmShelf.frequency.value = 285;
        warmShelf.gain.value = Math.min(5.0, profile.warmthGainDb ?? 3.6);

        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = profile.formantBrightHz ?? 2550;
        presence.Q.value = 1.1;
        presence.gain.value = 1.4;

        // Smooth de-esser cut so 's'/'t' consonants stay silky and relaxed
        const deEss = ctx.createBiquadFilter();
        deEss.type = 'peaking';
        deEss.frequency.value = 5800;
        deEss.Q.value = 2.0;
        deEss.gain.value = -3.2;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3.0;

        const outGain = ctx.createGain();
        outGain.gain.value = 0.96 * volumeScale;

        src.connect(warmShelf);
        warmShelf.connect(presence);
        presence.connect(deEss);
        deEss.connect(comp);
        comp.connect(outGain);
        outGain.connect(ctx.destination);

        activeSource = src;
        src.onended = () => {
          if (activeSource === src) activeSource = null;
          finishPlayback();
        };
        src.start(now);
        return;
      } catch (err) {
        console.warn('Chipmunk audio playback failed, falling back to browser speech:', err);
      }
    }
  }

  // Fallback on environments without Deepgram or local WAV TTS: single consistent voice with gentle pacing
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(fallbackText.replace(/[*_~`#]/g, '').slice(0, 900));
    utter.pitch = Math.max(1.42, Math.min(1.58, 1.50 + pitchDelta * 0.15));
    utter.rate = Math.max(0.82, Math.min(0.95, 0.88 * rateScale));
    utter.volume = Math.max(0.86, Math.min(1.0, 0.94 * volumeScale));
    utter.onend = () => finishPlayback();
    utter.onerror = () => finishPlayback();
    window.speechSynthesis.speak(utter);
    return;
  }

  finishPlayback();
}

export interface ActiveVoiceRecorder {
  stop: () => Promise<{ audioBase64: string; mimeType: string } | null>;
  cancel: () => void;
}

export async function startMicRecorder(): Promise<ActiveVoiceRecorder> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('Microphone recording is not supported in this browser.');
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: Blob[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.start(150);

  const cleanup = () => {
    stream.getTracks().forEach((tr) => tr.stop());
  };

  return {
    stop: () =>
      new Promise((resolve) => {
        if (recorder.state === 'inactive') {
          cleanup();
          resolve(null);
          return;
        }
        recorder.onstop = () => {
          cleanup();
          const finalType = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: finalType });
          if (blob.size < 200) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result || '');
            const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
            resolve({ audioBase64: b64, mimeType: finalType });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        };
        recorder.stop();
      }),
    cancel: () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
    },
  };
}

export function runBrowserSpeechRecognitionOnce(language = 'en-US'): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Speech recognition unavailable'));
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      reject(new Error('Browser speech recognition is unavailable; add SPRITES_DEEPGRAM_CONNECTION_ID for Nova-3 voice notes.'));
      return;
    }
    const rec = new SpeechRec();
    const langMap: Record<string, string> = {
      multi: 'en-US',
      en: 'en-US',
      es: 'es-ES',
      fr: 'fr-FR',
      de: 'de-DE',
      pt: 'pt-BR',
      ja: 'ja-JP',
    };
    rec.lang = langMap[language] || (language.includes('-') ? language : 'en-US');
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let settled = false;
    rec.onresult = (ev: any) => {
      if (settled) return;
      settled = true;
      const transcript = String(ev.results?.[0]?.[0]?.transcript ?? '').trim();
      resolve(transcript);
    };
    rec.onerror = (ev: any) => {
      if (settled) return;
      settled = true;
      reject(new Error(ev?.error ? `Voice error: ${ev.error}` : 'Could not hear speech'));
    };
    rec.onend = () => {
      if (!settled) {
        settled = true;
        resolve('');
      }
    };
    rec.start();
  });
}
