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

export interface SpeakResponsePayload {
  ok: boolean;
  source: 'deepgram' | 'browser_cute_voice';
  audioBase64: string | null;
  mimeType: string;
  voiceProfile: ClientVoiceProfile;
  emotionPitchDelta?: number;
  emotionRateScale?: number;
}

let voiceCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;

function getVoiceAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!voiceCtx) voiceCtx = new Ctx();
  if (voiceCtx.state === 'suspended') {
    void voiceCtx.resume().catch(() => {});
  }
  return voiceCtx;
}

export function stopCompanionSpeech(): void {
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

export function playSpeciesSignatureChirp(profile: ClientVoiceProfile): void {
  const ctx = getVoiceAudioContext();
  if (!ctx) return;
  const notes = profile.chirpNotesHz?.length ? profile.chirpNotesHz : [660, 880, 1046];
  const now = ctx.currentTime + 0.015;
  notes.forEach((hz, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile.chirpWave || 'sine';
    const start = now + idx * 0.055;
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.08, start + 0.075);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.065, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.12);
  });
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

function pickCuteBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const preferred = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Google US English', 'Aria', 'Jenny', 'Zira'];
  for (const name of preferred) {
    const match = voices.find((v) => v.name.includes(name) && v.lang.toLowerCase().startsWith('en'));
    if (match) return match;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0];
}

export async function playModeledCompanionSpeech(
  payload: SpeakResponsePayload,
  fallbackText: string,
  onEnded?: () => void,
): Promise<void> {
  stopCompanionSpeech();
  const profile = payload.voiceProfile;
  playSpeciesSignatureChirp(profile);

  // Path A: Studio Deepgram Aura-2 audio shaped through our real-time Web Audio Cute Companion DSP chain!
  if (payload.ok && payload.audioBase64) {
    const ctx = getVoiceAudioContext();
    if (ctx) {
      try {
        const rawBuf = base64ToArrayBuffer(payload.audioBase64);
        const audioBuf = await ctx.decodeAudioData(rawBuf.slice(0));
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;

        // Miniature companion formant + pitch modeling (semitone shift + subtle emotion nuance)
        const totalSemi = (profile.pitchSemitones ?? 2.6) + (payload.emotionPitchDelta ?? 0);
        const rate = Math.max(0.88, Math.min(1.32, Math.pow(2, totalSemi / 12) * (payload.emotionRateScale ?? 1.0)));
        src.playbackRate.value = rate;

        // Plush cozy warmth so cute high voices stay rounded and never tinny
        const warmShelf = ctx.createBiquadFilter();
        warmShelf.type = 'lowshelf';
        warmShelf.frequency.value = 260;
        warmShelf.gain.value = profile.warmthGainDb ?? 3.2;

        // Species character presence band
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = profile.formantBrightHz ?? 2600;
        presence.Q.value = 1.35;
        presence.gain.value = 2.4;

        // Fairy-tale air sparkle shelf
        const sparkle = ctx.createBiquadFilter();
        sparkle.type = 'highshelf';
        sparkle.frequency.value = 6400;
        sparkle.gain.value = profile.airSparkleDb ?? 2.4;

        // Smooth compressor for warm, consistent storytelling volume
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;

        const outGain = ctx.createGain();
        outGain.gain.value = 0.94;

        src.connect(warmShelf);
        warmShelf.connect(presence);
        presence.connect(sparkle);
        sparkle.connect(comp);
        comp.connect(outGain);
        outGain.connect(ctx.destination);

        activeSource = src;
        src.onended = () => {
          if (activeSource === src) activeSource = null;
          onEnded?.();
        };
        // Start right after the brief cute chirp (~140ms)
        src.start(ctx.currentTime + 0.14);
        return;
      } catch (err) {
        console.warn('Deepgram audio decode failed, falling back to browser cute speech:', err);
      }
    }
  }

  // Path B: Graceful Browser Cute Voice Fallback tuned to the exact species profile
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(fallbackText.replace(/[*_~`#]/g, '').slice(0, 900));
    const chosen = pickCuteBrowserVoice();
    if (chosen) utter.voice = chosen;
    const pitchNorm = Math.max(1.05, Math.min(1.68, 1.0 + ((profile.pitchSemitones ?? 2.6) + (payload.emotionPitchDelta ?? 0)) * 0.14));
    utter.pitch = pitchNorm;
    utter.rate = Math.max(0.88, Math.min(1.22, (profile.speakingRate ?? 1.02) * (payload.emotionRateScale ?? 1.0)));
    utter.volume = 0.92;
    utter.onend = () => onEnded?.();
    utter.onerror = () => onEnded?.();
    window.setTimeout(() => {
      try {
        window.speechSynthesis.speak(utter);
      } catch {
        onEnded?.();
      }
    }, 150);
    return;
  }

  onEnded?.();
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

export function runBrowserSpeechRecognitionOnce(): Promise<string> {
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
    rec.lang = 'en-US';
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
