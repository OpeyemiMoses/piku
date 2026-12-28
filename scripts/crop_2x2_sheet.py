import os
import sys
import numpy as np
import bpy


def crop_2x2_sheet(sheet_path, out_dir, item_names):
    """
    Crop a 2x2 PIKU asset design sheet (top-left, top-right, bottom-left, bottom-right)
    into 4 clean centered 1024x1024 square PNGs with title & item labels cleanly removed.
    """
    os.makedirs(out_dir, exist_ok=True)
    img = bpy.data.images.load(sheet_path)
    W, H = img.size
    arr = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((H, W, 4))  # Blender bottom-to-top Y
    bpy.data.images.remove(img)

    # Sample exact background cream color from clean center margin
    bg_rgb = np.median(arr[int(H * 0.94):int(H * 0.98), int(W * 0.65):int(W * 0.85), :3].reshape(-1, 3), axis=0)
    work = arr.copy()

    # Erase bold dark charcoal title text in top-left (y >= 0.90*H, x < 0.50*W)
    title_y = int(H * 0.90)
    title_x = int(W * 0.50)
    tr = work[title_y:H, 0:title_x, :3]
    is_dark = (tr[:, :, 0] < 0.45) & (tr[:, :, 1] < 0.45) & (tr[:, :, 2] < 0.45)
    if np.any(is_dark):
        ys, xs = np.where(is_dark)
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                work[title_y + np.clip(ys + dy, 0, tr.shape[0] - 1), np.clip(xs + dx, 0, tr.shape[1] - 1), :3] = bg_rgb

    # Quadrants in Blender bottom-up Y:
    # Top row: y in [0.515*H, 0.96*H] -> item labels sit just below items around y = [0.46*H, 0.53*H]
    # Bottom row: y in [0.065*H, 0.475*H] -> item labels sit at y = [0.01*H, 0.08*H]
    # Better: detect each quadrant's main object vs bottom text band automatically!
    mid_x = W // 2
    mid_y = int(H * 0.485)
    quads = [
        (0, mid_x, mid_y, H),                 # Top-Left (full height so tall pom-poms never clip)
        (mid_x, W, mid_y, H),                 # Top-Right
        (0, mid_x, 0, mid_y),                 # Bottom-Left
        (mid_x, W, 0, mid_y),                 # Bottom-Right
    ]

    saved = []
    for (qx0, qx1, qy0, qy1), name in zip(quads, item_names):
        sub = work[qy0:qy1, qx0:qx1, :3].copy()
        sh, sw = sub.shape[:2]
        # Erase charcoal label text in the bottom 16% of each quadrant
        lbl_h = int(sh * 0.16)
        lbl = sub[0:lbl_h, :, :]
        sat = np.max(lbl, axis=2) - np.min(lbl, axis=2)
        is_lbl = (lbl[:, :, 0] < 0.55) & (lbl[:, :, 1] < 0.55) & (lbl[:, :, 2] < 0.55) & (sat < 0.12)
        if np.any(is_lbl):
            ys, xs = np.where(is_lbl)
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    sub[np.clip(ys + dy, 0, lbl_h - 1), np.clip(xs + dx, 0, sw - 1), :] = bg_rgb
        work[qy0:qy1, qx0:qx1, :3] = sub

        diff = np.max(np.abs(sub - bg_rgb[None, None, :]), axis=2)
        # Higher threshold so faint floor shadow doesn't fuse with text
        fg = diff > 0.095

        # Find horizontal bands of foreground (the text label is a thin band of ~22-36px at the bottom of each quadrant,
        # separated by a clean whitespace gap from the main 3D item above it!)
        row_counts = np.sum(fg, axis=1)
        row_has = row_counts >= 6
        bands = []
        in_b = False
        b0 = 0
        for r_i, val in enumerate(row_has):
            if val and not in_b:
                b0 = r_i
                in_b = True
            elif not val and in_b:
                bands.append((b0, r_i))
                in_b = False
        if in_b:
            bands.append((b0, len(row_has)))

        # Pick the tallest vertical band (always the actual 3D object, never the thin text label!)
        if not bands:
            continue
        main_b0, main_b1 = max(bands, key=lambda b: b[1] - b[0])
        # Compute x bounds ONLY within the main object band!
        obj_fg = fg[main_b0:main_b1, :]
        col_has = np.sum(obj_fg, axis=0) >= 4
        xs = np.where(col_has)[0]
        if len(xs) == 0:
            continue

        x0 = max(qx0, qx0 + int(xs[0]) - 8)
        x1 = min(qx1, qx0 + int(xs[-1]) + 8)
        y0 = max(qy0, qy0 + main_b0 - 8)
        y1 = min(qy1, qy0 + main_b1 + 8)

        crop = work[y0:y1, x0:x1, :].copy()
        ch, cw = crop.shape[:2]
        max_dim = max(ch, cw)
        pad = int(round(max_dim * 0.10))
        side = max_dim + 2 * pad
        canvas = np.ones((side, side, 4), dtype=np.float32)
        canvas[:, :, :3] = bg_rgb
        ox = (side - cw) // 2
        oy = (side - ch) // 2
        canvas[oy:oy + ch, ox:ox + cw, :] = crop

        out_p = os.path.join(out_dir, f"{name}.png")
        bl_img = bpy.data.images.new(name="_tmp_q", width=side, height=side, alpha=False)
        bl_img.pixels.foreach_set(canvas.ravel())
        bl_img.scale(1024, 1024)
        bl_img.filepath_raw = out_p
        bl_img.file_format = "PNG"
        bl_img.save()
        bpy.data.images.remove(bl_img)
        saved.append(out_p)
        print(f"OK {name}: {cw}x{ch} -> {out_p}")
    return saved


if __name__ == "__main__":
    prev = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews"
    out_repo = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/references/wearable_crops/headwear"
    crop_2x2_sheet(
        os.path.join(prev, "piku_headwear_set01_sheet.jpg"),
        out_repo,
        ["explorer_hat", "cozy_beanie", "baseball_cap", "bucket_hat"],
    )
    crop_2x2_sheet(
        os.path.join(prev, "piku_headwear_set02_sheet.jpg"),
        out_repo,
        ["star_crown", "flower_crown", "wizard_hat", "cozy_beret"],
    )
