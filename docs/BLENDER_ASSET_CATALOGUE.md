# PIKU — Complete 3D Asset Catalogue & Blender Agent Instructions

**Project:** PIKU  
**Tagline:** A little life of its own.  
**Purpose:** Master inventory of the 3D assets planned for PIKU and production instructions for the Blender modeling agent.

## Core Operating Rules (Fixed)
1. **Model ONLY what the user explicitly requests.** Never independently choose the next asset, start another task after completing one, or invent/lock PIKU's final art direction, proportions, color palette, or species design.
2. **Ask concise clarifying questions** whenever an unresolved visual or technical decision would materially change the result.
3. **Production-ready & real-time game-ready:** Clean scene organization, sensible origins/pivots, applied transforms, valid normals/topology, UVs, PBR materials, modular/reusable parts, consistent attachment points & rig compatibility.
4. **Naming convention:**
   - Asset ID: `PIKU-[CATEGORY]-[NAME]-[NUMBER]` (e.g. `PIKU-EGG-STARTER-001`)
   - Source: `assets/blender/sources/piku_[category]_[asset_name]_v001.blend`
   - Export: `assets/blender/exports/piku_[category]_[asset_name]_v001.glb`
   - Textures: `assets/blender/textures/piku_[asset_name]_[map]_[resolution].png`
   - Previews: `assets/blender/previews/piku_[asset_name]_preview_[view].png`
   - Manifest: `assets/blender/manifests/piku_[category]_[asset_name]_v001.json`
5. **Required deliverables per completed asset:** Native `.blend`, runtime export (recommended glTF 2.0 `.glb` — confirm before standardizing), separate textures if needed, preview renders, asset manifest JSON, validation notes, and the Section 6 Completion Report — then **stop and wait** for the user's next instruction.

## Catalogue Families (A–Q)
- **A.** Eggs, Hatching & Incubation
- **B.** Companions & Creature Models (+ modular facial components & variations)
- **C.** Companion Rigging, Expressions & Animations
- **D.** Clothing & Outfits
- **E.** Wearable Accessories (attachment-point based)
- **F.** Adventure Kits & Equipment
- **G.** Food, Treats & Feeding Objects
- **H.** Toys & Play Objects
- **I.** Companion Home & Interior
- **J.** World Destinations & Environments (modular)
- **K.** Buildings & Architectural Structures
- **L.** Nature, Environmental & Street Props
- **M.** Vehicles & Transport (role-defined only)
- **N.** Collectibles & Discoveries
- **O.** Social-World Objects
- **P.** Seasonal & Event Collections
- **Q.** Visual & Environmental Effects

