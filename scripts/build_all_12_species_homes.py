import bpy
import bmesh
import json
import math
import os
import sys
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib

BASE_DIR = home_lib.BASE_DIR
EXPORTS_DIR = home_lib.EXPORTS_DIR
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews", "species_homes")
os.makedirs(PREVIEWS_DIR, exist_ok=True)


# ==================== BESPOKE 10 REMAINING SPECIES HOME THEMES ====================
SPECIES_HOME_THEMES = {
    "dragon_lava": {
        "room_id": "PIKU_HOME_EMBER_HEARTH_V01",
        "bed_id":  "PIKU_FURN_EMBER_BED_V01",
        "rug_id":  "PIKU_FURN_EMBER_RUG_V01",
        "room_name": "Ember Hearth Den",
        "comp_glb": "PIKU_COMP_DRAGON_LAVA_V01.glb",
        "floor_style": "basalt_lava",
        "floor_base": (0.24, 0.20, 0.22),
        "floor_seam": (0.95, 0.45, 0.10),
        "wall_base": (0.42, 0.31, 0.28),
        "wall_grad": (0.12, 0.08, 0.08),
        "wainscot": (0.24, 0.18, 0.20),
        "trim": (0.78, 0.46, 0.16),
        "trim_metal": 0.45,
        "curtain": (0.76, 0.26, 0.14),
        "gold": (0.94, 0.62, 0.18),
        "win_sky": (0.92, 0.44, 0.18),
        "win_orb": (1.0, 0.84, 0.30),
        "win_style": "sunset_orb",
        "shelf_prop": "ember_crystals",
        "bed_rim": (0.28, 0.19, 0.22),
        "bed_inner": (0.94, 0.60, 0.22),
        "bed_mini": (0.86, 0.28, 0.14),
        "rug_center": (0.94, 0.72, 0.34),
        "rug_bands": [(0.24, 0.40, (0.84, 0.34, 0.16)), (0.40, 0.52, (0.94, 0.66, 0.20)), (0.52, 0.64, (0.38, 0.26, 0.28)), (0.64, 0.80, (0.76, 0.24, 0.14)), (0.80, 1.15, (0.22, 0.17, 0.20))],
        "rug_fringe": (0.92, 0.62, 0.22),
        "art_bg": (0.26, 0.16, 0.20),
        "art_accent": (0.96, 0.56, 0.16),
        "preview_bg": (0.90, 0.84, 0.78),
    },
    "diamond_fox": {
        "room_id": "PIKU_HOME_FROST_CHALET_V01",
        "bed_id":  "PIKU_FURN_FROST_BED_V01",
        "rug_id":  "PIKU_FURN_FROST_RUG_V01",
        "room_name": "Frost Crystal Chalet",
        "comp_glb": "PIKU_COMP_DIAMOND_FOX_V01.glb",
        "floor_style": "marble_tile",
        "floor_base": (0.84, 0.91, 0.96),
        "floor_seam": (0.52, 0.74, 0.88),
        "wall_base": (0.84, 0.91, 0.97),
        "wall_grad": (0.10, 0.06, 0.02),
        "wainscot": (0.42, 0.66, 0.84),
        "trim": (0.72, 0.82, 0.92),
        "trim_metal": 0.45,
        "curtain": (0.34, 0.58, 0.82),
        "gold": (0.70, 0.86, 0.98),
        "win_sky": (0.22, 0.44, 0.72),
        "win_orb": (0.68, 0.96, 0.98),
        "win_style": "aurora_stars",
        "shelf_prop": "ice_crystals",
        "bed_rim": (0.34, 0.60, 0.82),
        "bed_inner": (0.92, 0.96, 0.99),
        "bed_mini": (0.56, 0.84, 0.96),
        "rug_center": (0.92, 0.96, 0.99),
        "rug_bands": [(0.24, 0.40, (0.56, 0.80, 0.94)), (0.40, 0.52, (0.84, 0.93, 0.98)), (0.52, 0.64, (0.36, 0.62, 0.84)), (0.64, 0.80, (0.70, 0.88, 0.98)), (0.80, 1.15, (0.24, 0.46, 0.72))],
        "rug_fringe": (0.88, 0.94, 0.98),
        "art_bg": (0.20, 0.36, 0.60),
        "art_accent": (0.62, 0.94, 0.98),
        "preview_bg": (0.88, 0.92, 0.96),
    },
    "galaxy_cat": {
        "room_id": "PIKU_HOME_MIDNIGHT_OBSERVATORY_V01",
        "bed_id":  "PIKU_FURN_COSMIC_BED_V01",
        "rug_id":  "PIKU_FURN_COSMIC_RUG_V01",
        "room_name": "Midnight Observatory",
        "comp_glb": "PIKU_COMP_GALAXY_CAT_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.32, 0.24, 0.34),
        "floor_seam": (0.16, 0.12, 0.20),
        "wall_base": (0.24, 0.20, 0.42),
        "wall_grad": (0.06, 0.05, 0.08),
        "wainscot": (0.16, 0.13, 0.30),
        "trim": (0.86, 0.68, 0.30),
        "trim_metal": 0.72,
        "curtain": (0.30, 0.20, 0.56),
        "gold": (0.92, 0.74, 0.32),
        "win_sky": (0.12, 0.14, 0.34),
        "win_orb": (0.98, 0.84, 0.42),
        "win_style": "moon_stars",
        "shelf_prop": "astro_orbs",
        "bed_rim": (0.22, 0.18, 0.46),
        "bed_inner": (0.86, 0.78, 0.92),
        "bed_mini": (0.92, 0.74, 0.32),
        "rug_center": (0.90, 0.76, 0.40),
        "rug_bands": [(0.24, 0.40, (0.24, 0.20, 0.50)), (0.40, 0.52, (0.24, 0.56, 0.64)), (0.52, 0.64, (0.90, 0.74, 0.34)), (0.64, 0.80, (0.34, 0.22, 0.56)), (0.80, 1.15, (0.14, 0.12, 0.32))],
        "rug_fringe": (0.90, 0.72, 0.32),
        "art_bg": (0.14, 0.14, 0.34),
        "art_accent": (0.96, 0.82, 0.38),
        "preview_bg": (0.86, 0.84, 0.92),
    },
    "cloud_pup": {
        "room_id": "PIKU_HOME_SKYCLOUD_LOFT_V01",
        "bed_id":  "PIKU_FURN_CLOUD_BED_V01",
        "rug_id":  "PIKU_FURN_CLOUD_RUG_V01",
        "room_name": "Skycloud Loft",
        "comp_glb": "PIKU_COMP_CLOUD_PUP_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.84, 0.74, 0.64),
        "floor_seam": (0.66, 0.56, 0.48),
        "wall_base": (0.86, 0.91, 0.98),
        "wall_grad": (0.04, 0.04, 0.02),
        "wainscot": (0.94, 0.80, 0.76),
        "trim": (0.95, 0.90, 0.84),
        "trim_metal": 0.05,
        "curtain": (0.82, 0.76, 0.96),
        "gold": (0.94, 0.78, 0.42),
        "win_sky": (0.66, 0.86, 0.99),
        "win_orb": (1.0, 0.95, 0.86),
        "win_style": "sunny_clouds",
        "shelf_prop": "cloud_books",
        "bed_rim": (0.76, 0.72, 0.94),
        "bed_inner": (0.97, 0.94, 0.92),
        "bed_mini": (0.96, 0.74, 0.64),
        "rug_center": (0.97, 0.94, 0.90),
        "rug_bands": [(0.24, 0.40, (0.96, 0.76, 0.68)), (0.40, 0.52, (0.96, 0.88, 0.58)), (0.52, 0.64, (0.74, 0.88, 0.98)), (0.64, 0.80, (0.82, 0.74, 0.94)), (0.80, 1.15, (0.64, 0.80, 0.94))],
        "rug_fringe": (0.97, 0.93, 0.88),
        "art_bg": (0.70, 0.86, 0.98),
        "art_accent": (0.98, 0.80, 0.64),
        "preview_bg": (0.93, 0.92, 0.96),
    },
    "elf_fawn": {
        "room_id": "PIKU_HOME_EMERALD_HOLLOW_V01",
        "bed_id":  "PIKU_FURN_EMERALD_BED_V01",
        "rug_id":  "PIKU_FURN_EMERALD_RUG_V01",
        "room_name": "Emerald Hollow",
        "comp_glb": "PIKU_COMP_ELF_FAWN_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.48, 0.34, 0.20),
        "floor_seam": (0.28, 0.20, 0.12),
        "wall_base": (0.84, 0.89, 0.78),
        "wall_grad": (0.06, 0.04, 0.06),
        "wainscot": (0.22, 0.46, 0.30),
        "trim": (0.62, 0.42, 0.20),
        "trim_metal": 0.15,
        "curtain": (0.76, 0.26, 0.26),
        "gold": (0.88, 0.68, 0.26),
        "win_sky": (0.56, 0.82, 0.68),
        "win_orb": (0.98, 0.90, 0.52),
        "win_style": "sunny_clouds",
        "shelf_prop": "fairy_lanterns",
        "bed_rim": (0.18, 0.44, 0.28),
        "bed_inner": (0.92, 0.88, 0.76),
        "bed_mini": (0.80, 0.24, 0.24),
        "rug_center": (0.92, 0.88, 0.76),
        "rug_bands": [(0.24, 0.40, (0.36, 0.62, 0.40)), (0.40, 0.52, (0.88, 0.68, 0.26)), (0.52, 0.64, (0.92, 0.87, 0.76)), (0.64, 0.80, (0.74, 0.24, 0.24)), (0.80, 1.15, (0.18, 0.40, 0.25))],
        "rug_fringe": (0.88, 0.70, 0.32),
        "art_bg": (0.24, 0.46, 0.30),
        "art_accent": (0.94, 0.78, 0.32),
        "preview_bg": (0.89, 0.92, 0.86),
    },
    "yeti_snow": {
        "room_id": "PIKU_HOME_GLACIER_CABIN_V01",
        "bed_id":  "PIKU_FURN_ARCTIC_BED_V01",
        "rug_id":  "PIKU_FURN_ARCTIC_RUG_V01",
        "room_name": "Glacier Cabin",
        "comp_glb": "PIKU_COMP_YETI_SNOW_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.70, 0.58, 0.46),
        "floor_seam": (0.44, 0.34, 0.26),
        "wall_base": (0.92, 0.94, 0.96),
        "wall_grad": (0.04, 0.04, 0.02),
        "wainscot": (0.24, 0.52, 0.66),
        "trim": (0.54, 0.34, 0.20),
        "trim_metal": 0.0,
        "curtain": (0.78, 0.22, 0.26),
        "gold": (0.88, 0.72, 0.36),
        "win_sky": (0.54, 0.78, 0.94),
        "win_orb": (0.98, 0.98, 1.0),
        "win_style": "aurora_stars",
        "shelf_prop": "ice_crystals",
        "bed_rim": (0.76, 0.22, 0.26),
        "bed_inner": (0.95, 0.95, 0.97),
        "bed_mini": (0.30, 0.60, 0.74),
        "rug_center": (0.94, 0.94, 0.96),
        "rug_bands": [(0.24, 0.40, (0.30, 0.58, 0.72)), (0.40, 0.52, (0.94, 0.94, 0.96)), (0.52, 0.64, (0.78, 0.22, 0.26)), (0.64, 0.80, (0.22, 0.44, 0.60)), (0.80, 1.15, (0.16, 0.28, 0.46))],
        "rug_fringe": (0.94, 0.92, 0.88),
        "art_bg": (0.24, 0.48, 0.66),
        "art_accent": (0.96, 0.96, 0.98),
        "preview_bg": (0.90, 0.92, 0.95),
    },
    "moss_bear": {
        "room_id": "PIKU_HOME_TOADSTOOL_DEN_V01",
        "bed_id":  "PIKU_FURN_MOSS_BED_V01",
        "rug_id":  "PIKU_FURN_MOSS_RUG_V01",
        "room_name": "Toadstool Den",
        "comp_glb": "PIKU_COMP_MOSS_BEAR_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.44, 0.28, 0.16),
        "floor_seam": (0.24, 0.14, 0.08),
        "wall_base": (0.90, 0.83, 0.68),
        "wall_grad": (0.06, 0.06, 0.08),
        "wainscot": (0.34, 0.48, 0.24),
        "trim": (0.42, 0.24, 0.12),
        "trim_metal": 0.0,
        "curtain": (0.78, 0.34, 0.22),
        "gold": (0.86, 0.62, 0.22),
        "win_sky": (0.78, 0.88, 0.72),
        "win_orb": (0.98, 0.84, 0.44),
        "win_style": "sunny_clouds",
        "shelf_prop": "toadstools",
        "bed_rim": (0.46, 0.30, 0.18),
        "bed_inner": (0.42, 0.60, 0.32),
        "bed_mini": (0.82, 0.24, 0.20),
        "rug_center": (0.90, 0.82, 0.64),
        "rug_bands": [(0.24, 0.40, (0.42, 0.56, 0.28)), (0.40, 0.52, (0.84, 0.58, 0.22)), (0.52, 0.64, (0.78, 0.28, 0.20)), (0.64, 0.80, (0.46, 0.30, 0.18)), (0.80, 1.15, (0.28, 0.42, 0.20))],
        "rug_fringe": (0.86, 0.76, 0.58),
        "art_bg": (0.32, 0.48, 0.24),
        "art_accent": (0.88, 0.30, 0.22),
        "preview_bg": (0.90, 0.87, 0.80),
    },
    "ocean_otter": {
        "room_id": "PIKU_HOME_CORAL_COVE_V01",
        "bed_id":  "PIKU_FURN_CORAL_BED_V01",
        "rug_id":  "PIKU_FURN_CORAL_RUG_V01",
        "room_name": "Coral Cove Cabin",
        "comp_glb": "PIKU_COMP_OCEAN_OTTER_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.78, 0.70, 0.58),
        "floor_seam": (0.56, 0.48, 0.38),
        "wall_base": (0.86, 0.94, 0.93),
        "wall_grad": (0.04, 0.02, 0.02),
        "wainscot": (0.22, 0.58, 0.60),
        "trim": (0.92, 0.86, 0.76),
        "trim_metal": 0.05,
        "curtain": (0.90, 0.46, 0.36),
        "gold": (0.92, 0.74, 0.36),
        "win_sky": (0.48, 0.84, 0.94),
        "win_orb": (1.0, 0.88, 0.48),
        "win_style": "sunny_clouds",
        "shelf_prop": "seashells",
        "bed_rim": (0.20, 0.56, 0.58),
        "bed_inner": (0.95, 0.92, 0.86),
        "bed_mini": (0.92, 0.46, 0.36),
        "rug_center": (0.95, 0.91, 0.84),
        "rug_bands": [(0.24, 0.40, (0.42, 0.78, 0.76)), (0.40, 0.52, (0.92, 0.48, 0.36)), (0.52, 0.64, (0.95, 0.91, 0.84)), (0.64, 0.80, (0.18, 0.50, 0.58)), (0.80, 1.15, (0.14, 0.36, 0.48))],
        "rug_fringe": (0.94, 0.88, 0.78),
        "art_bg": (0.22, 0.58, 0.66),
        "art_accent": (0.96, 0.66, 0.44),
        "preview_bg": (0.89, 0.94, 0.94),
    },
    "honey_panda": {
        "room_id": "PIKU_HOME_HONEYCOMB_LOFT_V01",
        "bed_id":  "PIKU_FURN_HONEY_BED_V01",
        "rug_id":  "PIKU_FURN_HONEY_RUG_V01",
        "room_name": "Honeycomb Bakery Loft",
        "comp_glb": "PIKU_COMP_HONEY_PANDA_V01.glb",
        "floor_style": "wood_plank",
        "floor_base": (0.66, 0.44, 0.24),
        "floor_seam": (0.42, 0.26, 0.14),
        "wall_base": (0.96, 0.90, 0.76),
        "wall_grad": (0.04, 0.05, 0.08),
        "wainscot": (0.50, 0.24, 0.34),
        "trim": (0.78, 0.50, 0.20),
        "trim_metal": 0.1,
        "curtain": (0.92, 0.68, 0.22),
        "gold": (0.94, 0.72, 0.22),
        "win_sky": (0.78, 0.90, 0.98),
        "win_orb": (1.0, 0.86, 0.40),
        "win_style": "sunny_clouds",
        "shelf_prop": "honey_jars",
        "bed_rim": (0.88, 0.58, 0.18),
        "bed_inner": (0.96, 0.92, 0.80),
        "bed_mini": (0.52, 0.22, 0.34),
        "rug_center": (0.96, 0.91, 0.78),
        "rug_bands": [(0.24, 0.40, (0.92, 0.68, 0.20)), (0.40, 0.52, (0.96, 0.91, 0.78)), (0.52, 0.64, (0.52, 0.22, 0.34)), (0.64, 0.80, (0.84, 0.52, 0.18)), (0.80, 1.15, (0.42, 0.22, 0.16))],
        "rug_fringe": (0.95, 0.86, 0.66),
        "art_bg": (0.88, 0.64, 0.20),
        "art_accent": (0.98, 0.92, 0.76),
        "preview_bg": (0.95, 0.90, 0.82),
    },
    "ancient_griffin": {
        "room_id": "PIKU_HOME_RUNE_STUDY_V01",
        "bed_id":  "PIKU_FURN_RUNE_BED_V01",
        "rug_id":  "PIKU_FURN_RUNE_RUG_V01",
        "room_name": "Ancient Rune Study",
        "comp_glb": "PIKU_COMP_ANCIENT_GRIFFIN_V01.glb",
        "floor_style": "marble_tile",
        "floor_base": (0.80, 0.72, 0.58),
        "floor_seam": (0.20, 0.64, 0.64),
        "wall_base": (0.88, 0.82, 0.70),
        "wall_grad": (0.06, 0.06, 0.08),
        "wainscot": (0.16, 0.40, 0.44),
        "trim": (0.64, 0.46, 0.24),
        "trim_metal": 0.65,
        "curtain": (0.16, 0.44, 0.48),
        "gold": (0.80, 0.60, 0.28),
        "win_sky": (0.36, 0.60, 0.70),
        "win_orb": (0.40, 0.92, 0.88),
        "win_style": "moon_stars",
        "shelf_prop": "rune_tablets",
        "bed_rim": (0.16, 0.42, 0.46),
        "bed_inner": (0.90, 0.84, 0.72),
        "bed_mini": (0.30, 0.78, 0.76),
        "rug_center": (0.90, 0.83, 0.70),
        "rug_bands": [(0.24, 0.40, (0.20, 0.58, 0.58)), (0.40, 0.52, (0.78, 0.58, 0.28)), (0.52, 0.64, (0.88, 0.80, 0.66)), (0.64, 0.80, (0.16, 0.38, 0.44)), (0.80, 1.15, (0.46, 0.32, 0.18))],
        "rug_fringe": (0.82, 0.66, 0.36),
        "art_bg": (0.16, 0.38, 0.44),
        "art_accent": (0.42, 0.92, 0.88),
        "preview_bg": (0.90, 0.87, 0.80),
    },
}


def make_themed_floor_tex(slug, th, size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    br, bg, bb = th["floor_base"]
    sr, sg, sb = th["floor_seam"]
    style = th["floor_style"]

    if style == "wood_plank":
        grain = 0.04 * np.sin(y * 95.0 + 2.5 * np.sin(x * 14.0)) + 0.02 * np.sin(y * 200.0)
        planks = 6
        pidx = np.floor(y * planks)
        pfrac = (y * planks) % 1.0
        x_seam = ((x + (pidx % 2) * 0.48) * 2.0) % 1.0
        seam = (pfrac < 0.025) | (pfrac > 0.975) | (x_seam < 0.012) | (x_seam > 0.988)
        tvar = 0.92 + 0.08 * np.sin(pidx * 2.3 + 0.5)
        r = np.where(seam, sr, (br + grain) * tvar)
        g = np.where(seam, sg, (bg + grain * 0.8) * tvar)
        b = np.where(seam, sb, (bb + grain * 0.6) * tvar)
    elif style == "basalt_lava":
        vein = 0.03 * np.sin(x * 22.0 + y * 18.0) + 0.02 * np.cos(x * 42.0 - y * 34.0)
        gx = (x * 4.0) % 1.0
        gy = (y * 4.0) % 1.0
        seam = (gx < 0.026) | (gx > 0.974) | (gy < 0.026) | (gy > 0.974)
        r = np.where(seam, sr, br + vein)
        g = np.where(seam, sg, bg + vein)
        b = np.where(seam, sb, bb + vein)
    else:  # marble_tile
        vein = 0.025 * np.sin(x * 16.0 + y * 12.0 + 1.8 * np.sin(y * 24.0))
        gx = (x * 4.0) % 1.0
        gy = (y * 4.0) % 1.0
        seam = (gx < 0.022) | (gx > 0.978) | (gy < 0.022) | (gy > 0.978)
        alt = np.where(((np.floor(x * 4.0) + np.floor(y * 4.0)) % 2) > 0.5, 0.96, 1.0)
        r = np.where(seam, sr, (br + vein) * alt)
        g = np.where(seam, sg, (bg + vein) * alt)
        b = np.where(seam, sb, (bb + vein) * alt)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(f"piku_floor_{slug}_512", rgba)


def make_themed_wall_tex(slug, th, size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    br, bg, bb = th["wall_base"]
    gr, gg, gb = th["wall_grad"]
    soft = 0.014 * np.sin(x * 24.0) + 0.010 * np.cos(x * 35.0 - y * 25.0)
    r = br - gr * (1.0 - y) + soft
    g = bg - gg * (1.0 - y) + soft
    b = bb - gb * (1.0 - y) + soft
    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(f"piku_wall_{slug}_512", rgba)


def make_themed_rug_tex(slug, th, size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    weave = 0.026 * np.sin(ang * 48.0 + rad * 40.0) + 0.014 * np.cos(rad * 140.0)

    cr0, cg0, cb0 = th["rug_center"]
    r = np.full_like(rad, cr0)
    g = np.full_like(rad, cg0)
    b = np.full_like(rad, cb0)
    for r0, r1, (cr, cg, cb) in th["rug_bands"]:
        m = (rad >= r0) & (rad < r1)
        r = np.where(m, cr, r)
        g = np.where(m, cg, g)
        b = np.where(m, cb, b)

    dots = (rad > 0.69) & (rad < 0.75) & (np.sin(ang * 18.0) > 0.64)
    r = np.where(dots, cr0, r + weave)
    g = np.where(dots, cg0, g + weave)
    b = np.where(dots, cb0, b + weave)
    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(f"piku_rug_{slug}_512", rgba)


def make_themed_art_tex(slug, th, size=256):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    br, bg, bb = th["art_bg"]
    ar, ag, ab = th["art_accent"]
    r = np.full_like(x, br) + 0.08 * (1.0 - y)
    g = np.full_like(x, bg) + 0.08 * (1.0 - y)
    b = np.full_like(x, bb) + 0.08 * (1.0 - y)

    # Stylized emblem / celestial orb & rolling curve inside portrait
    hill = dy < (-0.22 + 0.14 * np.sin(dx * 3.2))
    r = np.where(hill, br * 0.65, r)
    g = np.where(hill, bg * 0.65, g)
    b = np.where(hill, bb * 0.65, b)

    orb = ((dx - 0.12) ** 2 + (dy - 0.20) ** 2) < 0.09
    r = np.where(orb, ar, r)
    g = np.where(orb, ag, g)
    b = np.where(orb, ab, b)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(f"piku_art_{slug}_256", rgba)


def add_shelf_props(prop_type, col, root, m_gold):
    """Add species-unique sculpted decor props sitting right on top of the keepsake shelf (X=0.72..1.45, Y=1.76, Z=1.44)."""
    if prop_type in ("ember_crystals", "ice_crystals"):
        c_col = (1.0, 0.52, 0.12) if prop_type == "ember_crystals" else (0.45, 0.88, 1.0)
        mc = home_lib.make_mat_solid(f"Prop_{prop_type}", c_col, roughness=0.18, emission=c_col, emission_strength=1.15)
        for i, (cx, ch, tilt) in enumerate(((0.85, 0.25, 0.0), (0.94, 0.18, -0.24), (0.78, 0.15, 0.26))):
            bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.045, radius2=0.008, depth=ch, location=(cx, 1.76, 1.44 + ch / 2.0), rotation=(0, tilt, 0.3))
            o = bpy.context.active_object
            o.name = f"ShelfCrystal_{i}"
            o.data.materials.append(mc)
            home_lib.link_to_col(o, col, root)
    elif prop_type == "astro_orbs":
        m_orb = home_lib.make_mat_solid("Prop_AstroOrb", (0.28, 0.56, 0.78), roughness=0.28, metallic=0.2)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.09, location=(0.95, 1.76, 1.56))
        o = bpy.context.active_object
        o.name = "AstroGlobe"
        bpy.ops.object.shade_smooth()
        o.data.materials.append(m_orb)
        home_lib.link_to_col(o, col, root)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.125, minor_radius=0.012, location=(0.95, 1.76, 1.56), rotation=(0.45, 0.3, 0))
        rg = bpy.context.active_object
        rg.name = "AstroRing"
        bpy.ops.object.shade_smooth()
        rg.data.materials.append(m_gold)
        home_lib.link_to_col(rg, col, root)
    elif prop_type == "toadstools":
        m_cap = home_lib.make_mat_solid("Prop_ToadCap", (0.82, 0.20, 0.18), roughness=0.65)
        m_stem = home_lib.make_mat_solid("Prop_ToadStem", (0.92, 0.86, 0.74), roughness=0.82)
        for i, (tx, sc) in enumerate(((0.84, 1.0), (1.02, 0.72))):
            bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.032 * sc, depth=0.11 * sc, location=(tx, 1.76, 1.44 + 0.055 * sc))
            st = bpy.context.active_object
            st.name = f"ToadStem_{i}"
            bpy.ops.object.shade_smooth()
            st.data.materials.append(m_stem)
            home_lib.link_to_col(st, col, root)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.075 * sc, location=(tx, 1.76, 1.44 + 0.11 * sc))
            cp = bpy.context.active_object
            cp.name = f"ToadCap_{i}"
            cp.scale = (1.0, 1.0, 0.62)
            bpy.ops.object.transform_apply(scale=True)
            bpy.ops.object.shade_smooth()
            cp.data.materials.append(m_cap)
            home_lib.link_to_col(cp, col, root)
    elif prop_type == "honey_jars":
        m_h = home_lib.make_mat_solid("Prop_HoneyJar", (0.94, 0.66, 0.16), roughness=0.25)
        m_lid = home_lib.make_mat_solid("Prop_JarLid", (0.52, 0.22, 0.34), roughness=0.72)
        for i, (jx, sc) in enumerate(((0.84, 1.0), (1.02, 0.82))):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.075 * sc, location=(jx, 1.76, 1.44 + 0.068 * sc))
            jr = bpy.context.active_object
            jr.name = f"HoneyJar_{i}"
            jr.scale = (1.0, 1.0, 1.15)
            bpy.ops.object.transform_apply(scale=True)
            bpy.ops.object.shade_smooth()
            jr.data.materials.append(m_h)
            home_lib.link_to_col(jr, col, root)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.052 * sc, depth=0.032 * sc, location=(jx, 1.76, 1.44 + 0.155 * sc))
            ld = bpy.context.active_object
            ld.name = f"HoneyLid_{i}"
            bpy.ops.object.shade_smooth()
            ld.data.materials.append(m_lid)
            home_lib.link_to_col(ld, col, root)
    elif prop_type == "seashells":
        m_sh = home_lib.make_mat_solid("Prop_CoralShell", (0.94, 0.56, 0.48), roughness=0.45)
        m_pr = home_lib.make_mat_solid("Prop_Pearl", (0.98, 0.96, 0.94), roughness=0.18, metallic=0.15)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.085, location=(0.90, 1.76, 1.50))
        sh = bpy.context.active_object
        sh.name = "ShelfShell"
        sh.scale = (1.2, 0.7, 0.8)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        sh.data.materials.append(m_sh)
        home_lib.link_to_col(sh, col, root)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.042, location=(1.08, 1.76, 1.48))
        pr = bpy.context.active_object
        pr.name = "ShelfPearl"
        bpy.ops.object.shade_smooth()
        pr.data.materials.append(m_pr)
        home_lib.link_to_col(pr, col, root)
    elif prop_type == "rune_tablets":
        m_st = home_lib.make_mat_solid("Prop_Sandstone", (0.76, 0.66, 0.52), roughness=0.84)
        m_rg = home_lib.make_mat_solid("Prop_RuneGlow", (0.28, 0.88, 0.84), roughness=0.2, emission=(0.28, 0.88, 0.84), emission_strength=1.2)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.92, 1.76, 1.56))
        tb = bpy.context.active_object
        tb.name = "RuneTablet"
        tb.scale = (0.16, 0.05, 0.22)
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(tb, width=0.012, segments=2)
        tb.data.materials.append(m_st)
        home_lib.link_to_col(tb, col, root)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.036, location=(0.92, 1.728, 1.57))
        rg = bpy.context.active_object
        rg.name = "RuneGem"
        rg.scale = (1.0, 0.35, 1.4)
        bpy.ops.object.transform_apply(scale=True)
        rg.data.materials.append(m_rg)
        home_lib.link_to_col(rg, col, root)
    else:  # fairy_lanterns / cloud_books
        m_gl = home_lib.make_mat_solid("Prop_FairyGlow", (1.0, 0.88, 0.48), roughness=0.25, emission=(1.0, 0.86, 0.44), emission_strength=1.2)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.065, depth=0.16, location=(0.92, 1.76, 1.52))
        ln = bpy.context.active_object
        ln.name = "ShelfLantern"
        bpy.ops.object.shade_smooth()
        ln.data.materials.append(m_gl)
        home_lib.link_to_col(ln, col, root)
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.085, radius2=0.015, depth=0.07, location=(0.92, 1.76, 1.63))
        cap = bpy.context.active_object
        cap.name = "LanternCap"
        bpy.ops.object.shade_smooth()
        cap.data.materials.append(m_gold)
        home_lib.link_to_col(cap, col, root)


def build_species_home(slug, th):
    # ---- 1. ROOM ----
    home_lib.clear_scene()
    room_id = th["room_id"]
    col, root = home_lib.create_asset_root(room_id)

    fl_img, _ = make_themed_floor_tex(slug, th)
    wl_img, _ = make_themed_wall_tex(slug, th)
    art_img, _ = make_themed_art_tex(slug, th)

    m_floor = home_lib.make_mat_tex(f"{slug}_Floor", fl_img, roughness=0.58 if th["floor_style"] != "wood_plank" else 0.72)
    m_wall = home_lib.make_mat_tex(f"{slug}_Wall", wl_img, roughness=0.86)
    m_wainscot = home_lib.make_mat_solid(f"{slug}_Wainscot", th["wainscot"], roughness=0.82)
    m_trim = home_lib.make_mat_solid(f"{slug}_Trim", th["trim"], roughness=0.45 if th["trim_metal"] > 0.3 else 0.65, metallic=th["trim_metal"])
    m_curtain = home_lib.make_mat_solid(f"{slug}_Curtain", th["curtain"], roughness=0.88)
    m_gold = home_lib.make_mat_solid(f"{slug}_Gold", th["gold"], roughness=0.32, metallic=0.72)
    m_sky = home_lib.make_mat_solid(f"{slug}_WinSky", th["win_sky"], roughness=0.85, emission=th["win_sky"], emission_strength=0.68)
    m_orb = home_lib.make_mat_solid(f"{slug}_WinOrb", th["win_orb"], roughness=0.3, emission=th["win_orb"], emission_strength=1.3)
    m_art = home_lib.make_mat_tex(f"{slug}_Art", art_img, roughness=0.76)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.09))
    fl = bpy.context.active_object
    fl.name = "Room_Floor"
    fl.scale = (4.2, 4.2, 0.18)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(fl, width=0.04, segments=4)
    home_lib.auto_uv_box(fl, scale=0.45)
    fl.data.materials.append(m_floor)
    home_lib.link_to_col(fl, col, root)

    wall_h = 2.48
    for wname, loc, scl in (
        ("Room_Wall_Back", (0.0, 1.98, wall_h / 2.0), (4.16, 0.18, wall_h)),
        ("Room_Wall_Left", (-1.98, 0.0, wall_h / 2.0), (0.18, 4.16, wall_h)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        w = bpy.context.active_object
        w.name = wname
        w.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(w, width=0.03, segments=3)
        home_lib.auto_uv_box(w, scale=0.35)
        w.data.materials.append(m_wall)
        home_lib.link_to_col(w, col, root)

    for wname, loc, scl, mat in (
        ("Wainscot_B", (0.0, 1.875, 0.38), (3.92, 0.04, 0.72), m_wainscot),
        ("Wainscot_L", (-1.875, 0.0, 0.38), (0.04, 3.92, 0.72), m_wainscot),
        ("Rail_B", (0.0, 1.86, 0.75), (3.98, 0.07, 0.055), m_trim),
        ("Rail_L", (-1.86, 0.0, 0.75), (0.07, 3.98, 0.055), m_trim),
        ("Base_B", (0.0, 1.86, 0.055), (3.98, 0.07, 0.11), m_trim),
        ("Base_L", (-1.86, 0.0, 0.055), (0.07, 3.98, 0.11), m_trim),
        ("Crown_B", (0.0, 1.88, wall_h - 0.04), (4.18, 0.12, 0.09), m_trim),
        ("Crown_L", (-1.88, 0.0, wall_h - 0.04), (0.12, 4.18, 0.09), m_trim),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        t = bpy.context.active_object
        t.name = wname
        t.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(t, width=0.012, segments=2)
        t.data.materials.append(mat)
        home_lib.link_to_col(t, col, root)

    # Arched storybook window with species-themed vista
    wx, wy, wz = -0.44, 1.86, 1.45
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, wy, wz - 0.12))
    pb = bpy.context.active_object
    pb.scale = (1.02, 0.03, 0.74)
    bpy.ops.object.transform_apply(scale=True)
    pb.data.materials.append(m_sky)
    home_lib.link_to_col(pb, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.51, depth=0.03, location=(wx, wy, wz + 0.25), rotation=(math.pi / 2, 0, 0))
    pt = bpy.context.active_object
    pt.data.materials.append(m_sky)
    home_lib.link_to_col(pt, col, root)

    # Window vista details (sun/moon/clouds/stars)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.11, location=(wx + 0.16, wy - 0.02, wz + 0.30))
    orb = bpy.context.active_object
    orb.scale = (1.3 if th["win_style"] == "sunny_clouds" else 1.0, 0.25, 0.8 if th["win_style"] == "sunny_clouds" else 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    orb.data.materials.append(m_orb)
    home_lib.link_to_col(orb, col, root)
    for si, (sx, sz) in enumerate(((-0.22, 0.36), (-0.12, 0.15), (0.26, 0.08))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.025 if th["win_style"] != "sunny_clouds" else 0.08, location=(wx + sx, wy - 0.02, wz + sz))
        st = bpy.context.active_object
        if th["win_style"] == "sunny_clouds":
            st.scale = (1.35, 0.25, 0.75)
            bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        st.data.materials.append(m_orb)
        home_lib.link_to_col(st, col, root)

    # Clean upper-semicircle Arch Frame
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.54, minor_radius=0.052, major_segments=36, minor_segments=12,
        location=(wx, wy - 0.02, wz + 0.25), rotation=(math.pi / 2, 0, 0),
    )
    arch = bpy.context.active_object
    arch.name = "WinArch"
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(arch.data)
    mw = arch.matrix_world.copy()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < wz + 0.24], context="VERTS")
    bm.to_mesh(arch.data)
    bm.free()
    arch.data.update()
    bpy.ops.object.shade_smooth()
    arch.data.materials.append(m_trim)
    home_lib.link_to_col(arch, col, root)

    for fname, loc, scl in (
        ("Win_L", (wx - 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("Win_R", (wx + 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("Win_Sill", (wx, wy - 0.07, wz - 0.52), (1.36, 0.22, 0.085)),
        ("Win_MulV", (wx, wy - 0.03, wz + 0.12), (0.044, 0.044, 1.24)),
        ("Win_MulH", (wx, wy - 0.03, wz + 0.12), (1.06, 0.044, 0.044)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        wf = bpy.context.active_object
        wf.name = fname
        wf.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(wf, width=0.012, segments=2)
        wf.data.materials.append(m_trim)
        home_lib.link_to_col(wf, col, root)

    # Curtain rod + drapes
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.022, depth=1.64, location=(wx, wy - 0.13, wz + 0.85), rotation=(0, math.pi / 2, 0))
    rod = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    rod.data.materials.append(m_gold)
    home_lib.link_to_col(rod, col, root)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.046, location=(wx + side * 0.84, wy - 0.13, wz + 0.85))
        fin = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        fin.data.materials.append(m_gold)
        home_lib.link_to_col(fin, col, root)

        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.142, depth=1.36, location=(wx + side * 0.67, wy - 0.11, wz + 0.16))
        cur = bpy.context.active_object
        cur.scale = (1.0, 0.45, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        for v in cur.data.vertices:
            pinch = 1.0 - 0.36 * math.exp(-((v.co.z + 0.12) / 0.28) ** 2)
            v.co.x *= pinch
        cur.data.update()
        bpy.ops.object.shade_smooth()
        cur.data.materials.append(m_curtain)
        home_lib.link_to_col(cur, col, root)

        bpy.ops.mesh.primitive_torus_add(major_radius=0.105, minor_radius=0.018, location=(wx + side * 0.67, wy - 0.11, wz + 0.04))
        tb = bpy.context.active_object
        tb.scale = (1.0, 0.55, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        tb.data.materials.append(m_gold)
        home_lib.link_to_col(tb, col, root)

    # Keepsake shelf + species-unique shelf props
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.10, 1.76, 1.40))
    sh = bpy.context.active_object
    sh.scale = (1.02, 0.24, 0.064)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(sh, width=0.014, segments=3)
    sh.data.materials.append(m_trim)
    home_lib.link_to_col(sh, col, root)
    add_shelf_props(th["shelf_prop"], col, root, m_gold)

    # Oval framed artwork on Left Wall
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.34, depth=0.045, location=(-1.855, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    fr = bpy.context.active_object
    fr.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    fr.data.materials.append(m_gold)
    home_lib.link_to_col(fr, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.28, depth=0.052, location=(-1.845, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    cv = bpy.context.active_object
    cv.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.select_all(action="DESELECT")
    cv.select_set(True)
    bpy.context.view_layer.objects.active = cv
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    me = cv.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (v.y / 0.56 + 0.5, v.z / 0.68 + 0.5)
    bpy.ops.object.shade_smooth()
    cv.data.materials.append(m_art)
    home_lib.link_to_col(cv, col, root)

    m_room = home_lib.finalize_and_export(
        room_id, th["room_name"], "HOME_ENVIRONMENT", col, root,
        cam_loc=(3.4, -3.5, 2.55), target_z=0.95,
        intended_use=f"Bespoke 2.5D Companion Home Room for {slug}: {th['room_name']}.",
    )

    # ---- 2. BESPOKE PET BED ----
    home_lib.clear_scene()
    bed_id = th["bed_id"]
    col, root = home_lib.create_asset_root(bed_id)
    m_rim = home_lib.make_mat_solid(f"{slug}_BedRim", th["bed_rim"], roughness=0.85)
    m_in = home_lib.make_mat_solid(f"{slug}_BedInner", th["bed_inner"], roughness=0.88)
    m_mini = home_lib.make_mat_solid(f"{slug}_BedMini", th["bed_mini"], roughness=0.84)
    m_pip = home_lib.make_mat_solid(f"{slug}_BedPiping", th["gold"], roughness=0.40, metallic=0.45)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.38, minor_radius=0.145, major_segments=44, minor_segments=18, location=(0, 0, 0.14))
    rim = bpy.context.active_object
    rim.scale = (1.22, 0.95, 0.92)
    bpy.ops.object.transform_apply(scale=True)
    for v in rim.data.vertices:
        if v.co.y < -0.15 and v.co.z > 0.08:
            dip = max(0.0, 1.0 - (abs(v.co.x) / 0.24) ** 2)
            v.co.z -= 0.085 * dip
        ang = math.atan2(v.co.y, v.co.x)
        v.co.x *= 1.0 + 0.020 * math.sin(ang * 12.0)
        v.co.y *= 1.0 + 0.020 * math.sin(ang * 12.0)
        v.co.z = max(0.0, v.co.z)
    rim.data.update()
    bpy.ops.object.shade_smooth()
    rim.data.materials.append(m_rim)
    home_lib.link_to_col(rim, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.40, location=(0, 0, 0.09))
    pil = bpy.context.active_object
    pil.scale = (1.12, 0.85, 0.26)
    bpy.ops.object.transform_apply(scale=True)
    for v in pil.data.vertices:
        v.co.z = max(0.01, v.co.z)
    pil.data.update()
    bpy.ops.object.shade_smooth()
    pil.data.materials.append(m_in)
    home_lib.link_to_col(pil, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.14, location=(-0.18, 0.14, 0.20), rotation=(0.35, 0.22, 0.4))
    tp = bpy.context.active_object
    tp.scale = (1.25, 0.88, 0.45)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    tp.data.materials.append(m_mini)
    home_lib.link_to_col(tp, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.49, minor_radius=0.017, major_segments=44, minor_segments=10, location=(0, 0, 0.022))
    pip = bpy.context.active_object
    pip.scale = (1.15, 0.90, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    pip.data.materials.append(m_pip)
    home_lib.link_to_col(pip, col, root)

    m_bed = home_lib.finalize_and_export(
        bed_id, f"{th['room_name']} Pet Bed", "FURNITURE", col, root,
        cam_loc=(1.1, -1.25, 0.85), target_z=0.14,
        intended_use=f"Custom pet bed for {slug} in {th['room_name']}.",
    )

    # ---- 3. BESPOKE RUG ----
    home_lib.clear_scene()
    rug_id = th["rug_id"]
    col, root = home_lib.create_asset_root(rug_id)
    rug_img, _ = make_themed_rug_tex(slug, th)
    m_rug = home_lib.make_mat_tex(f"{slug}_Rug", rug_img, roughness=0.90)
    m_fr = home_lib.make_mat_solid(f"{slug}_Fringe", th["rug_fringe"], roughness=0.88)

    rad = 0.88
    bpy.ops.mesh.primitive_cylinder_add(vertices=56, radius=rad, depth=0.026, location=(0, 0, 0.013))
    rug = bpy.context.active_object
    home_lib.add_bevel_smooth(rug, width=0.009, segments=3)
    home_lib.auto_uv_planar_top(rug, rad)
    rug.data.materials.append(m_rug)
    home_lib.link_to_col(rug, col, root)

    for i in range(28):
        a = (i / 28.0) * math.pi * 2.0
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.022, location=(math.cos(a) * (rad + 0.032), math.sin(a) * (rad + 0.032), 0.012))
        tuft = bpy.context.active_object
        tuft.scale = (1.6, 0.75, 0.55)
        tuft.rotation_euler = (0, 0, a)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        tuft.data.materials.append(m_fr)
        home_lib.link_to_col(tuft, col, root)

    m_rug_out = home_lib.finalize_and_export(
        rug_id, f"{th['room_name']} Rug", "FURNITURE", col, root,
        cam_loc=(1.2, -1.4, 1.35), target_z=0.02,
        intended_use=f"Custom woven rug for {slug} in {th['room_name']}.",
    )

    return {
        "slug": slug,
        "room_name": th["room_name"],
        "room_kb": round(m_room["runtime_export_bytes"] / 1024, 1),
        "bed_kb": round(m_bed["runtime_export_bytes"] / 1024, 1),
        "rug_kb": round(m_rug_out["runtime_export_bytes"] / 1024, 1),
    }


def render_diorama_for(slug):
    th = SPECIES_HOME_THEMES[slug]
    home_lib.clear_scene()
    scene = bpy.context.scene
    for fname, loc, rotz in (
        (f"{th['room_id']}.glb", (0, 0, 0), 0),
        (f"{th['rug_id']}.glb", (0.05, -0.05, 0), 0),
        (f"{th['bed_id']}.glb", (-1.02, 0.90, 0), 0.52),
        ("PIKU_FURN_FEED_BOWL_V01.glb", (-0.88, -0.62, 0), 0.3),
        (th["comp_glb"], (0.08, 0.02, 0.026), 0.28),
    ):
        p = os.path.join(EXPORTS_DIR, fname)
        if not os.path.exists(p):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=p)
        for r in [o for o in bpy.data.objects if o not in before and o.parent is None]:
            r.location = Vector(loc)
            r.rotation_euler.z += rotz
    for o in bpy.data.objects:
        if o.type == "ARMATURE" and o.animation_data:
            for tr in o.animation_data.nla_tracks:
                tr.mute = True
            o.animation_data.action = None
            for pb in o.pose.bones:
                pb.location = (0, 0, 0)
                pb.rotation_euler = (0, 0, 0)
                pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()
    home_lib.setup_studio(scene, target_z=0.72, cam_loc=(3.15, -3.25, 2.25), bg_color=th["preview_bg"])
    out_p = os.path.join(PREVIEWS_DIR, f"diorama_{slug}.png")
    scene.render.resolution_x = 1120
    scene.render.resolution_y = 800
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    return out_p


def build_all_10():
    results = []
    dioramas = {}
    for slug, th in SPECIES_HOME_THEMES.items():
        res = build_species_home(slug, th)
        results.append(res)
        print("BUILT HOME:", slug, res)
    # Render 4 showcase dioramas across diverse biomes (Dragon, Fox, Cat, Otter) for visual QC!
    for slug in ("dragon_lava", "diamond_fox", "galaxy_cat", "ocean_otter"):
        dioramas[slug] = render_diorama_for(slug)
        print("DIORAMA:", slug, dioramas[slug])
    return {"built": results, "dioramas": dioramas}
