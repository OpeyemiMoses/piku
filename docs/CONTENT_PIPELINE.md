# PIKU 3D Asset & Real-World Audio Pipeline

## 2.5D Hand-Painted Blender 3D Pipeline

PIKU's visual direction pairs cozy, stylized hand-painted PBR textures (soft warm highlights, organic wood/stone/foliage grain, zero harsh plastic sheen) with rigged 3D characters exported to compact `.glb` files.

### Published Asset Inventory (`packages/shared/src/assets.ts`)
- **212 published entries** in `ASSET_MANIFEST` (10 semantic aliases + 202 exported `.glb` models with SHA-256 short content hashes).
- **12 Companion Species:** Spring Bunny, Starlight Cat, Cloud Puppy, Sunbeam Fox-Cub, Moonlit Alicorn, Baby Snow Yeti, Mossy Frog, Woodland Elf Fawn, Crystal Fox, Rune Griffin-Owl, Pearl Sea Otter, Honey Red-Panda.
- **12 Custom 3D Eggs** + animated crack/shell-burst hatch sequence.
- **Wardrobe Coverage:** 41 of 48 mix-and-match outfits rigged and live (10 of 12 species 100% complete; remaining 7: Honey Red-Panda 3, Baby Snow Yeti 4).
- **20 Canonical NLA Animations:** `idle`, `walk`, `run`, `jump`, `wave`, `eat`, `sleep`, `sit`, `celebrate`, `stretch`, `shy`, `sad`, `pout`, `gasp`, `dig`, `roll`, `shake`, `glide`, `pet_happy`, `comfort`, plus natural v3 3D eyelids calibrated per species.
- **7 Hand-Painted Open Worlds & 12 Distinct Homes:** Sunbeam Park, Whisker Cafe, Mosslight Forest, Tideglass Beach, Lantern Plaza, Starlight Arcade, and Bramble Market, plus 12 species-specific furnished interiors, swappable furniture slots, interactive adventure kits, rideable vehicles (hot-air balloon, wooden boat, scooter), and social props (camping tent, picnic blanket, beach umbrella, noticeboard, photo booth).

### Key Pipeline Scripts (`scripts/`)
- `piku_companion_rig_lib.py` & `rig_wardrobes_batch2.py`: Automated armature rigging, 20-clip NLA transfer, disconnected floor-plate stripping, and `.glb` export.
- `fix_natural_eyelids_batch.py`: Species-calibrated closed-eyelid geometry matching beak/hat-brim contours.
- `build_adventure_kits_pack.py`, `build_rideable_vehicles_pack.py`, `build_social_props_pack.py`, `build_fantasy_diary_and_decor.py`: Procedural & hand-painted prop modeling scripts.

## Real-World Foley & Biome Audio Pipeline

Implemented in `scripts/build_piku_audio_assets.py` and `apps/web/src/lib/sfx.ts`:
- **67 mastered `.m4a` (AAC) recordings** sourced from CC0 & Wikimedia Commons real-world field audio (attribution tracked in `apps/web/public/audio/CREDITS.md`).
- **58 Foley SFX Clips:** Surface-aware warm low-pass-filtered footsteps (wood, grass, sand, stone, carpet), rhythmic eating crunch clips, leather diary cover open/close, 3 parchment page-flip sounds, vintage camera shutters, water splashes, campfire crackle, hot-air balloon burner, coffee pour, coins, cloth rustle, digging, toys, and egg cracking.
- **9 Seamless Biome Ambience Loops:** 14 to 15 second crossfaded real field recordings playing through a warm `4.8 kHz` low-pass bus at a gentle `22%` default volume, with independent SFX and Ambience toggles and volume sliders in Settings.
