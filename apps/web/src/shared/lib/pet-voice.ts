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
let activeLfo: OscillatorNode | null = null;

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
  if (activeLfo) {
    try {
      activeLfo.stop();
      activeLfo.disconnect();
    } catch {
      // ignore
    }
    activeLfo = null;
  }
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
    if (activeLfo) {
      try {
        activeLfo.stop();
        activeLfo.disconnect();
      } catch {
        // ignore
      }
      activeLfo = null;
    }
    clearVoiceCaption();
    onEnded?.();
  };

  const pitchDelta = tone?.pitchDelta ?? payload.emotionPitchDelta ?? 0;
  const rateScale = Math.max(0.82, Math.min(1.14, tone?.rateScale ?? payload.emotionRateScale ?? 1.0));
  const warmthDeltaDb = tone?.warmthDeltaDb ?? 0;
  const brightnessDeltaDb = tone?.brightnessDeltaDb ?? 0;
  const lowpassHz = tone?.lowpassHz ?? null;
  const volumeScale = Math.max(0.78, Math.min(1.04, tone?.volumeScale ?? 0.96));
  const contourMode = tone?.contourMode ?? 'steady';
  const inflectionCents = tone?.inflectionCents ?? 0;

  // Authentic expressive companion varispeed engine with live emotional prosody:
  // Shifts both pitch & formants per species, then layers emotion-driven tempo, pitch contour,
  // warmth/brightness EQ, and pillowy softness for sleepy/cozy/tender moments.
  if (payload.ok && payload.audioBase64) {
    const ctx = getVoiceAudioContext();
    if (ctx) {
      try {
        const rawBuf = base64ToArrayBuffer(payload.audioBase64);
        const decoded = await ctx.decodeAudioData(rawBuf.slice(0));

        const totalSemi = Math.max(
          2.2,
          Math.min(6.0, (profile.pitchSemitones ?? 4.2) + pitchDelta),
        );
        const chipmunkRate = Math.pow(2, totalSemi / 12);

        // Apply emotional tempo scaling around the calm base word pace
        const emotionalWordPace = Math.max(
          0.72,
          Math.min(0.98, (profile.speakingRate ?? 0.96) * 0.86 * rateScale),
        );
        const stretchRatio = payload.preSlowedForChipmunk ? 1.1 / rateScale : chipmunkRate / emotionalWordPace;
        const finalBuf = wsolaTimeStretchBuffer(ctx, decoded, Math.max(1.0, stretchRatio));

        const src = ctx.createBufferSource();
        src.buffer = finalBuf;
        src.playbackRate.value = chipmunkRate;

        const now = ctx.currentTime + 0.02;
        const playDur = Math.max(0.4, finalBuf.duration / chipmunkRate);

        // Expressive emotional pitch contour automation via AudioParam detune
        if (contourMode === 'rise' && inflectionCents !== 0) {
          // Curious upward lilt toward the end of the phrase
          src.detune.setValueAtTime(0, now);
          src.detune.linearRampToValueAtTime(inflectionCents * 0.3, now + playDur * 0.65);
          src.detune.linearRampToValueAtTime(inflectionCents, now + playDur * 0.94);
        } else if (contourMode === 'fall' && inflectionCents !== 0) {
          // Sleepy / tender gentle downward sigh contour
          src.detune.setValueAtTime(Math.abs(inflectionCents) * 0.25, now);
          src.detune.linearRampToValueAtTime(0, now + playDur * 0.45);
          src.detune.linearRampToValueAtTime(inflectionCents, now + playDur * 0.95);
        } else if (contourMode === 'swell' && inflectionCents !== 0) {
          // Excited / proud warm energetic crest
          src.detune.setValueAtTime(0, now);
          src.detune.linearRampToValueAtTime(inflectionCents, now + Math.min(0.55, playDur * 0.3));
          src.detune.linearRampToValueAtTime(inflectionCents * 0.45, now + playDur * 0.88);
        } else if (contourMode === 'bounce' && inflectionCents !== 0) {
          // Playful / festive subtle joyful lilt using a smooth low-frequency oscillator
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.value = 3.0;
          lfoGain.gain.value = Math.min(26, Math.abs(inflectionCents));
          lfo.connect(lfoGain);
          lfoGain.connect(src.detune);
          lfo.start(now);
          lfo.stop(now + playDur + 0.15);
          activeLfo = lfo;
        }

        // Plush cozy warmth tuned by emotion
        const warmShelf = ctx.createBiquadFilter();
        warmShelf.type = 'lowshelf';
        warmShelf.frequency.value = 285;
        warmShelf.gain.value = Math.max(1.0, Math.min(7.0, (profile.warmthGainDb ?? 3.6) + warmthDeltaDb));

        // Emotion-shaped presence sparkle
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = profile.formantBrightHz ?? 2550;
        presence.Q.value = 1.1;
        presence.gain.value = Math.max(-2.0, Math.min(4.2, 1.4 + brightnessDeltaDb));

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
        if (lowpassHz) {
          const softLp = ctx.createBiquadFilter();
          softLp.type = 'lowpass';
          softLp.frequency.value = lowpassHz;
          softLp.Q.value = 0.7;
          deEss.connect(softLp);
          softLp.connect(comp);
        } else {
          deEss.connect(comp);
        }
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

  // Fallback on environments without Deepgram or local WAV TTS: emotion-tuned browser speech
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(fallbackText.replace(/[*_~`#]/g, '').slice(0, 900));
    utter.pitch = Math.max(0.95, Math.min(1.9, 1.48 + pitchDelta * 0.16));
    utter.rate = Math.max(0.74, Math.min(1.12, 0.88 * rateScale));
    utter.volume = Math.max(0.72, Math.min(1.0, 0.94 * volumeScale));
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
