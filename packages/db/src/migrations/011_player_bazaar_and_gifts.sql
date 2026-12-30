-- 011_player_bazaar_and_gifts.sql
-- Phase 2: Player-to-Player Bazaar (Atomic Escrow Marketplace) & Unwrappable Friend Gift Inbox

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id TEXT PRIMARY KEY,
  seller_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_definition_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_coins INTEGER NOT NULL,
  retail_price_coins INTEGER,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'SOLD', 'CANCELLED')),
  buyer_companion_id TEXT REFERENCES companions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sold_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_open
  ON marketplace_listings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_seller
  ON marketplace_listings (seller_companion_id, status);

CREATE TABLE IF NOT EXISTS gift_deliveries (
  id TEXT PRIMARY KEY,
  sender_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  recipient_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  gift_kind TEXT NOT NULL CHECK (gift_kind IN ('coins', 'item')),
  item_definition_id TEXT,
  coins_amount INTEGER,
  gift_label TEXT NOT NULL,
  note TEXT,
  is_friendship_milestone BOOLEAN NOT NULL DEFAULT FALSE,
  opened_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gift_deliveries_recipient
  ON gift_deliveries (recipient_companion_id, opened_at, created_at DESC);
