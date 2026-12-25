#!/usr/bin/env python3
"""
Generate dedicated Plan C 48x48 HD pixel-art poses (upscaled 3x nearest to 144x144)
for all 35 Digimon (eggs skipped):
  - *_atk.png   : forward-leaning lunge/roar pose + crisp energy charge spark (watch-app only)
  - *_latk.png  : left-facing flip of *_atk.png for Battle enemies (watch-app only)
  - *_hap.png   : bouncy joyful cheer pose + tiny golden sparkles (watch-app + watchface)
  - *_slp.png   : cozy curled/compressed sleep pose with soft moonlight tint + closed eyes (watch-app + watchface)

Operates strictly on the native 48x48 pixel grid, stripping and re-applying the exact
1px dark indigo-black outline (18, 16, 28, 255) so outlines stay razor sharp.
"""
import os
from PIL import Image

OUTLINE = (18, 16, 28, 255)
GOLD_HI = (255, 240, 120, 255)
GOLD_MD = (250, 195, 65, 255)
PINK_HI = (255, 170, 210, 255)
SLEEP_Z = (145, 200, 255, 255)
SLEEP_Z_DIM = (95, 145, 220, 255)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_SPRITES = os.path.join(ROOT, "watch-app", "assets", "trex3", "sprites")
WF_SPRITES = os.path.join(ROOT, "watchface", "assets", "trex3", "sprites")


def load_48(path):
    im = Image.open(path).convert("RGBA")
    return im.resize((48, 48), Image.NEAREST)


def save_144(im48, path):
    im144 = im48.resize((144, 144), Image.NEAREST)
    im144.save(path, optimize=True)


def is_outline_px(px):
    r, g, b, a = px
    return a >= 128 and abs(r - OUTLINE[0]) <= 12 and abs(g - OUTLINE[1]) <= 12 and abs(b - OUTLINE[2]) <= 12


def strip_exterior_outline(im48):
    """Remove exterior 1px dark outline pixels touching transparent space."""
    px = im48.load()
    out = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    opx = out.load()
    for y in range(48):
        for x in range(48):
            c = px[x, y]
            if c[3] < 128:
                continue
            if is_outline_px(c):
                touches_empty = False
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if nx < 0 or nx >= 48 or ny < 0 or ny >= 48 or px[nx, ny][3] < 128:
                        touches_empty = True
                        break
                if touches_empty:
                    continue
            opx[x, y] = c
    return out


def apply_outline(im48, color=OUTLINE):
    px = im48.load()
    out = im48.copy()
    opx = out.load()
    for y in range(48):
        for x in range(48):
            if px[x, y][3] >= 128:
                continue
            has_n = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 48 and 0 <= ny < 48 and px[nx, ny][3] >= 128:
                    has_n = True
                    break
            if has_n:
                opx[x, y] = color
    return out


def bbox_of(im48):
    px = im48.load()
    min_x, min_y, max_x, max_y = 48, 48, -1, -1
    for y in range(48):
        for x in range(48):
            if px[x, y][3] >= 128:
                if x < min_x: min_x = x
                if y < min_y: min_y = y
                if x > max_x: max_x = x
                if y > max_y: max_y = y
    if max_x < 0:
        return (0, 0, 47, 47)
    return (min_x, min_y, max_x, max_y)


def detect_accent_color(im48):
    """Pick a vivid charge-spark hue from the sprite itself (fallback warm gold)."""
    px = im48.load()
    best = None
    best_score = 0
    for y in range(48):
        for x in range(48):
            r, g, b, a = px[x, y]
            if a < 128:
                continue
            mx, mn = max(r, g, b), min(r, g, b)
            sat = mx - mn
            score = sat * 2 + mx
            if mx > 150 and sat > 60 and score > best_score:
                best_score = score
                best = (
                    min(255, int(r * 1.15 + 35)),
                    min(255, int(g * 1.15 + 35)),
                    min(255, int(b * 1.15 + 35)),
                    255,
                )
    return best or GOLD_HI


def make_atk(body0, raw0):
    """Forward-leaning lunge/attack pose + crisp charge spark on front side."""
    min_x, min_y, max_x, max_y = bbox_of(body0)
    h = max(1, max_y - min_y + 1)
    bpx = body0.load()
    dst = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    dpx = dst.load()

    # Lean upper body forward (right), keeping wide sprites un-flattened
    avail_right = max(0, 44 - max_x)
    max_lean = min(3.0, float(avail_right + 1))
    for y in range(min_y, max_y + 1):
        t = (max_y - y) / float(h)  # 0 at feet, 1 at top
        shift_x = int(round(t * max_lean)) - 1
        ny = y + 1 if y < max_y else max_y
        if ny >= 47:
            ny = 46
        for x in range(min_x, max_x + 1):
            c = bpx[x, y]
            if c[3] < 128:
                continue
            nx = max(1, min(45, x + shift_x))
            dpx[nx, ny] = c

    out = apply_outline(dst)
    opx = out.load()

    # Add crisp 3-point energy charge spark at front-upper right (snout/claw zone)
    spark_hi = detect_accent_color(raw0)
    spark_core = (255, 255, 240, 255)
    band_y0 = min_y + int(h * 0.15)
    band_y1 = min_y + int(h * 0.58)
    rmax = -1
    sy = (band_y0 + band_y1) // 2
    for y in range(band_y0, band_y1 + 1):
        for x in range(47, -1, -1):
            if opx[x, y][3] >= 128:
                if x > rmax:
                    rmax = x
                    sy = y
                break
    sx = min(45, max(35, rmax + 2))
    sy = max(4, min(42, sy))

    def put_px(x, y, col):
        if 0 <= x < 48 and 0 <= y < 48 and opx[x, y][3] < 128:
            opx[x, y] = col

    put_px(sx, sy, spark_core)
    put_px(sx + 1, sy, spark_hi)
    put_px(sx - 1, sy, spark_hi)
    put_px(sx, sy - 1, spark_hi)
    put_px(sx, sy + 1, spark_hi)
    put_px(sx + 1, sy - 2, spark_hi)
    put_px(sx + 1, sy + 2, spark_core)
    return out


def make_hap(body1):
    """Joyful bouncy cheer pose lifted off the ground + two tiny golden/pink sparkles."""
    min_x, min_y, max_x, max_y = bbox_of(body1)
    h = max(1, max_y - min_y + 1)
    cx = (min_x + max_x) / 2.0
    bpx = body1.load()
    dst = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    dpx = dst.load()

    new_h = max(6, int(round(h * 0.96)))
    lift = 3
    for ny in range(48):
        if ny < max(2, min_y - lift) or ny > min(44, max_y - lift):
            continue
        src_t = (ny - (min_y - lift)) / float(max(1, new_h - 1))
        sy = int(round(min_y + src_t * (h - 1)))
        if sy < min_y or sy > max_y:
            continue
        spread = 1.06 if src_t < 0.6 else 1.02
        for nx in range(2, 46):
            sx = int(round(cx + (nx - cx) / spread))
            if 0 <= sx < 48:
                c = bpx[sx, sy]
                if c[3] >= 128:
                    dpx[nx, ny] = (
                        min(255, c[0] + 10),
                        min(255, c[1] + 10),
                        min(255, c[2] + 6),
                        255,
                    )

    out = apply_outline(dst)
    opx = out.load()

    def clear_for_twinkle(tx, ty):
        for dx, dy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
            px, py = tx + dx, ty + dy
            if not (0 <= px < 48 and 0 <= py < 48) or opx[px, py][3] >= 128:
                return False
        return True

    def draw_twinkle(tx, ty, col):
        if not clear_for_twinkle(tx, ty):
            return False
        for dx, dy, c in (
            (0, 0, (255, 255, 240, 255)),
            (-1, 0, col), (1, 0, col),
            (0, -1, col), (0, 1, col),
        ):
            opx[tx + dx, ty + dy] = c
        return True

    # Search slightly above head corners so sparkles never clip horns/wings
    lx = max(3, min_x - 2)
    rx = min(44, max_x + 2)
    ty = max(2, min_y - 4)
    if not draw_twinkle(lx, ty + 2, PINK_HI):
        draw_twinkle(max(3, min_x + 2), max(2, ty - 1), PINK_HI)
    if not draw_twinkle(rx, ty, GOLD_HI):
        draw_twinkle(min(44, max_x - 1), max(2, ty - 1), GOLD_HI)
    if 0 <= rx - 3 < 48 and 0 <= ty + 5 < 48 and opx[rx - 3, ty + 5][3] < 128:
        opx[rx - 3, ty + 5] = GOLD_MD
    return out


def make_slp(body0):
    """Cozy curled/compressed sleeping pose tinted toward soft moonlight blue."""
    min_x, min_y, max_x, max_y = bbox_of(body0)
    h = max(1, max_y - min_y + 1)
    cx = (min_x + max_x) / 2.0
    bpx = body0.load()
    dst = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    dpx = dst.load()

    new_h = max(6, int(round(h * 0.78)))
    ground = min(45, max_y + 1)
    top = max(4, ground - new_h + 1)

    for ny in range(top, ground + 1):
        t = (ny - top) / float(max(1, ground - top))
        sy = int(round(min_y + t * (h - 1)))
        sy = max(min_y, min(max_y, sy))
        spread = 1.07
        for nx in range(2, 46):
            sx = int(round(cx + (nx - cx) / spread))
            if 0 <= sx < 48:
                c = bpx[sx, sy]
                if c[3] >= 128:
                    r = int(c[0] * 0.68 + 110 * 0.32)
                    g = int(c[1] * 0.68 + 125 * 0.32)
                    b = int(c[2] * 0.72 + 185 * 0.32)
                    dpx[nx, ny] = (r, g, b, 255)

    out = apply_outline(dst, color=(14, 16, 32, 255))
    opx = out.load()

    # Crisp diagonal 'z' (4x4) + tiny trailing dot above upper-right
    zx = min(41, max(32, max_x - 2))
    zy = max(3, top - 7)
    z_pts = [
        (0, 0, SLEEP_Z), (1, 0, SLEEP_Z), (2, 0, SLEEP_Z), (3, 0, SLEEP_Z),
        (2, 1, SLEEP_Z_DIM),
        (1, 2, SLEEP_Z_DIM),
        (0, 3, SLEEP_Z), (1, 3, SLEEP_Z), (2, 3, SLEEP_Z), (3, 3, SLEEP_Z),
    ]
    for dx, dy, col in z_pts:
        px, py = zx + dx, zy + dy
        if 0 <= px < 48 and 0 <= py < 48 and opx[px, py][3] < 128:
            opx[px, py] = col

    return out


def main():
    files = sorted(os.listdir(APP_SPRITES))
    species = []
    for f in files:
        if f.endswith("_0.png") and not f.endswith("_l0.png"):
            sid = f[:-6]
            if sid.startswith("egg_"):
                continue
            species.append(sid)

    count_app = 0
    count_wf = 0
    for sid in species:
        raw0 = load_48(os.path.join(APP_SPRITES, f"{sid}_0.png"))
        raw1 = load_48(os.path.join(APP_SPRITES, f"{sid}_1.png"))
        body0 = strip_exterior_outline(raw0)
        body1 = strip_exterior_outline(raw1)

        atk = make_atk(body0, raw0)
        latk = atk.transpose(Image.FLIP_LEFT_RIGHT)
        hap = make_hap(body1)
        slp = make_slp(body0)

        save_144(atk, os.path.join(APP_SPRITES, f"{sid}_atk.png"))
        save_144(latk, os.path.join(APP_SPRITES, f"{sid}_latk.png"))
        save_144(hap, os.path.join(APP_SPRITES, f"{sid}_hap.png"))
        save_144(slp, os.path.join(APP_SPRITES, f"{sid}_slp.png"))
        count_app += 4

        # Watchface gets _hap and _slp (no battles on watchface -> keeps package lean)
        save_144(hap, os.path.join(WF_SPRITES, f"{sid}_hap.png"))
        save_144(slp, os.path.join(WF_SPRITES, f"{sid}_slp.png"))
        count_wf += 2

    print(f"Generated poses for {len(species)} Digimon: app +{count_app} PNGs, watchface +{count_wf} PNGs")


if __name__ == "__main__":
    main()
