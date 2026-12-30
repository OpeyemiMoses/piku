export type ApiFetchFn = <T = any>(
  path: string,
  options?: { method?: string; body?: unknown; token?: string | null },
) => Promise<T>;

export interface VaultStatePayload {
  placeId: string;
  partnerName: string;
  logoItemId: string;
  logoName: string;
  solveCount: number;
  currentTier: number;
  ownedQty: number;
  spareQty: number;
  cooldownRemainingSeconds: number;
  challenge: {
    challengeId: string;
    tier: number;
    tierLabel: string;
    kind: string;
    kindLabel: string;
    prompt: string;
    encodedMessage: string | null;
    decoderRule: string | null;
    hint: string;
  };
}

