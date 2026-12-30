import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import piku_wardrobe_rig_lib as wrig

RAW_DIR = "/Users/user/Downloads/PIKU_Raw_GLBs"

BATCH = [
    # 1. Moss Bear Cub - Woodland Scout Wardrobe (4/4 complete!)
    ("moss_bear", "scout", "beret", "bear_scout_beret.glb", False),
    ("moss_bear", "scout", "jacket", "bear_scout_jacket.glb", False),
    ("moss_bear", "scout", "bottoms", "bear_scout_bottoms.glb", False),
    ("moss_bear", "scout", "full", "bear_scout_full.glb", True),

    # 2. Starlight Cat - Wizard Wardrobe (4/4 complete!)
    ("galaxy_cat", "wizard", "hat", "cat_wizard_hat.glb", False),
    ("galaxy_cat", "wizard", "tunic", "cat_wizard_tunic.glb", False),
    ("galaxy_cat", "wizard", "bottoms", "cat_wizard_bottoms.glb", False),
    ("galaxy_cat", "wizard", "full", "cat_wizard_full.glb", True),

    # 3. Cloud Puppy - Dreamy Pajama Wardrobe (4/4 complete!)
    ("cloud_pup", "pajama", "hat", "cloud_pajama_hat.glb", False),
    ("cloud_pup", "pajama", "shirt", "cloud_pajama_shirt.glb", False),
    ("cloud_pup", "pajama", "bottoms", "cloud_pajama_bottom.glb", False),
    ("cloud_pup", "pajama", "full", "cloud_pajama_full.glb", True),

    # 4. Fluffy Lava Dragon - Ember Explorer Wardrobe (4/4 complete!)
    ("dragon_lava", "explorer", "hat", "dragon_explorer_hat.glb", False),
    ("dragon_lava", "explorer", "jacket", "dragon_explorer_jacket.glb", False),
    ("dragon_lava", "explorer", "bottoms", "dragon_explorer_bottoms.glb", False),
    ("dragon_lava", "explorer", "full", "dragon_explorer_full.glb", True),

    # 5. Woodland Elf Fawn - Forest Ranger Wardrobe (1/4 partial so far!)
    ("elf_fawn", "ranger", "bottoms", "fawn_ranger_bottom.glb", True),
]


def run_batch():
    results = []
    for species_slug, theme_slug, state_slug, fname, do_360 in BATCH:
        path = os.path.join(RAW_DIR, fname)
        if not os.path.exists(path):
            print(f"SKIP MISSING: {path}", flush=True)
            continue
        print(f"\n=== RIGGING {species_slug}/{theme_slug}/{state_slug} ({fname}) ===", flush=True)
        m = wrig.rig_wardrobe_variant(species_slug, theme_slug, state_slug, path, render_360=do_360)
        results.append({
            "asset_id": m["asset_id"],
            "species": species_slug,
            "state": state_slug,
            "kb": round(m["runtime_export_bytes"] / 1024, 1),
            "preview_front": m["preview_renders"].get("rest_front"),
            "preview_back": m["preview_renders"].get("rest_back"),
        })
        print(f"DONE {m['asset_id']} ({round(m['runtime_export_bytes']/1024, 1)} KB)", flush=True)
    print("WARDROBE_BATCH_RESULT:", json.dumps(results, indent=2), flush=True)
    return results


if __name__ == "__main__":
    run_batch()
