import crypto from 'node:crypto';
import { generateId, type DbClient } from '@piku/db';
import { ITEM_CATALOGUE } from '@piku/shared';
import { recordCoinLedgerEntry } from './economy.service.js';
import { awardGrowthXpAndStreak } from './expansion.service.js';

import {
  PARTNER_VAULT_META,
  PUZZLE_BANK,
  type PartnerPlaceKey,
  type PartnerVaultMeta,
  type PuzzleKind,
  type PuzzleTemplate,
} from './partner-vault.catalog.js';

export { PARTNER_VAULT_META, type PartnerPlaceKey, type PartnerVaultMeta, type PuzzleKind };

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
