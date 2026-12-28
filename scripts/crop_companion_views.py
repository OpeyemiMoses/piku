import os
import glob
import numpy as np
import bpy

PREVIEWS_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews"
OUT_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/references/companion_crops"
os.makedirs(OUT_DIR, exist_ok=True)

SHEETS = sorted(
    p for p in glob.glob(os.path.join(PREVIEWS_DIR, "piku_comp_*_v01_sheet.jpg"))
)

def find_column_segments(col_has_fg, min_width=70):
    segs = []
    in_seg = False
    start = 0
    for i, val in enumerate(col_has_fg):
        if val and not in_seg:
            start = i
            in_seg = True
        elif not val and in_seg:
            if i - start >= min_width:
                segs.append((start, i))
            in_seg = False
    if in_seg and len(col_has_fg) - start >= min_width:
        segs.append((start, len(col_has_fg)))
    merged = []
    for s, e in segs:
        if merged and s - merged[-1][1] < 8:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))
    return merged

def split_into_4_views(fg_body):
    col_counts = np.sum(fg_body, axis=0)
    col_has_fg = col_counts >= 6
    segs = find_column_segments(col_has_fg, min_width=75)
    while len(segs) < 4:
        widest_idx = int(np.argmax([e - s for s, e in segs]))
        s, e = segs[widest_idx]
        if e - s < 300:
            break
        m0 = s + int((e - s) * 0.28)
        m1 = s + int((e - s) * 0.72)
        cut = m0 + int(np.argmin(col_counts[m0:m1]))
        left_end = cut
        while left_end > s and col_counts[left_end - 1] < 6:
            left_end -= 1
        right_start = cut + 1
        while right_start < e and col_counts[right_start] < 6:
            right_start += 1
        segs = segs[:widest_idx] + [(s, max(s + 1, left_end)), (min(e - 1, right_start), e)] + segs[widest_idx + 1:]
    if len(segs) > 4:
        segs = sorted(sorted(segs, key=lambda s: s[1] - s[0], reverse=True)[:4], key=lambda s: s[0])
    return segs

def save_square_crop(img_arr, x0, x1, y0, y1, bg_rgb, out_path, size=1024, pad_ratio=0.09):
    crop = img_arr[y0:y1, x0:x1, :].copy()
    ch, cw = crop.shape[:2]
    if ch <= 0 or cw <= 0:
        return False

    max_dim = max(ch, cw)
    pad = int(round(max_dim * pad_ratio))
    side = max_dim + 2 * pad
    canvas = np.ones((side, side, 4), dtype=np.float32)
    canvas[:, :, 0] = bg_rgb[0]
    canvas[:, :, 1] = bg_rgb[1]
    canvas[:, :, 2] = bg_rgb[2]
    canvas[:, :, 3] = 1.0

    ox = (side - cw) // 2
    oy = (side - ch) // 2
    canvas[oy:oy + ch, ox:ox + cw, :] = crop

    bl_img = bpy.data.images.new(name="_tmp_crop", width=side, height=side, alpha=False)
    bl_img.pixels.foreach_set(canvas.ravel())
    bl_img.scale(size, size)
    bl_img.filepath_raw = out_path
    bl_img.file_format = "PNG"
    bl_img.save()
    bpy.data.images.remove(bl_img)
    return True

for sheet_path in SHEETS:
    name = os.path.basename(sheet_path).replace("_sheet.jpg", "")
    img = bpy.data.images.load(sheet_path)
    W, H = img.size
    arr = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((H, W, 4))
    bpy.data.images.remove(img)

    # Sample exact background cream color from clean margin near top-middle-right
    bg_rgb = np.median(arr[int(H*0.95):int(H*0.98), int(W*0.50):int(W*0.60), :3].reshape(-1, 3), axis=0)

    work = arr.copy()

    # 1. Cleanly erase bold dark charcoal title text in top-left (y >= 0.91*H, x < 0.45*W)
    title_y = int(H * 0.915)
    title_x = int(W * 0.45)
    title_region = work[title_y:H, 0:title_x, :3]
    is_dark_text = (
        (title_region[:, :, 0] < 0.45)
        & (title_region[:, :, 1] < 0.45)
        & (title_region[:, :, 2] < 0.45)
    )
    if np.any(is_dark_text):
        ys_t, xs_t = np.where(is_dark_text)
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                yy = np.clip(ys_t + dy, 0, title_region.shape[0] - 1)
                xx = np.clip(xs_t + dx, 0, title_region.shape[1] - 1)
                work[title_y + yy, xx, :3] = bg_rgb

    # 2. Find the horizontal whitespace gap between the top turnaround row and the bottom expression box!
    # Check rows between 0.36*H and 0.46*H across x in [0.05*W .. 0.55*W]
    band_y0 = int(H * 0.36)
    band_y1 = int(H * 0.46)
    band_diff = np.max(np.abs(work[band_y0:band_y1, int(W*0.05):int(W*0.55), :3] - bg_rgb[None, None, :]), axis=2)
    row_fg_counts = np.sum(band_diff > 0.05, axis=1)
    # Pick the cleanest empty row (minimum foreground pixels) as y_bot
    best_gap_offset = int(np.argmin(row_fg_counts))
    # Walk slightly up from the box border to find the center of the whitespace gap
    empty_rows = np.where(row_fg_counts <= 3)[0]
    if len(empty_rows) > 0:
        y_bot = band_y0 + int(np.median(empty_rows))
    else:
        y_bot = band_y0 + best_gap_offset

    # 3. Find the vertical whitespace gap between the 4th character (Back view) and the right-column circles!
    # Circles start around x = 0.78..0.86*W; find cleanest empty column in [0.74*W .. 0.85*W]
    col_band_x0 = int(W * 0.74)
    col_band_x1 = int(W * 0.855)
    # Check upper body area (excluding thin horizontal pointer lines which are only 2-3px tall!)
    col_diff = np.max(np.abs(work[y_bot+15:int(H*0.92), col_band_x0:col_band_x1, :3] - bg_rgb[None, None, :]), axis=2)
    col_fg_counts = np.sum(col_diff > 0.06, axis=0)
    # A clean gap between Back view and the circular callouts has <= 12 pixels (just the thin pointer line)
    gap_cols = np.where(col_fg_counts <= 14)[0]
    if len(gap_cols) > 0:
        # Take the leftmost clean column AFTER the back view (wait: rightmost gap before the circle!)
        # Actually take the median of the rightmost contiguous low-count run before the circle starts
        x_max = col_band_x0 + int(gap_cols[len(gap_cols) // 2])
    else:
        x_max = col_band_x0 + int(np.argmin(col_fg_counts))

    # Also erase any thin dark pointer line fragments near the right edge of x_max
    y_top = int(H * 0.96)
    sub = work[y_bot:y_top, 0:x_max, :3]
    diff = np.max(np.abs(sub - bg_rgb[None, None, :]), axis=2)
    fg = diff > 0.055
    fg_body = diff > 0.085
    fg_body[:20, :] = False

    segs = split_into_4_views(fg_body)
    widths = [e - s for s, e in segs]
    if len(segs) != 4 or min(widths) < 120 or max(widths) > 460:
        print(f"WARN {name}: {len(segs)} segs widths={widths} x_max={x_max} y_bot={y_bot}")

    view_names = ["front", "three_quarter", "side", "back"]
    comp_dir = os.path.join(OUT_DIR, name)
    os.makedirs(comp_dir, exist_ok=True)

    for idx, (sx0, sx1) in enumerate(segs):
        seg_fg = fg[:, sx0:sx1]
        row_has_fg = np.sum(seg_fg, axis=1) >= 4
        ys = np.where(row_has_fg)[0]
        if len(ys) == 0:
            continue
        sy0 = max(y_bot, y_bot + int(ys[0]) - 6)
        sy1 = min(y_top, y_bot + int(ys[-1]) + 8)
        cx0 = max(0, sx0 - 6)
        cx1 = min(x_max, sx1 + 6)
        out_file = os.path.join(comp_dir, f"{name}_{view_names[idx]}.png")
        save_square_crop(work, cx0, cx1, sy0, sy1, bg_rgb, out_file, size=1024, pad_ratio=0.09)

    print(f"OK {name}: y_bot={y_bot} x_max={x_max} widths={widths}")
