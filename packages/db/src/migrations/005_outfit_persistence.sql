-- Persist active companion wardrobe outfit state across devices & social visits
ALTER TABLE companions
  ADD COLUMN IF NOT EXISTS active_outfit_state TEXT NOT NULL DEFAULT 'bare'
  CHECK (active_outfit_state IN ('bare', 'hat', 'top', 'bottoms', 'full'));
