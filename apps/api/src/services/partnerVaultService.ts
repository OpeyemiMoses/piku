import crypto from 'node:crypto';
import { generateId, type DbClient } from '@piku/db';
import { ITEM_CATALOGUE } from '@piku/shared';
import { recordCoinLedgerEntry } from './economyService.js';
import { awardGrowthXpAndStreak } from './expansionService.js';

export type PartnerPlaceKey =
  | 'box_post'
  | 'pinecone_library'
  | 'deepgram_radio'
  | 'flyio_skyport'
  | 'workos_gatehouse';

export interface PartnerVaultMeta {
  placeId: PartnerPlaceKey;
  partnerName: string;
  logoItemId: string;
  logoName: string;
  destinationId: string;
}

export const PARTNER_VAULT_META: Record<PartnerPlaceKey, PartnerVaultMeta> = {
  box_post: {
    placeId: 'box_post',
    partnerName: 'Box',
    logoItemId: 'partner_logo_box',
    logoName: 'Box Cobalt Emblem',
    destinationId: 'marketplace',
  },
  pinecone_library: {
    placeId: 'pinecone_library',
    partnerName: 'Pinecone',
    logoItemId: 'partner_logo_pinecone',
    logoName: 'Pinecone Woodland Emblem',
    destinationId: 'forest',
  },
  deepgram_radio: {
    placeId: 'deepgram_radio',
    partnerName: 'Deepgram',
    logoItemId: 'partner_logo_deepgram',
    logoName: 'Deepgram Voice Emblem',
    destinationId: 'arcade',
  },
  flyio_skyport: {
    placeId: 'flyio_skyport',
    partnerName: 'Fly.io',
    logoItemId: 'partner_logo_flyio',
    logoName: 'Fly.io Skyport Emblem',
    destinationId: 'observatory',
  },
  workos_gatehouse: {
    placeId: 'workos_gatehouse',
    partnerName: 'WorkOS',
    logoItemId: 'partner_logo_workos',
    logoName: 'WorkOS Guardian Emblem',
    destinationId: 'park',
  },
};

export type PuzzleKind = 'riddle' | 'caesar_cipher' | 'atbash_cipher' | 'number_code' | 'reverse_cipher' | 'acrostic_cipher';

interface PuzzleTemplate {
  id: string;
  placeId: PartnerPlaceKey;
  minTier: 1 | 2 | 3 | 4;
  kind: PuzzleKind;
  /** Plain riddle text OR secret plaintext word/phrase to encode dynamically */
  prompt?: string;
  secretPhrase?: string;
  clueContext?: string;
  acceptedAnswers: string[];
  canonicalAnswer: string;
  hint: string;
  didYouKnow: string;
}

export interface ActiveVaultChallenge {
  challengeId: string;
  templateId: string;
  tier: number;
  tierLabel: string;
  kind: PuzzleKind;
  kindLabel: string;
  prompt: string;
  encodedMessage: string | null;
  decoderRule: string | null;
  hint: string;
  /** Stored only server-side inside DB JSON; NEVER sent directly to client! */
  acceptedAnswers: string[];
  canonicalAnswer: string;
  didYouKnow: string;
}

export interface PublicVaultChallenge {
  challengeId: string;
  tier: number;
  tierLabel: string;
  kind: PuzzleKind;
  kindLabel: string;
  prompt: string;
  encodedMessage: string | null;
  decoderRule: string | null;
  hint: string;
}

// ---------- Deterministic Cipher Encoders ----------

function caesarEncode(text: string, shift: number): string {
  const s = ((shift % 26) + 26) % 26;
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const code = ch.charCodeAt(0) - 65;
    return String.fromCharCode(((code + s) % 26) + 65);
  });
}

function atbashEncode(text: string): string {
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const code = ch.charCodeAt(0) - 65;
    return String.fromCharCode(90 - code);
  });
}

function a1z26Encode(text: string): string {
  return text
    .toUpperCase()
    .split(/\s+/)
    .map((word) =>
      word
        .replace(/[^A-Z]/g, '')
        .split('')
        .map((ch) => String(ch.charCodeAt(0) - 64))
        .join('-'),
    )
    .join('  /  ');
}

function reverseWordsEncode(text: string): string {
  return text
    .toUpperCase()
    .split(/\s+/)
    .map((w) => w.split('').reverse().join(''))
    .join(' ');
}

function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^(a|an|the)\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- 40 Curated Partner-Specific Riddles & Ciphers (8 per partner across Tiers 1-4) ----------

const PUZZLE_BANK: PuzzleTemplate[] = [
  // ===================== 1. BOX (box_post) =====================
  {
    id: 'box_t1_riddle_vault',
    placeId: 'box_post',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'I am dressed in cobalt blue and hold diaries, photos, and team files for over 120,000 companies. I never forget a folder or who is allowed to peek inside. What 3-letter cloud home am I?',
    acceptedAnswers: ['box', 'box cloud', 'box vault'],
    canonicalAnswer: 'Box',
    hint: 'It is also the word for a cardboard parcel you mail at a post office!',
    didYouKnow:
      'Over 120,000 enterprises trust Box as their Intelligent Content Cloud, and in PIKU your companion uses the Box Sprites Connector to read your notes and archive real Markdown diaries and Polaroids.',
  },
  {
    id: 'box_t1_riddle_permissions',
    placeId: 'box_post',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'In Box, two agents can look at the same shared folder, yet one can open the secret admin room and the other cannot. What built-in rule decides who can see or edit each file?',
    acceptedAnswers: ['permissions', 'permission', 'access control', 'governance'],
    canonicalAnswer: 'Permissions',
    hint: 'Starts with P and ends with S: what you ask for before opening someone else’s diary!',
    didYouKnow:
      'Box enforces enterprise-grade folder permissions automatically. When you connect an AI agent to Box, the agent inherits your exact permission boundaries so it can never peek into restricted folders.',
  },
  {
    id: 'box_t2_caesar_oauth',
    placeId: 'box_post',
    minTier: 2,
    kind: 'caesar_cipher',
    secretPhrase: 'OAUTH',
    clueContext:
      'Decipher the 5-letter secure sign-in handshake that lets your Fly.io Sprite connect to your Box folder without ever storing your password or raw token inside the Sprite:',
    acceptedAnswers: ['oauth', 'oauth2', 'oauth 2'],
    canonicalAnswer: 'OAuth',
    hint: 'It starts with O and ends with AUTH, used whenever you click "Authorize" to link an app safely.',
    didYouKnow:
      'With Fly.io Sprites Box OAuth Connector, you click Authorize once and the Sprites Gateway handles credentials for you, so zero raw OAuth tokens ever sit inside your companion Sprite.',
  },
  {
    id: 'box_t2_riddle_context',
    placeId: 'box_post',
    minTier: 2,
    kind: 'riddle',
    prompt:
      'Rather than acting like a dusty one-way backup drawer, AI agents read multiple PDFs and Markdown notes inside Box and write back a brand-new recommendation. What 7-letter word describes the background knowledge those files give an agent?',
    acceptedAnswers: ['context', 'context layer'],
    canonicalAnswer: 'Context',
    hint: 'Starts with C: "Giving an agent real file _______ so it does not have to guess."',
    didYouKnow:
      'Box turns cloud file storage into a live context layer for AI agents. Agents can read quotes, diaries, or project briefs directly from Box, reason across them, and upload synthesized Markdown reports right back.',
  },
  {
    id: 'box_t2_reverse_shared',
    placeId: 'box_post',
    minTier: 2,
    kind: 'reverse_cipher',
    secretPhrase: 'SHARED FOLDER',
    clueContext:
      'Decode this reversed Box Post Office dispatch describing the space where multiple companions read and co-author Friendship Almanacs together:',
    acceptedAnswers: ['shared folder', 'shared folders'],
    canonicalAnswer: 'Shared Folder',
    hint: 'Read each word backwards from right to left!',
    didYouKnow:
      'Multi-agent workflows shine on Box because several agents with different roles can read and write to the exact same Shared Folder like a lightweight, human-readable database.',
  },
  {
    id: 'box_t3_atbash_ocr',
    placeId: 'box_post',
    minTier: 3,
    kind: 'atbash_cipher',
    secretPhrase: 'CONTENT CLOUD',
    clueContext:
      'Mirror-decode (Atbash: A<->Z, B<->Y) Box’s signature 2-word platform category for managing files, metadata, and AI workflows:',
    acceptedAnswers: ['content cloud', 'intelligent content cloud'],
    canonicalAnswer: 'Content Cloud',
    hint: 'First word has 7 letters (what lives inside files); second word has 5 letters (where files float online).',
    didYouKnow:
      'Box calls itself the Intelligent Content Cloud because it pairs secure cloud file storage with built-in AI extraction, OCR, governance, and version history.',
  },
  {
    id: 'box_t3_number_multipart',
    placeId: 'box_post',
    minTier: 3,
    kind: 'number_code',
    secretPhrase: 'ATTRIBUTES',
    clueContext:
      'Decode this A1Z26 postal code (1=A, 2=B ... 26=Z) to uncover the required first form part that MUST come before the file bytes when uploading to Box:',
    acceptedAnswers: ['attributes', 'attribute'],
    canonicalAnswer: 'Attributes',
    hint: '10 letters starting with A-T-T: carries the JSON filename and parent folder ID in Box uploads.',
    didYouKnow:
      'A classic Box Upload API rule: in multipart file uploads, the JSON "attributes" part must strictly precede the binary "file" part, or Box rejects the upload.',
  },
  {
    id: 'box_t4_caesar_governance',
    placeId: 'box_post',
    minTier: 4,
    kind: 'caesar_cipher',
    secretPhrase: 'VERSIONING',
    clueContext:
      'Master Vault Cipher! Decode this shifted Box secret naming the feature that preserves older drafts whenever an agent updates an existing Markdown chronicle:',
    acceptedAnswers: ['versioning', 'versions', 'file versioning'],
    canonicalAnswer: 'Versioning',
    hint: '10 letters starting with V: keeps v1, v2, and v3 safe when overwriting a file.',
    didYouKnow:
      'Box automatically tracks file versions when you upload updated content to an existing file ID, letting both humans and AI agents iterate on living documents without losing past drafts.',
  },

  // ===================== 2. PINECONE (pinecone_library) =====================
  {
    id: 'pine_t1_riddle_vector',
    placeId: 'pinecone_library',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'I turn sentences, feelings, and discoveries into lists of numbers so your pet remembers by meaning instead of exact keywords. What 6-letter math arrow am I?',
    acceptedAnswers: ['vector', 'vectors', 'embedding', 'embeddings'],
    canonicalAnswer: 'Vector',
    hint: 'Starts with V: Pinecone is famous as a serverless ______ database!',
    didYouKnow:
      'Pinecone maps text and memories into high-dimensional vectors so asking for "a cozy rainy afternoon" retrieves matching memories even if those exact words never appeared.',
  },
  {
    id: 'pine_t1_riddle_namespace',
    placeId: 'pinecone_library',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'Inside one Pinecone index, every companion in PIKU gets its own private slice so two pets never mix up their secret diaries. What 9-letter word names each isolated slice?',
    acceptedAnswers: ['namespace', 'namespaces'],
    canonicalAnswer: 'Namespace',
    hint: 'Combine "name" + "space" into one word!',
    didYouKnow:
      'Pinecone Namespaces partition a single fast index into isolated tenant slices (like comp_<id> for each pet and world_collective for shared village rumors) with zero cross-leakage.',
  },
  {
    id: 'pine_t2_caesar_hybrid',
    placeId: 'pinecone_library',
    minTier: 2,
    kind: 'caesar_cipher',
    secretPhrase: 'HYBRID SEARCH',
    clueContext:
      'Decipher this woodland library scroll to reveal Pinecone’s technique that blends semantic meaning WITH exact full-text keyword matching:',
    acceptedAnswers: ['hybrid search', 'hybrid'],
    canonicalAnswer: 'Hybrid Search',
    hint: 'Two words: the first means a blend of two approaches (6 letters, starts with H).',
    didYouKnow:
      'Pinecone goes far beyond basic vector RAG by supporting Hybrid Search, combining dense semantic similarity with full-text lexical matching so exact names and fuzzy vibes both rank accurately.',
  },
  {
    id: 'pine_t2_reverse_embed',
    placeId: 'pinecone_library',
    minTier: 2,
    kind: 'reverse_cipher',
    secretPhrase: 'EMBEDDING',
    clueContext:
      'Unscramble this mirrored Pinecone library tag naming the AI representation generated by hosted models like llama-text-embed-v2:',
    acceptedAnswers: ['embedding', 'embeddings'],
    canonicalAnswer: 'Embedding',
    hint: 'Read the single word backwards from right to left!',
    didYouKnow:
      'Pinecone offers hosted inference models like llama-text-embed-v2 directly through its API and Fly.io Sprites Connector, so agents can turn text into searchable embeddings with one call.',
  },
  {
    id: 'pine_t2_riddle_swarm',
    placeId: 'pinecone_library',
    minTier: 2,
    kind: 'riddle',
    prompt:
      'Ten Sprites explore different corners of the world and deposit what they learn into one fast shared Pinecone index so every other Sprite can query it. What 5-letter nature word describes a coordinated group of agents working together?',
    acceptedAnswers: ['swarm', 'agent swarm', 'swarms'],
    canonicalAnswer: 'Swarm',
    hint: 'Bees fly in one, and multi-agent AI teams are called an agent _____!',
    didYouKnow:
      'Using Pinecone as a shared trace store lets an entire swarm of Fly.io Sprites write fast into private namespaces while publishing discoveries into a shared collective index.',
  },
  {
    id: 'pine_t3_atbash_documents',
    placeId: 'pinecone_library',
    minTier: 3,
    kind: 'atbash_cipher',
    secretPhrase: 'DOCUMENTS API',
    clueContext:
      'Mirror-decode (Atbash: A<->Z, B<->Y) the newer Pinecone 2026-10 feature that lets indexes store structured fields and run native hybrid text search:',
    acceptedAnswers: ['documents api', 'documents', 'document api'],
    canonicalAnswer: 'Documents API',
    hint: 'First word (9 letters) is what you store in a library; second word is a 3-letter developer acronym.',
    didYouKnow:
      'Pinecone’s 2026-10 Documents API lets you define document schemas and run combined semantic and full-text search directly without managing raw vectors manually.',
  },
  {
    id: 'pine_t3_number_cosine',
    placeId: 'pinecone_library',
    minTier: 3,
    kind: 'number_code',
    secretPhrase: 'COSINE',
    clueContext:
      'Decode this A1Z26 math rune (1=A ... 26=Z) naming the classic geometric similarity metric used to measure how close two memory vectors point:',
    acceptedAnswers: ['cosine', 'cosine similarity'],
    canonicalAnswer: 'Cosine',
    hint: '6-letter trigonometry word paired with "sine"!',
    didYouKnow:
      'Cosine similarity compares the angle between two vectors in embedding space, letting Pinecone score how closely a question matches a companion’s past memory.',
  },
  {
    id: 'pine_t4_caesar_serverless',
    placeId: 'pinecone_library',
    minTier: 4,
    kind: 'caesar_cipher',
    secretPhrase: 'SERVERLESS',
    clueContext:
      'Master Library Cipher! Decode the 10-letter scaling architecture that lets Pinecone handle huge bursts of parallel Sprite queries and scale back down automatically:',
    acceptedAnswers: ['serverless'],
    canonicalAnswer: 'Serverless',
    hint: 'Starts with S and ends with LESS: no clusters to provision or size by hand.',
    didYouKnow:
      'Pinecone Serverless separates storage from compute so agent swarms can fire rapid fan-out queries and scale down to near-zero cost when idle.',
  },

  // ===================== 3. DEEPGRAM (deepgram_radio) =====================
  {
    id: 'dg_t1_riddle_nova',
    placeId: 'deepgram_radio',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'Named after a bright exploding star, I am Deepgram’s flagship speech-to-text model that listens to your voice commands in multiple languages. What 4-letter star word (plus version 3) am I?',
    acceptedAnswers: ['nova', 'nova 3', 'nova3', 'nova-3'],
    canonicalAnswer: 'Nova-3',
    hint: '4 letters starting with N (think super____)!',
    didYouKnow:
      'Deepgram Nova-3 delivers ultra-fast, high-accuracy multilingual speech-to-text, powering PIKU’s hands-free voice commands and Starlight Radio call-ins.',
  },
  {
    id: 'dg_t1_riddle_aura',
    placeId: 'deepgram_radio',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'While Nova listens to your microphone, I am the glowing 4-letter Deepgram text-to-speech model family that gives all 12 PIKU species expressive voices. What am I?',
    acceptedAnswers: ['aura', 'aura 2', 'aura2', 'aura-2'],
    canonicalAnswer: 'Aura-2',
    hint: '4 letters starting with A: also means a warm glowing atmosphere around someone!',
    didYouKnow:
      'Deepgram Aura-2 generates natural, low-latency speech synthesis, which PIKU pairs with custom species vocal shaping so every pet speaks aloud with its own personality.',
  },
  {
    id: 'dg_t2_caesar_captions',
    placeId: 'deepgram_radio',
    minTier: 2,
    kind: 'caesar_cipher',
    secretPhrase: 'CAPTIONS',
    clueContext:
      'Decipher this studio transmission naming the accessibility feature that displays readable live text whenever your companion speaks:',
    acceptedAnswers: ['captions', 'caption', 'closed captions', 'subtitles'],
    canonicalAnswer: 'Captions',
    hint: '8 letters starting with C: what appears at the bottom of a screen so everyone can follow along.',
    didYouKnow:
      'Voice AI is a superpower for accessibility: real-time captions, multilingual transcription, and hands-free voice control open apps to people who cannot rely on keyboards or audio alone.',
  },
  {
    id: 'dg_t2_reverse_voice',
    placeId: 'deepgram_radio',
    minTier: 2,
    kind: 'reverse_cipher',
    secretPhrase: 'VOICE AGENT',
    clueContext:
      'Decode this reversed Starlight Radio cue naming an AI companion that can both listen, think, take action, and speak back end-to-end:',
    acceptedAnswers: ['voice agent', 'voice agents'],
    canonicalAnswer: 'Voice Agent',
    hint: 'Read each of the two words backwards!',
    didYouKnow:
      'Deepgram provides an end-to-end stack for Voice Agents, combining Speech-to-Text, Text-to-Speech, and conversational orchestration so users can control apps naturally by speaking.',
  },
  {
    id: 'dg_t2_riddle_accessibility',
    placeId: 'deepgram_radio',
    minTier: 2,
    kind: 'riddle',
    prompt:
      'Whether a parent is holding a baby or a player cannot use their hands on a keyboard, saying "Go explore Forest" lets them play effortlessly. What 13-letter word means designing tech so everyone can use it?',
    acceptedAnswers: ['accessibility', 'accessible'],
    canonicalAnswer: 'Accessibility',
    hint: 'Starts with A-C-C-E-S-S and ends with -ILITY!',
    didYouKnow:
      'Deepgram specifically champions accessibility and creative hands-free voice UX, turning voice from a novelty gimmick into a genuinely empowering interface.',
  },
  {
    id: 'dg_t3_atbash_transcribe',
    placeId: 'deepgram_radio',
    minTier: 3,
    kind: 'atbash_cipher',
    secretPhrase: 'TRANSCRIBE',
    clueContext:
      'Mirror-decode (Atbash: A<->Z, B<->Y) the 10-letter verb for converting spoken audio waveforms into crisp, punctuated text:',
    acceptedAnswers: ['transcribe', 'transcription'],
    canonicalAnswer: 'Transcribe',
    hint: 'Starts with T-R-A-N-S and ends with -SCRIBE (to write down speech).',
    didYouKnow:
      'Deepgram’s /v1/listen endpoint transcribes audio with smart formatting, punctuation, and automatic language detection across dozens of languages.',
  },
  {
    id: 'dg_t3_number_multilingual',
    placeId: 'deepgram_radio',
    minTier: 3,
    kind: 'number_code',
    secretPhrase: 'MULTI',
    clueContext:
      'Decode this A1Z26 radio frequency (1=A ... 26=Z) to uncover the 5-letter Deepgram Nova-3 language parameter that automatically detects English, Spanish, French, Japanese, and more:',
    acceptedAnswers: ['multi', 'multilingual'],
    canonicalAnswer: 'Multi',
    hint: '5 letters starting with M: short for "multiple" languages!',
    didYouKnow:
      'Passing language=multi to Deepgram Nova-3 unlocks automatic multilingual recognition and code-switching without forcing players to manually flip language modes mid-sentence.',
  },
  {
    id: 'dg_t4_caesar_synthesis',
    placeId: 'deepgram_radio',
    minTier: 4,
    kind: 'caesar_cipher',
    secretPhrase: 'SYNTHESIS',
    clueContext:
      'Master Studio Cipher! Decode the 9-letter audio engineering word for generating human-like spoken speech from written text:',
    acceptedAnswers: ['synthesis', 'speech synthesis'],
    canonicalAnswer: 'Synthesis',
    hint: '9 letters starting with S-Y-N: the "S" in TTS (Text-to-Speech _________).',
    didYouKnow:
      'Deepgram’s /v1/speak HTTP synthesis API buffers crisp audio streams right through the Fly.io Sprites Connector without exposing a single raw API key inside the Sprite.',
  },

  // ===================== 4. FLY.IO (flyio_skyport) =====================
  {
    id: 'fly_t1_riddle_sprite',
    placeId: 'flyio_skyport',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'In folklore I am a tiny mischievous woodland creature; on Fly.io I am a persistent, hardware-isolated Linux sandbox where your personal AI companion lives. What 6-letter word am I?',
    acceptedAnswers: ['sprite', 'sprites', 'fly sprite', 'fly sprites'],
    canonicalAnswer: 'Sprite',
    hint: 'Starts with S-P-R: every PIKU pet runs on its own Fly.io ______!',
    didYouKnow:
      'Fly.io Sprites are stateful, hardware-isolated microVM computers built specifically for personal AI agents, waking up in milliseconds and sleeping cleanly when idle.',
  },
  {
    id: 'fly_t1_riddle_edge',
    placeId: 'flyio_skyport',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'Instead of forcing every player across the world to reach one lonely server far away, Fly.io runs apps in 30+ global cities right next to users. What 4-letter word describes computing close to the user?',
    acceptedAnswers: ['edge', 'the edge', 'edge computing'],
    canonicalAnswer: 'Edge',
    hint: '4 letters starting with E: the outer border of a network, closest to players!',
    didYouKnow:
      'Fly.io deploys apps and microVMs globally across edge regions like Tokyo (nrt), London (lhr), Virginia (iad), Frankfurt (fra), and Sydney (syd) to slash round-trip latency.',
  },
  {
    id: 'fly_t2_caesar_connector',
    placeId: 'flyio_skyport',
    minTier: 2,
    kind: 'caesar_cipher',
    secretPhrase: 'CONNECTOR',
    clueContext:
      'Decipher this Skyport flight log to reveal the Fly.io Sprites feature that injects Box, Pinecone, Deepgram, and OpenRouter auth at the gateway so zero raw keys sit inside a Sprite:',
    acceptedAnswers: ['connector', 'connectors', 'sprites connector'],
    canonicalAnswer: 'Connector',
    hint: '9 letters starting with C-O-N: links a Sprite safely to external services!',
    didYouKnow:
      'Fly.io Sprites Connectors act as a zero-secret gateway proxy: you authorize Box, Pinecone, Deepgram, or OpenRouter once in Fly’s dashboard, and grant access per Sprite prefix.',
  },
  {
    id: 'fly_t2_reverse_microvm',
    placeId: 'flyio_skyport',
    minTier: 2,
    kind: 'reverse_cipher',
    secretPhrase: 'FIRECRACKER',
    clueContext:
      'Decode this reversed Skyport blueprint naming the lightweight microVM virtualization engine that gives every Fly Machine hardware isolation:',
    acceptedAnswers: ['firecracker', 'firecracker microvm'],
    canonicalAnswer: 'Firecracker',
    hint: 'Read the single festive word backwards from right to left!',
    didYouKnow:
      'Fly.io runs containers inside Firecracker microVMs, combining container-fast startup speeds with strong hardware-level virtual machine isolation.',
  },
  {
    id: 'fly_t2_riddle_sleep',
    placeId: 'flyio_skyport',
    minTier: 2,
    kind: 'riddle',
    prompt:
      'When your companion finishes its offline journal entry, its Fly.io Sprite automatically pauses itself so you only pay for active compute seconds. What 5-letter cozy action does the Sprite do between tasks?',
    acceptedAnswers: ['sleep', 'sleeps', 'sleeping', 'scale to zero'],
    canonicalAnswer: 'Sleep',
    hint: '5 letters starting with S: the same thing your pet does curled up in its bed!',
    didYouKnow:
      'Fly.io Sprites and Machines automatically sleep when idle and wake instantly on incoming requests, keeping personal agent hosting super affordable.',
  },
  {
    id: 'fly_t3_atbash_gateway',
    placeId: 'flyio_skyport',
    minTier: 3,
    kind: 'atbash_cipher',
    secretPhrase: 'ANYCAST',
    clueContext:
      'Mirror-decode (Atbash: A<->Z, B<->Y) the 7-letter global networking magic Fly.io uses to route every player automatically to the nearest edge region:',
    acceptedAnswers: ['anycast', 'anycast routing'],
    canonicalAnswer: 'Anycast',
    hint: '7 letters starting with A-N-Y: one IP address announced from every Fly region worldwide.',
    didYouKnow:
      'Fly.io’s global Anycast network routes incoming player traffic automatically to the closest healthy edge region without complicated DNS gymnastics.',
  },
  {
    id: 'fly_t3_number_sandbox',
    placeId: 'flyio_skyport',
    minTier: 3,
    kind: 'number_code',
    secretPhrase: 'SANDBOX',
    clueContext:
      'Decode this A1Z26 Skyport coordinate (1=A ... 26=Z) naming the isolated playground environment where an AI agent can run code and shell tools safely:',
    acceptedAnswers: ['sandbox', 'sandboxes'],
    canonicalAnswer: 'Sandbox',
    hint: '7 letters: kids build castles in one at the park, and agents run code safely inside one!',
    didYouKnow:
      'Every Fly Sprite is a persistent Linux sandbox you can even SSH into directly, run tools inside, and checkpoint while keeping each user’s companion cleanly isolated.',
  },
  {
    id: 'fly_t4_caesar_machines',
    placeId: 'flyio_skyport',
    minTier: 4,
    kind: 'caesar_cipher',
    secretPhrase: 'MACHINES',
    clueContext:
      'Master Skyport Cipher! Decode the 8-letter name of Fly.io’s fast-booting programmable microVM compute units:',
    acceptedAnswers: ['machines', 'fly machines', 'machine'],
    canonicalAnswer: 'Machines',
    hint: '8 letters starting with M: Fly ________ boot in a fraction of a second.',
    didYouKnow:
      'Fly Machines give developers API-driven control over microVMs worldwide, powering instant scale-to-zero apps, multiplayer game lobbies, and per-user AI sandboxes.',
  },

  // ===================== 5. WORKOS (workos_gatehouse) =====================
  {
    id: 'wos_t1_riddle_sso',
    placeId: 'workos_gatehouse',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'One golden pass unlocks every door in your organization without juggling twenty separate passwords. What famous 3-letter enterprise sign-in acronym does WorkOS make effortless?',
    acceptedAnswers: ['sso', 'single sign on', 'single sign-on'],
    canonicalAnswer: 'SSO',
    hint: '3 letters: stands for Single Sign-On!',
    didYouKnow:
      'WorkOS makes apps "Enterprise Ready" in days instead of months, adding SAML SSO, social login, passkeys, and multi-factor authentication through one clean API.',
  },
  {
    id: 'wos_t1_riddle_authkit',
    placeId: 'workos_gatehouse',
    minTier: 1,
    kind: 'riddle',
    prompt:
      'I am WorkOS’s ready-to-use login UI and identity toolkit that greets caretakers at the Sanctuary Gatehouse. Combine "Auth" and "Kit" into one 7-letter name!',
    acceptedAnswers: ['authkit', 'auth kit'],
    canonicalAnswer: 'AuthKit',
    hint: 'Literally "Auth" + "Kit" with no space!',
    didYouKnow:
      'WorkOS AuthKit provides hosted and customizable login, session management, passkeys, and organization switching right out of the box.',
  },
  {
    id: 'wos_t2_caesar_audit',
    placeId: 'workos_gatehouse',
    minTier: 2,
    kind: 'caesar_cipher',
    secretPhrase: 'AUDIT LOGS',
    clueContext:
      'Decipher this Gatehouse ledger entry naming the tamper-evident security timeline WorkOS records whenever an agent or caretaker performs a sensitive action:',
    acceptedAnswers: ['audit logs', 'audit log', 'audit trail'],
    canonicalAnswer: 'Audit Logs',
    hint: 'Two words (5 letters + 4 letters): a security record of who did what and when.',
    didYouKnow:
      'WorkOS Audit Logs give organizations a verifiable compliance timeline of every user and delegated AI agent action, powering PIKU’s Sprite Security Blueprint.',
  },
  {
    id: 'wos_t2_reverse_scope',
    placeId: 'workos_gatehouse',
    minTier: 2,
    kind: 'reverse_cipher',
    secretPhrase: 'LEAST PRIVILEGE',
    clueContext:
      'Decode this reversed Gatehouse oath naming the security rule where an AI agent receives ONLY the exact permissions it needs and nothing more:',
    acceptedAnswers: ['least privilege', 'principle of least privilege'],
    canonicalAnswer: 'Least Privilege',
    hint: 'Read each of the two words backwards!',
    didYouKnow:
      'Delegated Agent Auth follows the Principle of Least Privilege: your companion Sprite gets tightly scoped permissions (like companion care and its own memory namespace) rather than admin keys.',
  },
  {
    id: 'wos_t2_riddle_scim',
    placeId: 'workos_gatehouse',
    minTier: 2,
    kind: 'riddle',
    prompt:
      'When a new teammate joins or leaves a company directory, WorkOS automatically updates their app access in real time. What 4-letter protocol (rhymes with "swim") powers Directory Sync?',
    acceptedAnswers: ['scim', 'directory sync'],
    canonicalAnswer: 'SCIM',
    hint: '4 letters starting with S and ending with M (System for Cross-domain Identity Management).',
    didYouKnow:
      'WorkOS Directory Sync connects to Okta, Entra ID, Google Workspace, and more via SCIM so user provisioning and deprovisioning stay automatically in sync.',
  },
  {
    id: 'wos_t3_atbash_delegation',
    placeId: 'workos_gatehouse',
    minTier: 3,
    kind: 'atbash_cipher',
    secretPhrase: 'DELEGATION',
    clueContext:
      'Mirror-decode (Atbash: A<->Z, B<->Y) the 10-letter security concept where a human caretaker grants scoped, revocable authority to an AI Sprite to act on their behalf:',
    acceptedAnswers: ['delegation', 'delegated auth'],
    canonicalAnswer: 'Delegation',
    hint: '10 letters starting with D-E-L: handing a scoped task to a trusted helper.',
    didYouKnow:
      'WorkOS Delegated Agent Auth lets human users safely authorize AI agents with explicit scopes, audit trails, and instant revocation.',
  },
  {
    id: 'wos_t3_number_passkey',
    placeId: 'workos_gatehouse',
    minTier: 3,
    kind: 'number_code',
    secretPhrase: 'PASSKEY',
    clueContext:
      'Decode this A1Z26 Gatehouse seal (1=A ... 26=Z) to uncover the phishing-resistant, passwordless login method built into WorkOS AuthKit:',
    acceptedAnswers: ['passkey', 'passkeys'],
    canonicalAnswer: 'Passkey',
    hint: '7 letters: combines "pass" + "key", unlocked with Face ID or Touch ID!',
    didYouKnow:
      'Passkeys replace guessable passwords with cryptographic device keys, and WorkOS AuthKit lets apps offer passkeys alongside SSO and magic links seamlessly.',
  },
  {
    id: 'wos_t4_caesar_enterprise',
    placeId: 'workos_gatehouse',
    minTier: 4,
    kind: 'caesar_cipher',
    secretPhrase: 'ENTERPRISE',
    clueContext:
      'Master Gatehouse Cipher! Decode the 10-letter word in WorkOS’s famous motto "Make Your App __________ Ready":',
    acceptedAnswers: ['enterprise', 'enterprise ready'],
    canonicalAnswer: 'Enterprise',
    hint: '10 letters starting with E-N-T: also the name of a famous starship!',
    didYouKnow:
      'WorkOS’s mission is making modern apps Enterprise Ready with SSO, Directory Sync, Audit Logs, Fine-Grained Authorization, and Agent Identity out of the box.',
  },
];

function getTierLabel(tier: number): string {
  if (tier <= 1) return 'Tier 1 · First Emblem Unlock';
  if (tier === 2) return 'Tier 2 · Bazaar Spare Vault';
  if (tier === 3) return 'Tier 3 · Cryptographer Vault';
  return `Tier ${tier} · Master Vault`;
}

function getKindLabel(kind: PuzzleKind): string {
  switch (kind) {
    case 'riddle':
      return 'Partner Riddle';
    case 'caesar_cipher':
      return 'Encoded Caesar Message';
    case 'atbash_cipher':
      return 'Atbash Mirror Cipher';
    case 'number_code':
      return 'A1Z26 Number Cipher';
    case 'reverse_cipher':
      return 'Reversed Dispatch Code';
    default:
      return 'Decoded Clue';
  }
}

function instantiatePuzzle(template: PuzzleTemplate, tier: number): ActiveVaultChallenge {
  const challengeId = `vch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  let prompt = template.prompt ?? template.clueContext ?? '';
  let encodedMessage: string | null = null;
  let decoderRule: string | null = null;

  if (template.kind === 'caesar_cipher' && template.secretPhrase) {
    // Harder tiers use trickier random Caesar shifts!
    const minShift = tier <= 2 ? 2 : tier === 3 ? 4 : 6;
    const maxShift = tier <= 2 ? 5 : tier === 3 ? 9 : 13;
    const shift = minShift + Math.floor(Math.random() * (maxShift - minShift + 1));
    encodedMessage = caesarEncode(template.secretPhrase, shift);
    decoderRule =
      tier <= 2
        ? `Caesar Shift +${shift}: shift every letter BACK by ${shift} in the alphabet (e.g. ${caesarEncode('A', shift)} -> A).`
        : `Shifted Caesar +${shift}: every letter was pushed forward by ${shift} steps in the alphabet.`;
  } else if (template.kind === 'atbash_cipher' && template.secretPhrase) {
    encodedMessage = atbashEncode(template.secretPhrase);
    decoderRule = 'Atbash Mirror Code: A <-> Z, B <-> Y, C <-> X ... N <-> M.';
  } else if (template.kind === 'number_code' && template.secretPhrase) {
    encodedMessage = a1z26Encode(template.secretPhrase);
    decoderRule = 'A1Z26 Number Code: 1 = A, 2 = B, 3 = C ... 26 = Z ("/" separates words).';
  } else if (template.kind === 'reverse_cipher' && template.secretPhrase) {
    encodedMessage = reverseWordsEncode(template.secretPhrase);
    decoderRule = 'Reversed Words: each word is spelled backwards.';
  }

  return {
    challengeId,
    templateId: template.id,
    tier,
    tierLabel: getTierLabel(tier),
    kind: template.kind,
    kindLabel: getKindLabel(template.kind),
    prompt,
    encodedMessage,
    decoderRule,
    hint: template.hint,
    acceptedAnswers: template.acceptedAnswers,
    canonicalAnswer: template.canonicalAnswer,
    didYouKnow: template.didYouKnow,
  };
}

function pickRandomTemplate(placeId: PartnerPlaceKey, tier: number, avoidTemplateId?: string | null): PuzzleTemplate {
  const forPlace = PUZZLE_BANK.filter((p) => p.placeId === placeId);
  // Tier 1: minTier === 1; Tier 2: minTier === 2 (or 1..2); Tier 3: minTier === 3 (or 2..3); Tier 4+: minTier >= 3
  let eligible =
    tier <= 1
      ? forPlace.filter((p) => p.minTier === 1)
      : tier === 2
        ? forPlace.filter((p) => p.minTier === 2)
        : tier === 3
          ? forPlace.filter((p) => p.minTier === 3)
          : forPlace.filter((p) => p.minTier >= 3);
  if (eligible.length === 0) eligible = forPlace;
  const fresh = avoidTemplateId && eligible.length > 1 ? eligible.filter((p) => p.id !== avoidTemplateId) : eligible;
  const pool = fresh.length > 0 ? fresh : eligible;
  return pool[Math.floor(Math.random() * pool.length)]!;
}

function toPublicChallenge(ch: ActiveVaultChallenge): PublicVaultChallenge {
  return {
    challengeId: ch.challengeId,
    tier: ch.tier,
    tierLabel: ch.tierLabel,
    kind: ch.kind,
    kindLabel: ch.kindLabel,
    prompt: ch.prompt,
    encodedMessage: ch.encodedMessage,
    decoderRule: ch.decoderRule,
    hint: ch.hint,
  };
}

export async function getOrGeneratePartnerVault(
  db: DbClient,
  companionId: string,
  placeId: PartnerPlaceKey,
  forceReroll = false,
): Promise<{
  placeId: PartnerPlaceKey;
  partnerName: string;
  logoItemId: string;
  logoName: string;
  solveCount: number;
  currentTier: number;
  ownedQty: number;
  spareQty: number;
  cooldownRemainingSeconds: number;
  challenge: PublicVaultChallenge;
}> {
  const meta = PARTNER_VAULT_META[placeId];
  const [progRes, invRes] = await Promise.all([
    db.query<Record<string, unknown>>(
      'SELECT * FROM partner_vault_progress WHERE companion_id = $1 AND place_id = $2',
      [companionId, placeId],
    ),
    db.query<{ quantity: number }>(
      'SELECT quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [companionId, meta.logoItemId],
    ),
  ]);

  const row = progRes.rows[0];
  const solveCount = Number(row?.solve_count ?? 0);
  const ownedQty = Number(invRes.rows[0]?.quantity ?? 0);
  const spareQty = Math.max(0, ownedQty - 1);
  // Tier scales up with every Emblem solved (or if player already owns >=1 Emblem, starts at Tier 2!)
  const currentTier = Math.max(1, solveCount + 1, ownedQty >= 1 ? 2 : 1);

  const cooldownUntilMs = row?.cooldown_until ? new Date(String(row.cooldown_until)).getTime() : 0;
  const cooldownRemainingSeconds = cooldownUntilMs > Date.now() ? Math.ceil((cooldownUntilMs - Date.now()) / 1000) : 0;

  let active = (row?.active_challenge_json as ActiveVaultChallenge | null) ?? null;
  if (!active || forceReroll || active.tier !== currentTier) {
    const template = pickRandomTemplate(placeId, currentTier, active?.templateId ?? null);
    active = instantiatePuzzle(template, currentTier);
    await db.query(
      `INSERT INTO partner_vault_progress
        (companion_id, place_id, solve_count, active_challenge_id, active_challenge_json, last_solved_at, cooldown_until, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, NOW())
       ON CONFLICT (companion_id, place_id)
       DO UPDATE SET active_challenge_id = EXCLUDED.active_challenge_id,
                     active_challenge_json = EXCLUDED.active_challenge_json,
                     updated_at = NOW()`,
      [
        companionId,
        placeId,
        solveCount,
        active.challengeId,
        JSON.stringify(active),
        row?.last_solved_at ?? null,
        row?.cooldown_until ?? null,
      ],
    );
  }

  return {
    placeId,
    partnerName: meta.partnerName,
    logoItemId: meta.logoItemId,
    logoName: meta.logoName,
    solveCount,
    currentTier,
    ownedQty,
    spareQty,
    cooldownRemainingSeconds,
    challenge: toPublicChallenge(active),
  };
}

export async function solvePartnerVaultChallenge(
  db: DbClient,
  companionId: string,
  placeId: PartnerPlaceKey,
  submittedAnswer: string,
): Promise<{
  correct: boolean;
  message: string;
  canonicalAnswer?: string;
  didYouKnow?: string;
  awardedItemId?: string;
  awardedItemName?: string;
  earnedCoins?: number;
  ownedQty?: number;
  spareQty?: number;
  nextTier?: number;
  cooldownSeconds?: number;
}> {
  const meta = PARTNER_VAULT_META[placeId];
  const progRes = await db.query<Record<string, unknown>>(
    'SELECT * FROM partner_vault_progress WHERE companion_id = $1 AND place_id = $2',
    [companionId, placeId],
  );
  const row = progRes.rows[0];
  const active = (row?.active_challenge_json as ActiveVaultChallenge | null) ?? null;
  if (!active) {
    return { correct: false, message: 'Open the Emblem Vault first to draw your puzzle!' };
  }

  const cooldownUntilMs = row?.cooldown_until ? new Date(String(row.cooldown_until)).getTime() : 0;
  if (cooldownUntilMs > Date.now()) {
    const remMin = Math.ceil((cooldownUntilMs - Date.now()) / 60_000);
    return {
      correct: false,
      message: `The ${meta.partnerName} Vault is recharging for spare copies (${remMin}m left).`,
    };
  }

  const normUser = normalizeAnswer(submittedAnswer);
  if (!normUser) {
    return { correct: false, message: 'Type your decoded answer before unlocking the Vault!' };
  }

  const acceptedNorms = active.acceptedAnswers.map(normalizeAnswer);
  const isMatch = acceptedNorms.some((acc) => acc === normUser || (acc.length >= 4 && normUser.includes(acc)));

  if (!isMatch) {
    return {
      correct: false,
      message: 'Not quite! Check the clue or tap "Show Hint" and try again.',
    };
  }

  const prevSolveCount = Number(row?.solve_count ?? 0);
  const nextSolveCount = prevSolveCount + 1;
  const nextTier = nextSolveCount + 1;
  // First Emblem unlock has ZERO cooldown to try for a harder spare; spare wins apply a 15-minute cooldown
  // so extra emblems stay genuinely rare and valuable on the Player Bazaar!
  const cooldownSeconds = nextSolveCount >= 2 ? 15 * 60 : 0;
  const cooldownUntilIso = cooldownSeconds > 0 ? new Date(Date.now() + cooldownSeconds * 1000).toISOString() : null;
  const bonusCoins = nextSolveCount === 1 ? 20 : 12;
  const now = new Date().toISOString();

  // Prepare the next harder puzzle right away so the Vault advances cleanly
  const nextTemplate = pickRandomTemplate(placeId, nextTier, active.templateId);
  const nextChallenge = instantiatePuzzle(nextTemplate, nextTier);

  let nextOwnedQty = 1;

  await db.transaction(async (tx) => {
    // 1. Grant 1 copy of the sculpted 3D Partner Emblem
    const existingItem = await tx.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [companionId, meta.logoItemId],
    );
    if (existingItem.rows.length > 0) {
      nextOwnedQty = Number(existingItem.rows[0].quantity) + 1;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        nextOwnedQty,
        now,
        existingItem.rows[0].instance_id,
      ]);
    } else {
      nextOwnedQty = 1;
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, $3, 1, 'partner_vault', $4)`,
        [generateId('inv'), companionId, meta.logoItemId, now],
      );
    }

    // 2. Grant bonus Star Coins
    const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
      `SELECT instance_id, quantity FROM inventory_items
       WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
      [companionId],
    );
    let nextBal = bonusCoins;
    if (coinRes.rows.length > 0) {
      nextBal = Number(coinRes.rows[0].quantity) + bonusCoins;
      await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
        nextBal,
        now,
        coinRes.rows[0].instance_id,
      ]);
    } else {
      await tx.query(
        `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
         VALUES ($1, $2, 'currency_star_coin', $3, 'partner_vault', $4)`,
        [generateId('inv'), companionId, bonusCoins, now],
      );
    }
    await recordCoinLedgerEntry(
      tx,
      companionId,
      bonusCoins,
      nextBal,
      'discovery',
      `Cracked ${meta.partnerName} Emblem Vault (Tier ${active.tier})`,
    );

    // 3. Persist updated mastery tier + next harder puzzle
    await tx.query(
      `INSERT INTO partner_vault_progress
        (companion_id, place_id, solve_count, active_challenge_id, active_challenge_json, last_solved_at, cooldown_until, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, NOW())
       ON CONFLICT (companion_id, place_id)
       DO UPDATE SET solve_count = EXCLUDED.solve_count,
                     active_challenge_id = EXCLUDED.active_challenge_id,
                     active_challenge_json = EXCLUDED.active_challenge_json,
                     last_solved_at = EXCLUDED.last_solved_at,
                     cooldown_until = EXCLUDED.cooldown_until,
                     updated_at = NOW()`,
      [
        companionId,
        placeId,
        nextSolveCount,
        nextChallenge.challengeId,
        JSON.stringify(nextChallenge),
        now,
        cooldownUntilIso,
      ],
    );

    // 4. Record companion event & memory
    const evtId = generateId('evt');
    const summary =
      nextOwnedQty === 1
        ? `Cracked the ${meta.partnerName} Emblem Vault riddle ("${active.canonicalAnswer}") and unlocked the ${meta.logoName}!`
        : `Cracked a harder Tier ${active.tier} ${meta.partnerName} Vault cipher ("${active.canonicalAnswer}") and earned a spare ${meta.logoName} for the Player Bazaar!`;
    await tx.query(
      `INSERT INTO companion_events
        (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
       VALUES ($1, $2, 'ITEM_DISCOVERED', 'companion', $3, NULL, $4, $5::jsonb, 'proud', 0.85, $6, $6, $6)`,
      [
        evtId,
        companionId,
        meta.destinationId,
        summary,
        JSON.stringify({
          itemDefinitionId: meta.logoItemId,
          itemName: ITEM_CATALOGUE[meta.logoItemId]?.name ?? meta.logoName,
          partnerVault: placeId,
          tier: active.tier,
          answer: active.canonicalAnswer,
        }),
        now,
      ],
    );
    await tx.query(
      `INSERT INTO companion_memories
        (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
       VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'proud', 0.84, 0.98, $7::jsonb, 'shared_encounter', 'milestone', $4)`,
      [
        generateId('mem'),
        companionId,
        JSON.stringify([evtId]),
        now,
        meta.destinationId,
        summary,
        JSON.stringify([placeId, 'partner_vault', meta.partnerName.toLowerCase(), meta.logoItemId]),
      ],
    );
  });

  await awardGrowthXpAndStreak(db, companionId, 22, true, 'explore');

  return {
    correct: true,
    message:
      nextOwnedQty === 1
        ? `Vault Unlocked! You earned the 3D ${meta.logoName} (+${bonusCoins} Star Coins)!`
        : `Master Cipher Cracked! Earned a spare ${meta.logoName} (now ×${nextOwnedQty}, ready to sell on the Player Bazaar!) +${bonusCoins} Star Coins!`,
    canonicalAnswer: active.canonicalAnswer,
    didYouKnow: active.didYouKnow,
    awardedItemId: meta.logoItemId,
    awardedItemName: meta.logoName,
    earnedCoins: bonusCoins,
    ownedQty: nextOwnedQty,
    spareQty: Math.max(0, nextOwnedQty - 1),
    nextTier,
    cooldownSeconds,
  };
}
