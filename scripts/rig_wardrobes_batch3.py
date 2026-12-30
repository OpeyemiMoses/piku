"""
PIKU: Batch 3 Companion Wardrobe Rigging & 20-Clip Upgrade Pipeline
Completes Honey Red-Panda's Cozy Bakery Wardrobe (3 new GLBs: Chef Hat, Apron Sweater, Full Outfit).
Uses the exact 7-step studio pipeline from rig_wardrobes_batch2.py (20 canonical NLA clips,
10 calibrated sockets, athletic forward-lean sprint, and natural curved 3D eyelids).
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import rig_wardrobes_batch2 as batch2

BATCH3_ITEMS = [
    ("honey_panda", "bakery", "hat", "panda_bakery_hat.glb", False),
    ("honey_panda", "bakery", "top", "panda_bakery_top.glb", False),
    ("honey_panda", "bakery", "full", "panda_bakery_full.glb", True),
]


def run_batch3():
    results = []
    for species_slug, theme_slug, state_slug, fname, render_qc in BATCH3_ITEMS:
        results.append(batch2.process_one(species_slug, theme_slug, state_slug, fname, render_qc=render_qc))
    print("BATCH3_RESULTS:", json.dumps(results, indent=2), flush=True)
    return results


if __name__ == "__main__":
    run_batch3()
