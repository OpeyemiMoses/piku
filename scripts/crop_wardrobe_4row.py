import os
import sys
import numpy as np
import bpy


def crop_4row_wardrobe_sheet(sheet_path, out_dir, item_names):
    """Crop a 4-column full-body wardrobe sheet into 4 clean centered 1024x1024 PNGs with title & labels stripped."""
    os.makedirs(out_dir, exist_ok=True)
    img = bpy.data.images.load(sheet_path)
    W, H = img.size
    arr = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((H, W, 4))  # Blender bottom-up Y
    bpy.data.images.remove(img)

    bg_rgb = np.median(arr[int(H * 0.94):int(H * 0.98), int(W * 0.72):int(W * 0.85), :3].reshape(-1, 3), axis=0)
    work = arr.copy()

    # Erase bold title text at top (y >= 0.91*H, x < 0.86*W)
    ty = int(H * 0.91)
    tx = int(W * 0.86)
    tr = work[ty:H, 0:tx, :3]
    is_dark = (tr[:, :, 0] < 0.50) & (tr[:, :, 1] < 0.50) & (tr[:, :, 2] < 0.50)
    if np.any(is_dark):
        ys, xs = np.where(is_dark)
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                work[ty + np.clip(ys + dy, 0, tr.shape[0] - 1), np.clip(xs + dx, 0, tr.shape[1] - 1), :3] = bg_rgb

    # Erase bottom label text band (y < 0.155*H)
    by = int(H * 0.155)
    br = work[0:by, :, :3]
    sat = np.max(br, axis=2) - np.min(br, axis=2)
    is_lbl = (br[:, :, 0] < 0.55) & (br[:, :, 1] < 0.55) & (br[:, :, 2] < 0.55) & (sat < 0.12)
    if np.any(is_lbl):
        ys, xs = np.where(is_lbl)
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                work[np.clip(ys + dy, 0, by - 1), np.clip(xs + dx, 0, W - 1), :3] = bg_rgb

    # Split cleanly into 4 vertical strips centered on the 4 figures using column foreground valleys
    sub = work[by:H, :, :3]
    diff = np.max(np.abs(sub - bg_rgb[None, None, :]), axis=2)
    fg = diff > 0.065
    col_counts = np.sum(fg, axis=0)

    # Find 3 cleanest valley cuts near 25%, 50%, 75% of width
    cuts = [0]
    for frac in (0.25, 0.50, 0.75):
        c0 = int(W * (frac - 0.06))
        c1 = int(W * (frac + 0.06))
        cut = c0 + int(np.argmin(col_counts[c0:c1]))
        cuts.append(cut)
    cuts.append(W)

    saved = []
    for idx, name in enumerate(item_names):
        sx0, sx1 = cuts[idx], cuts[idx + 1]
        strip_fg = fg[:, sx0:sx1]
        xs = np.where(np.sum(strip_fg, axis=0) >= 4)[0]
        ys = np.where(np.sum(strip_fg, axis=1) >= 4)[0]
        if len(xs) == 0 or len(ys) == 0:
            continue
        x0 = max(sx0, sx0 + int(xs[0]) - 8)
        x1 = min(sx1, sx0 + int(xs[-1]) + 8)
        y0 = max(by, by + int(ys[0]) - 8)
        y1 = min(H, by + int(ys[-1]) + 8)

        crop = work[y0:y1, x0:x1, :].copy()
        ch, cw = crop.shape[:2]
        max_dim = max(ch, cw)
        pad = int(round(max_dim * 0.09))
        side = max_dim + 2 * pad
        canvas = np.ones((side, side, 4), dtype=np.float32)
        canvas[:, :, :3] = bg_rgb
        ox = (side - cw) // 2
        oy = (side - ch) // 2
        canvas[oy:oy + ch, ox:ox + cw, :] = crop

        out_p = os.path.join(out_dir, f"{name}.png")
        bl_img = bpy.data.images.new(name="_tmp_w", width=side, height=side, alpha=False)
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
    sheet = sys.argv[-2] if len(sys.argv) >= 3 and "--" in sys.argv else "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews/piku_wardrobe_bunny_street_v01_sheet.jpg"
    out = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/references/wardrobe_crops/bunny_street"
    crop_4row_wardrobe_sheet(
        sheet,
        out,
        ["bunny_street_cap", "bunny_street_hoodie", "bunny_street_bottoms", "bunny_street_full"],
    )
