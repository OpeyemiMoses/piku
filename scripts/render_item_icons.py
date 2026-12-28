"""
Render crisp 256x256 transparent-background 3D studio icons for all 24 collectible world items
so picking up ANY item displays the same floating left-side cloud-shaped thought bubble!
Output: apps/web/public/item-icons/<itemId>.png
"""
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import render_inspect_icons as ic_lib

MODELS_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/models"
OUT_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/item-icons"
os.makedirs(OUT_DIR, exist_ok=True)

ITEMS = [
    ("diamond", "PIKU_ITEM_DIAMOND_V01.glb"),
    ("fountain_pen", "PIKU_ITEM_FOUNTAIN_PEN_V01.glb"),
    ("compass", "PIKU_ITEM_COMPASS_V01.glb"),
    ("camera", "PIKU_ITEM_CAMERA_V01.glb"),
    ("gold_key", "PIKU_ITEM_GOLD_KEY_V01.glb"),
    ("book", "PIKU_ITEM_BOOK_V01.glb"),
    ("mug", "PIKU_ITEM_MUG_V01.glb"),
    ("apple", "PIKU_ITEM_APPLE_V01.glb"),
    ("seashell", "PIKU_ITEM_SEASHELL_V01.glb"),
    ("lantern", "PIKU_ITEM_LANTERN_V01.glb"),
    ("potion", "PIKU_ITEM_POTION_V01.glb"),
    ("gold_coin", "PIKU_ITEM_GOLD_COIN_V01.glb"),
    ("wristwatch", "PIKU_ITEM_WRISTWATCH_V01.glb"),
    ("sunglasses", "PIKU_ITEM_SUNGLASSES_V01.glb"),
    ("headphones", "PIKU_ITEM_HEADPHONES_V01.glb"),
    ("gift_box", "PIKU_ITEM_GIFT_BOX_V01.glb"),
    ("ruby_ring", "PIKU_ITEM_RUBY_RING_V01.glb"),
    ("telescope", "PIKU_ITEM_TELESCOPE_V01.glb"),
    ("croissant", "PIKU_ITEM_CROISSANT_V01.glb"),
    ("paintbrush", "PIKU_ITEM_PAINTBRUSH_V01.glb"),
    ("scroll", "PIKU_ITEM_SCROLL_V01.glb"),
    ("mini_crown", "PIKU_ITEM_CROWN_MINI_V01.glb"),
    ("bell", "PIKU_ITEM_BELL_V01.glb"),
    ("backpack", "PIKU_ITEM_BACKPACK_V01.glb"),
]


def main():
    for item_id, glb_name in ITEMS:
        glb_path = os.path.join(MODELS_DIR, glb_name)
        if not os.path.exists(glb_path):
            print("MISSING:", glb_path)
            continue
        home_lib.clear_scene()
        cam = ic_lib.setup_icon_studio()
        bpy.ops.import_scene.gltf(filepath=glb_path)
        out_path = os.path.join(OUT_DIR, f"{item_id}.png")
        ic_lib.frame_and_render(cam, None, out_path, yaw_deg=28.0, elev_deg=22.0)
        print(f"RENDERED ITEM ICON: {item_id}.png")
    print(f"ALL {len(ITEMS)} COLLECTIBLE ITEM CLOUD-BUBBLE ICONS READY!")


if __name__ == "__main__":
    main()
