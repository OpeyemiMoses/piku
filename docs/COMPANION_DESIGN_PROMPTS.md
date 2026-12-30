# PIKU - Companion Character Design Sheet Prompts (Phase 2)

**Official Aesthetic:** 2.5D Stylised 3D Illustrated Character Design (`LANI` / `PICO` / `SOL` / `JUNO` reference standard)  
**Pipeline:** Option 1 - Free Hybrid 3D Pipeline (Design Sheet → Free Image-to-3D `.glb` → Live Blender Rigging, Outfit Sockets & Animations)  
**Target Standard:** Every companion is designed upright (bipedal, 2.5–3 heads tall) in a **clothing-free, prop-free neutral A-pose** so every 3D outfit, hat, scarf, backpack, and footwear item equips cleanly on screen.

---

## Global Rules Built Into Every Prompt
1. **Neutral A-Pose (Critical for 3D & Rigging):** Standing upright facing straight ahead in the front view, arms angled ~35° away from the torso with open relaxed paws/hands, legs shoulder-width apart, feet flat on the ground, zero handheld props, zero clothing.
2. **Same Universal Sheet Layout (`LANI` Standard):**
   - Clean warm cream `#FAF4EA` studio background, 16:9 widescreen.
   - Bold dark-charcoal title top-left.
   - Top row: 4 consistent full-body orthographic/turnaround views - **Front (A-Pose)**, **Three-Quarter Front**, **Side Profile**, **Back View**.
   - Bottom-left framed box: **3 Facial Expression Portraits** (Neutral, Happy/Smiling, Excited/Playful).
   - Right column: **2–3 Circular Material & Detail Callouts** with thin dark pointer lines.
   - Bottom-center: **6 Circular Colour Swatches** with exact hex codes matching the companion's parent Egg.
3. **Recommended Reference Attachment:** Whenever your image generator supports reference images, attach `ref_01_lani.jpg` (for the exact 2.5D illustrated-3D shading & sheet layout) alongside that companion's Egg sheet!

---

## Free Image-to-3D Conversion Guide (After Generating Each Sheet)
1. **Crop the clean Front (A-Pose) view** (and optionally the Side + Back views for Multi-View mode) into a clean PNG/JPG.
2. Upload to a **100% Free** Image-to-3D generator:
   - **Tencent Hunyuan3D-2.1 (Best free quality & textures):** `https://huggingface.co/spaces/tencent/Hunyuan3D-2.1` (upload Front A-Pose → Generate Shape + Paint Texture → Download `.glb`).
   - **Tripo3D Free Tier (Fast, super clean topology):** `https://studio.tripo3d.ai` (supports Multi-View: Front + Side + Back → Export `.glb`).
   - **Meshy Free Tier:** `https://app.meshy.ai` (Image to 3D → Export `.glb`).
3. **Drop the sheet + `.glb` back here** - we import it into live Blender, normalize scale & ground contact (`Z = 0`), clean geometry, rig it with the unified **PIKU Armature + Outfit Attachment Sockets**, and add looping animations.

---

## Batch 1 - Companions #1 to #4

### 1. SPRING BUNNY (`PIKU_COMP_EASTER_BUNNY_V01` - from Easter Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "SPRING BUNNY" in the top-left corner.

Subject: An adorable upright bipedal baby fantasy bunny companion (2.5 heads tall, expressive chibi-stylised proportions, soft handcrafted painted 3D surfaces, big warm glossy hazel-amber eyes, soft plush cream-ivory fur #FAF4EA and #F7EFE4). Features long velvety rounded bunny ears (one ear gently tipped with a soft bend) with pastel coral-pink inner ears (#F27D6D), a tiny coral button nose, delicate pastel painted spring-blossom and soft mint (#A8E0C2) & sky-blue (#9FD6F2) chevron fur markings on its cheeks and tummy, soft butter-yellow (#FCE494) paw accents, and a round fluffy cotton-puff tail.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no ribbons, no accessories, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Spring Bunny - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, markings across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral, Happy joyful smile, Excited wide-eyed laugh.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) soft painted plush fur & cheek blush close-up, (2) velvety ear & spring-petal marking close-up, (3) fluffy cotton tail & padded paw close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #F7EFE4, #9FD6F2, #FCE494, #A8E0C2, #F27D6D.

Soft directional studio lighting, subtle warm ambient shadows, matte plush fur texture with gentle specular highlight in the eyes, no photorealism, no busy background.
```

### 2. CRYSTAL FOX (`PIKU_COMP_DIAMOND_FOX_V01` - from Diamond Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "CRYSTAL FOX" in the top-left corner.

Subject: An adorable upright bipedal baby fantasy crystal-fox companion (2.5 heads tall, expressive stylised proportions, handcrafted painted 3D surfaces, big luminous sapphire-blue eyes). Soft pearlescent frost-white (#F4FAFF) and glacier-blue (#CFE9FB) plush fur with delicate sculpted translucent faceted crystal accents (#82C5F2 and #3B82C4) on the tips of its tall fox ears, a tiny diamond-shaped crystal tuft on its forehead, crisp glacier-blue paw markings, and a large plush fox tail tipped with stylised faceted ice-blue crystals.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no scarves, no accessories, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Crystal Fox - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, crystal placements across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral curious gaze, Happy bright smile, Excited playful grin.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) faceted diamond-blue crystal ear tip close-up, (2) soft frost-white plush fur texture close-up, (3) crystal-tipped fluffy tail close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #F4FAFF, #CFE9FB, #82C5F2, #3B82C4, #204A7A.

Soft directional studio lighting, matte velvety fur contrasting cleanly with stylised cel-shaded crystal highlights (not photorealistic glass), clean silhouettes, no busy background.
```

### 3. FLUFFY LAVA DRAGON (`PIKU_COMP_DRAGON_LAVA_V01` - from Dragon Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "FLUFFY LAVA DRAGON" in the top-left corner.

Subject: An adorable upright bipedal baby fluffy lava-dragon companion (2.5 heads tall, endearing chubby-stylised proportions, handcrafted painted 3D surfaces, big expressive golden-amber eyes). Combines soft fluffy charcoal-plum cheek tufts, fluffy chest mane, and fluffy flame-amber tail puff (#473C42 and #E6A33E) with smooth sculpted volcanic obsidian-charcoal dragon scales (#2E282C) along its back, forehead, forearms, and tail featuring warm glowing molten-orange and golden-yellow magma crevices (#E85325 and #FFD56B) peeking gently between the scales. Features two cute stubby rounded amber horns, small endearing folded bat-like dragon wings tucked neatly on the upper back (not blocking the arms), and cute rounded dragon feet.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little hands, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no collars, no accessories, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Fluffy Lava Dragon - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, wing & scale placement across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral friendly look, Happy warm smile, Excited cheeky grin with tiny fang.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) obsidian scales with glowing lava crevices close-up, (2) fluffy warm charcoal-amber chest fur close-up, (3) stubby amber horn & wing membrane close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #2E282C, #473C42, #E85325, #FFD56B, #E6A33E.

Soft directional studio lighting, subtle warm ember rim glow on scale crevices, matte tactile sculpted fur & scales, no harsh photorealism, no busy background.
```

### 4. WOODLAND ELF FAWN (`PIKU_COMP_ELF_FAWN_V01` - from Elf Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "WOODLAND ELF FAWN" in the top-left corner.

Subject: An adorable upright bipedal magical woodland elf-fawn companion (2.5 heads tall, expressive stylised proportions, handcrafted painted 3D surfaces, big enchanting emerald-green eyes). Soft velvety warm cream (#F5E9D6) face, belly, and inner limbs blending gently into enchanted forest-emerald and sage-green plush fur (#2D6A4F, #579B74, #A8D5BA) across its crown, shoulders, back, and fluffy deer tail. Features long pointed fairy-elf ears, tiny budding smooth golden-wood antlers (#E8BF63) accented with two tiny sculpted holly leaves and three bright festive crimson berries (#C43D42) nestled at the antler base, delicate golden stardust freckles on its cheeks, and cute rounded dark-emerald hooves.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws/hands, legs slightly apart, hooves flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no capes, no ribbons, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Woodland Elf Fawn - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, antlers & markings across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral gentle wonder, Happy joyful smile, Excited delighted sparkle.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) budding golden antler with holly & crimson berries close-up, (2) pointed fairy-elf ear & stardust cheek freckles close-up, (3) sage-moss fur & cream fawn spots close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #2D6A4F, #579B74, #A8D5BA, #E8BF63, #C43D42.

Soft directional studio lighting, soft matte plush textures, handcrafted painted charm, no photorealism, no busy background.
```

---

## Batch 2 - Companions #5 to #8

### 5. BABY SNOW YETI (`PIKU_COMP_YETI_SNOW_V01` - from Yeti Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "BABY SNOW YETI" in the top-left corner.

Subject: An adorable, plump, super-huggable upright bipedal baby snow yeti companion (2.5 heads tall, cozy cheerful proportions inspired by playful winter storybook charm in the LANI 2.5D style, handcrafted painted 3D surfaces, big sparkling icy-blue eyes). Thick, sculpted fluffy snow-white fur tufts (#F4F9FD and #D9EBF7) over a cuddly round body, smooth soft glacier-blue face, tummy patch, and big padded paws (#94C8EB), two tiny rounded frosty-teal horns (#4D9BB3) peeking through fluffy crown fur, a subtle curled frost-swirl fur tuft on its forehead, rosy winter cheeks, and a warm friendly grin.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open cozy hands, legs slightly apart, big padded snow feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no scarves, no hats, no clothes, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Baby Snow Yeti - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, fur tufts & horns across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral sweet smile, Happy cheerful laugh, Excited wide-eyed joy.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) sculpted fluffy snow-white fur tuft close-up, (2) tiny frosty-teal horn & swirl tuft close-up, (3) glacier-blue padded paw close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #F4F9FD, #D9EBF7, #94C8EB, #5CA4C4, #4D9BB3.

Soft directional studio lighting, soft matte snow-plush fur texture, no photorealism, no busy background.
```

### 6. STARLIGHT CAT (`PIKU_COMP_GALAXY_CAT_V01` - from Galaxy Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "STARLIGHT CAT" in the top-left corner.

Subject: An adorable upright bipedal cosmic baby cat companion (2.5 heads tall, expressive stylised proportions, handcrafted painted 3D surfaces, big luminous golden-amber eyes). Velvety midnight-indigo plush fur (#1B1D3B) softly blending into painted nebula-violet (#4A3A7A) and teal-stardust (#3694A8) swirls across its fluffy inner ears, belly, and long curled plush cat tail. Features a tiny delicate golden crescent moon marking (#F4D078) on its forehead, fine champagne-gold star freckles (#D9B45A) on its cheeks and tail, soft rounded cat ears, and dainty golden-tipped paws.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no collars, no clothes, no floating detached stars, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Starlight Cat - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, nebula markings across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral curious blink, Happy sweet purr-smile, Excited playful grin.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) forehead golden crescent & starry eyes close-up, (2) midnight-indigo & violet nebula fur texture close-up, (3) cosmic star-dusted fluffy tail close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #1B1D3B, #4A3A7A, #3694A8, #F4D078, #D9B45A.

Soft directional studio lighting, soft matte painted plush fur with subtle golden sparkle accents, no photorealism, no busy background.
```

### 7. CLOUD PUPPY (`PIKU_COMP_CLOUD_PUP_V01` - from Cloud Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "CLOUD PUPPY" in the top-left corner.

Subject: An adorable upright bipedal sky-cloud baby puppy companion (2.5 heads tall, soft rounded stylised proportions, handcrafted painted 3D surfaces, big warm expressive violet-brown eyes). Sculpted billowing cotton-cloud white curls (#F7F4FB) gently airbrushed with pastel sunrise peach (#FAD3C8), sky-blue (#CBE5F8), and warm cream-gold (#F6E6A8) shading, long floppy cloud-puff puppy ears tipped with soft pastel lavender (#B79CD6), a tiny soft lavender button nose, delicate painted starlight cheek spots, and a puffy cloud pom-pom tail.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no collars, no clothes, no floating clouds, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Cloud Puppy - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, fluffy curls & ears across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral affectionate gaze, Happy tongue-out puppy smile, Excited joyful bounce expression.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) billowing pastel sunrise cloud-curl texture close-up, (2) floppy lavender-tipped ear close-up, (3) fluffy cloud pom-pom tail & paw close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #F7F4FB, #CBE5F8, #FAD3C8, #F6E6A8, #B79CD6.

Soft directional studio lighting, plush pillowy matte shading, dreamy handcrafted illustration finish, no photorealism, no busy background.
```

### 8. MOSS BEAR CUB (`PIKU_COMP_MOSS_BEAR_V01` - from Woodland Moss Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "MOSS BEAR CUB" in the top-left corner.

Subject: An adorable upright bipedal woodland moss bear cub companion (2.5 heads tall, cozy chubby stylised proportions, handcrafted painted 3D surfaces, big warm honey-brown eyes). Soft warm chestnut-bark brown plush fur (#6D4C3D) with a cozy terracotta-tan muzzle & belly (#C96A42) and sculpted velvety forest-green and bright spring-moss fur tufts (#4B7F52 and #84B56C) growing softly across the top of its head, rounded bear ears, upper shoulders, and fluffy stubby tail. One tiny cute red-and-white spotted miniature toadstool mushroom (#D9534F) nestles naturally in the moss beside its right ear.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open cozy bear paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no bags, no accessories, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Moss Bear Cub - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, moss patches & ear mushroom across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral cozy calm, Happy warm smile, Excited bright-eyed grin.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) velvety green moss & tiny red toadstool on ear close-up, (2) warm chestnut plush bear fur texture close-up, (3) terracotta bear paw pads close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #6D4C3D, #4B7F52, #84B56C, #D9534F, #C96A42.

Soft directional studio lighting, rich matte velvety textures, cozy storybook 2.5D finish, no photorealism, no busy background.
```

---

## Batch 3 - Companions #9 to #12

### 9. PEARL SEA OTTER (`PIKU_COMP_OCEAN_OTTER_V01` - from Ocean Pearl Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "PEARL SEA OTTER" in the top-left corner.

Subject: An adorable upright bipedal magical sea-otter companion (2.5 heads tall, sleek-chubby stylised proportions, handcrafted painted 3D surfaces, big sparkling deep-teal eyes). Smooth, velvety seafoam-aqua (#8ED1C6) and ocean-teal (#49A6A8) plush fur with a creamy iridescent pearl-white face, cheeks, and rounded tummy (#EAF7F5), cute little rounded otter ears, soft peach-coral nose & whisker pads (#F7B6A2), bright coral-tangerine (#EC7A52) painted wave-curl accents on its sleek otter tail, and webbed cute otter feet.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no shells held in paws, no clothes, no necklaces, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Pearl Sea Otter - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, wave tail markings across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral curious head tilt, Happy cheerful grin, Excited playful splashy laugh.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) pearlescent cream cheek & tiny coral nose close-up, (2) seafoam-teal velvety otter fur close-up, (3) sculpted wave-patterned otter tail close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #EAF7F5, #8ED1C6, #49A6A8, #F7B6A2, #EC7A52.

Soft directional studio lighting, subtle pearlescent satin sheen on cream tummy, matte plush seafoam fur, no photorealism, no busy background.
```

### 10. HONEY RED-PANDA (`PIKU_COMP_HONEY_PANDA_V01` - from Honeycomb Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "HONEY RED-PANDA" in the top-left corner.

Subject: An adorable upright bipedal honey-themed baby red panda companion (2.5 heads tall, cheerful chubby stylised proportions, handcrafted painted 3D surfaces, big warm dark-amber eyes). Lush honey-gold and warm amber plush fur (#F5B841 and #D9821E) with creamy vanilla-butter facial eyebrows, cheek masks, and ear rims (#FFF5D1 and #FFE599), rich plum-espresso fur (#5C3649) on its belly, lower legs, paw mittens, and back of ears, and a big super-fluffy banded honey-and-amber tail with a subtle sculpted golden honeycomb-glaze pattern on the tail tip.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no bows, no honey pots, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Honey Red-Panda - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, ringed tail & facial mask across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral friendly look, Happy sweet grin, Excited bright-eyed smile.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) creamy cheek mask & fluffy ear close-up, (2) golden-amber plush fur texture close-up, (3) ringed fluffy tail with subtle golden honey-sheen tip close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #FFE599, #F5B841, #D9821E, #FFF5D1, #5C3649.

Soft directional studio lighting, warm cosy painted textures, matte plush fur with warm sunny bounce light, no photorealism, no busy background.
```

### 11. RUNE GRIFFIN-OWL (`PIKU_COMP_ANCIENT_GRIFFIN_V01` - from Ancient Rune Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "RUNE GRIFFIN-OWL" in the top-left corner.

Subject: An adorable upright bipedal baby ancient griffin-owlet companion (2.5 heads tall, expressive stylised proportions, handcrafted painted 3D surfaces, big luminous turquoise-teal eyes). Combines soft sculpted sandstone-cream and warm bronze-tan owl plumage (#D9C7A7, #9E8A6E, #7A634A) across its head, fluffy ear-tufts, and chest with cute plush lion-cub arms, legs, and a tufted tail. Features a cute tiny rounded bronze-gold beak, small neatly folded feathered wings tucked behind the upper back (not blocking the arms), and soft glowing turquoise ancient-rune markings (#45D4C8 and #2B8C88) painted gently on its forehead plume and wing shoulders.

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little paws, legs slightly apart, feet flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no clothes, no armour, no ribbons, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Rune Griffin-Owl - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, folded wings & glowing rune marks across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral wise curiosity, Happy cheerful blink-smile, Excited bright-eyed wonder.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) glowing turquoise forehead rune & owl feathers close-up, (2) layered sandstone-tan feather texture close-up, (3) tufted cub tail & padded paw close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #D9C7A7, #9E8A6E, #7A634A, #45D4C8, #2B8C88.

Soft directional studio lighting, subtle turquoise glow on painted rune markings, matte sculpted feathers & soft fur, no photorealism, no busy background.
```

### 12. ROYAL BABY ALICORN (`PIKU_COMP_MYTHICAL_UNICORN_V01` - from Mythical Royal Egg)
```text
Professional 2.5D stylised 3D character design turnaround sheet for a fantasy pet companion game, matching the tactile illustrated-3D art style and clean warm-cream (#FAF4EA) studio presentation of the LANI character sheet. Bold dark charcoal sans-serif title "ROYAL BABY ALICORN" in the top-left corner.

Subject: An adorable upright bipedal mythical baby alicorn companion (2.5 heads tall, graceful yet endearing chibi-stylised proportions, handcrafted painted 3D surfaces, big sparkling amethyst-violet eyes). Soft pearlescent ivory-cream plush coat (#FBF5EC), flowing sculpted waves of royal amethyst and deep plum hair for its fluffy mane and swishing tail (#5D3A7A and #8C2D62) subtly flecked with tiny golden starlight dots, a cute smooth spiraled rose-gold unicorn horn (#E6AE8C) on its forehead, tiny ruby-pink inner ears and neat rose-pink hooves (#E04F6D), and small graceful feathered wings neatly folded behind its upper back (not blocking the arms).

CRITICAL POSE & WEARABLE COMPATIBILITY: Standing upright in a clean, neutral A-pose with both arms angled 35 degrees outward away from the torso, relaxed open little hands/hoof-paws, legs slightly apart, hooves flat on the ground. COMPLETELY CLOTHING-FREE AND PROP-FREE base body (no crowns, no capes, no ribbons, no held items) with clean shoulders, neck, waist, and hips ready for 3D rigging and wearable outfits.

Layout (16:9 widescreen, solid #FAF4EA background, soft grounded contact shadows):
- Top row: 4 consistent full-body views of the exact same Royal Baby Alicorn - Front A-pose, Three-Quarter Front, Side Profile, Back View (consistent height, proportions, wings, horn & mane across all 4 views).
- Bottom-left framed panel with thin rounded border: 3 close-up head/face expression studies - Neutral gentle grace, Happy joyful smile, Excited starry-eyed delight.
- Right column: 3 circular detail callouts with thin dark pointer lines - (1) spiraled rose-gold horn & amethyst mane close-up, (2) pearlescent ivory plush coat & tiny folded wing feathers close-up, (3) ruby-pink hoof & stardust tail close-up.
- Bottom center: 6 circular colour swatches with hex labels: #FAF4EA, #FBF5EC, #5D3A7A, #E6AE8C, #E04F6D, #8C2D62.

Soft directional studio lighting, delicate satin sheen on rose-gold horn, matte plush ivory coat and richly shaded violet mane, no photorealism, no busy background.
```

---

## Planned Next Pool (After the 12 Signature Companions)
Non-signature classic bonus hatch animals (can hatch as surprise/classic variants from eggs alongside signature companions):
- **Cozy Raccoon** (`PIKU_COMP_CLASSIC_RACCOON_V01`)
- **Shiba Puppy** (`PIKU_COMP_CLASSIC_SHIBA_V01`)
- **Calico Cat** (`PIKU_COMP_CLASSIC_CALICO_V01`)
- **Meadow Songbird** (`PIKU_COMP_CLASSIC_BIRD_V01`)
- **Forest Deer** (`PIKU_COMP_CLASSIC_DEER_V01`)
