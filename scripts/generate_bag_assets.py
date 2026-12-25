#!/usr/bin/env python3
"""
Generate crisp 48x48 pixel-art punching bag sprites (3x nearest -> 144x144)
matching the v2.0.12-v2.0.15 dark indigo-black outline style:
  - watch-app/assets/trex3/icons/bag_idle.png
  - watch-app/assets/trex3/icons/bag_hit.png
  - watch-app/assets/trex3/icons/bag_burst.png
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "watch-app", "assets", "trex3", "icons")

OUTLINE = (18, 16, 28, 255)
CHAIN = (156, 175, 200, 255)
CHAIN_DK = (82, 96, 120, 255)
RED_HI = (242, 92, 84, 255)
RED_MD = (196, 46, 52, 255)
RED_DK = (128, 26, 36, 255)
STRIPE = (242, 240, 232, 255)
STRIPE_DK = (188, 186, 178, 255)
BASE_HI = (108, 118, 138, 255)
BASE_MD = (64, 72, 90, 255)
BASE_DK = (36, 42, 56, 255)
SPARK_W = (255, 255, 242, 255)
SPARK_Y = (255, 224, 92, 255)
SPARK_O = (252, 138, 48, 255)
STUFFING = (244, 232, 206, 255)
STUFF_DK = (206, 186, 148, 255)


def apply_outline(im48):
    px = im48.load()
    out = im48.copy()
    opx = out.load()
    for y in range(48):
        for x in range(48):
            if px[x, y][3] >= 128:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 48 and 0 <= ny < 48 and px[nx, ny][3] >= 128:
                    opx[x, y] = OUTLINE
                    break
    return out


def save_144(im48, name):
    os.makedirs(OUT_DIR, exist_ok=True)
    im144 = im48.resize((144, 144), Image.NEAREST)
    path = os.path.join(OUT_DIR, name)
    im144.save(path, optimize=True)
    print("Saved", path, im144.size)


def make_idle():
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    px = im.load()

    # Ceiling bracket + chains (top y=1..9)
    for x in range(18, 30):
        px[x, 1] = CHAIN_DK
        px[x, 2] = CHAIN
    for y in range(3, 10):
        px[20, y] = CHAIN if y % 2 == 0 else CHAIN_DK
        px[27, y] = CHAIN if y % 2 == 1 else CHAIN_DK
    # Top cap ring
    for x in range(17, 31):
        px[x, 10] = BASE_HI if x < 24 else BASE_MD
        px[x, 11] = BASE_MD if x < 26 else BASE_DK

    # Cylindrical leather punching bag (y=12..36, x=15..32)
    for y in range(12, 37):
        inset = 1 if (y == 12 or y == 36) else 0
        for x in range(15 + inset, 33 - inset):
            is_stripe = y in (19, 20, 21, 28, 29)
            if is_stripe:
                px[x, y] = STRIPE if x < 25 else STRIPE_DK
            else:
                if x < 19:
                    px[x, y] = RED_HI
                elif x < 27:
                    px[x, y] = RED_MD
                else:
                    px[x, y] = RED_DK
        # Subtle vertical specular highlight
        if not (y in (19, 20, 21, 28, 29)) and 13 <= y <= 35:
            px[17, y] = (255, 146, 134, 255)
        # Stitching line at bottom seam
        if y == 35 and (y % 2 == 1):
            for x in range(17, 31, 3):
                px[x, y] = STRIPE_DK

    # Bottom cap & heavy stand pole/base (y=37..44)
    for x in range(18, 30):
        px[x, 37] = BASE_MD
    for y in range(38, 41):
        px[22, y] = BASE_HI
        px[23, y] = BASE_MD
        px[24, y] = BASE_MD
        px[25, y] = BASE_DK
    for x in range(14, 34):
        px[x, 41] = BASE_HI if x < 24 else BASE_MD
        px[x, 42] = BASE_MD if x < 28 else BASE_DK
    for x in range(16, 32):
        px[x, 43] = BASE_DK

    return apply_outline(im)


def make_hit():
    """Recoiling, dented punching bag leaning right with kinetic shock arcs."""
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    px = im.load()

    # Bracket fixed, chains slanted right
    for x in range(16, 28):
        px[x, 1] = CHAIN_DK
        px[x, 2] = CHAIN
    for y in range(3, 10):
        sh = int(round((y - 2) * 0.8))
        px[18 + sh, y] = CHAIN if y % 2 == 0 else CHAIN_DK
        px[25 + sh, y] = CHAIN if y % 2 == 1 else CHAIN_DK

    # Bag sheared right + concave dent on left face around y=20..28
    for y in range(10, 37):
        t = (36 - y) / 26.0
        sh = int(round(t * 7.0)) - 1
        dent = 0
        if 18 <= y <= 29:
            dist = abs(y - 23.5)
            dent = max(0, int(round(4.5 - dist * 0.75)))
        if y <= 11:
            for x in range(15, 29):
                nx = min(44, x + sh)
                px[nx, y] = BASE_HI if x < 22 else BASE_MD
            continue
        inset = 1 if (y == 12 or y == 36) else 0
        for x in range(15 + inset + dent, 33 - inset):
            nx = min(44, x + sh)
            is_stripe = y in (19, 20, 21, 28, 29)
            if is_stripe:
                px[nx, y] = STRIPE if x < 25 else STRIPE_DK
            else:
                if x < 20 + dent // 2:
                    px[nx, y] = RED_HI
                elif x < 27:
                    px[nx, y] = RED_MD
                else:
                    px[nx, y] = RED_DK

    # Base planted firmly slightly right
    for y in range(37, 41):
        px[20, y] = BASE_HI
        px[21, y] = BASE_MD
        px[22, y] = BASE_MD
        px[23, y] = BASE_DK
    for x in range(13, 33):
        px[x, 41] = BASE_HI if x < 23 else BASE_MD
        px[x, 42] = BASE_MD if x < 27 else BASE_DK

    out = apply_outline(im)
    opx = out.load()

    # Crisp impact flash lines on left dent zone (no heavy outline)
    for (x, y, c) in [
        (8, 17, SPARK_Y), (9, 18, SPARK_W), (10, 19, SPARK_W),
        (5, 23, SPARK_O), (6, 23, SPARK_Y), (7, 23, SPARK_W), (8, 23, SPARK_W),
        (8, 29, SPARK_Y), (9, 28, SPARK_W), (10, 27, SPARK_W),
        (39, 14, SPARK_W), (40, 13, SPARK_Y),
        (41, 21, SPARK_W), (42, 21, SPARK_Y),
        (40, 29, SPARK_W), (41, 30, SPARK_Y),
    ]:
        if 0 <= x < 48 and 0 <= y < 48:
            opx[x, y] = c
    return out


def make_burst():
    """Explosive punching-bag shatter burst with jagged leather scraps, fluffy clouds & starburst!"""
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Bold outer orange starburst spikes
    rays = [
        [(24, 24), (24, 1), (30, 14)],
        [(24, 24), (44, 5), (34, 19)],
        [(24, 24), (46, 24), (34, 29)],
        [(24, 24), (42, 42), (30, 33)],
        [(24, 24), (22, 46), (18, 33)],
        [(24, 24), (5, 41), (14, 29)],
        [(24, 24), (2, 22), (14, 17)],
        [(24, 24), (7, 6), (18, 13)],
    ]
    for poly in rays:
        d.polygon(poly, fill=SPARK_O)

    # Jagged yellow core
    inner_rays = [
        [(24, 24), (24, 7), (28, 17)],
        [(24, 24), (38, 11), (31, 21)],
        [(24, 24), (41, 24), (31, 27)],
        [(24, 24), (37, 36), (28, 29)],
        [(24, 24), (23, 39), (20, 29)],
        [(24, 24), (11, 35), (18, 27)],
        [(24, 24), (8, 22), (18, 20)],
        [(24, 24), (12, 12), (20, 18)],
    ]
    for poly in inner_rays:
        d.polygon(poly, fill=SPARK_Y)
    d.ellipse([12, 12, 36, 36], fill=SPARK_Y)
    # White hot center star
    d.ellipse([17, 17, 31, 31], fill=SPARK_W)

    # Jagged flying leather scraps (polygons, not flat rectangles)
    d.polygon([(5, 11), (12, 8), (15, 13), (10, 16), (7, 14)], fill=RED_HI)
    d.polygon([(10, 16), (15, 13), (14, 17)], fill=RED_DK)
    d.polygon([(33, 8), (41, 7), (43, 12), (37, 15), (34, 12)], fill=RED_MD)
    d.polygon([(37, 15), (43, 12), (42, 15)], fill=RED_DK)
    d.polygon([(4, 29), (11, 27), (13, 32), (8, 36), (5, 33)], fill=RED_HI)
    d.polygon([(33, 30), (40, 28), (43, 33), (38, 37), (34, 34)], fill=RED_MD)
    d.polygon([(19, 4), (27, 5), (26, 9), (20, 8)], fill=STRIPE)
    d.polygon([(19, 38), (28, 37), (29, 42), (18, 41)], fill=BASE_HI)

    # Fluffy round stuffing / smoke clouds radiating from blast
    for (cx, cy, rad) in [(13, 19, 3), (35, 19, 3), (14, 29, 3), (33, 28, 3)]:
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=STUFFING)
        d.arc([cx - rad, cy - rad, cx + rad, cy + rad], start=10, end=155, fill=STUFF_DK)

    # Small broken top chain stub
    px = im.load()
    for x in range(19, 25):
        px[x, 1] = CHAIN
    px[20, 2] = CHAIN_DK

    out = apply_outline(im)
    opx = out.load()
    # Crisp outer flying sparks
    for (x, y, c) in [
        (3, 14, SPARK_W), (44, 15, SPARK_W), (45, 36, SPARK_Y), (4, 37, SPARK_Y),
        (14, 3, SPARK_Y), (35, 3, SPARK_W), (12, 43, SPARK_W), (35, 43, SPARK_Y),
    ]:
        if opx[x, y][3] < 128:
            opx[x, y] = c
    return out


def main():
    save_144(make_idle(), "bag_idle.png")
    save_144(make_hit(), "bag_hit.png")
    save_144(make_burst(), "bag_burst.png")


if __name__ == "__main__":
    main()
