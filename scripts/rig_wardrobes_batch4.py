"""
PIKU: Batch 4 Companion Wardrobe Rigging & 20-Clip Upgrade Pipeline (FINAL 4/48!)
Completes Baby Snow Yeti's Arctic Parka Wardrobe (4 new GLBs: Hat, Top, Bottoms, Full Outfit).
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

BATCH4_ITEMS = [
    ("yeti_snow", "parka", "hat", "yeti_parka_hat.glb", False),
    ("yeti_snow", "parka", "top", "yeti_parka_top.glb", False),
    ("yeti_snow", "parka", "bottoms", "yeti_parka_bottoms.glb", False),
    ("yeti_snow", "parka", "full", "yeti_parka_full.glb", True),
]


def run_batch4(only_states=None):
    results = []
    for species_slug, theme_slug, state_slug, fname, render_qc in BATCH4_ITEMS:
        if only_states and state_slug not in only_states:
            continue
        results.append(batch2.process_one(species_slug, theme_slug, state_slug, fname, render_qc=render_qc))
    print("BATCH4_RESULTS:", json.dumps(results, indent=2), flush=True)
    return results


if __name__ == "__main__":
    run_batch4()
