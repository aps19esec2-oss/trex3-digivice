#!/usr/bin/env python3
"""
Generate authentic brick-pattern Digital Monster handheld shell PNGs
for the Android Home Screen Widget (matching the original Bandai physical toy):
  - android-app/app/src/main/assets/widget/shell_v1.png  (Brick Red)
  - android-app/app/src/main/assets/widget/shell_v2.png  (Slate Blue-Gray)

Exact canvas: 760 x 440 RGBA (matches 4x2 widget aspect ratio cleanly)
LCD screen cutout inside recessed brown cage: x=96..468, y=82..358 (372 x 276)
3 right-side rubber button centers: x=654, y=94 (A), 220 (B), 346 (C), radius=40
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "android-app", "app", "src", "main", "assets", "widget")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 760, 440

PALETTES = {
    "v1": {
        "body": (152, 46, 42, 255),
        "body_hi": (192, 74, 66, 255),
        "body_dk": (106, 26, 24, 255),
        "groove": (76, 18, 18, 255),
        "groove_hi": (176, 70, 62, 255),
    },
    "v2": {
        "body": (92, 116, 138, 255),
        "body_hi": (128, 154, 178, 255),
        "body_dk": (56, 74, 92, 255),
        "groove": (38, 52, 66, 255),
        "groove_hi": (124, 148, 172, 255),
    },
}

CAGE = (86, 62, 52, 255)
CAGE_HI = (122, 92, 78, 255)
CAGE_DK = (50, 34, 28, 255)
CAGE_SH = (28, 18, 16, 255)
BTN_BASE = (74, 54, 46, 255)
BTN_HI = (118, 92, 80, 255)
BTN_DK = (42, 28, 24, 255)
BTN_RIM = (32, 20, 18, 255)


def draw_bevel_rect(d, box, radius, fill, hi, dk, width=4):
    x0, y0, x1, y1 = box
    d.rounded_rectangle(box, radius=radius, fill=fill)
    # Top/left subtle highlight
    d.line([(x0 + radius, y0 + 2), (x1 - radius, y0 + 2)], fill=hi, width=width)
    d.line([(x0 + 2, y0 + radius), (x0 + 2, y1 - radius)], fill=hi, width=width)
    # Bottom/right shadow
    d.line([(x0 + radius, y1 - 2), (x1 - radius, y1 - 2)], fill=dk, width=width)
    d.line([(x1 - 2, y0 + radius), (x1 - 2, y1 - radius)], fill=dk, width=width)


def make_shell(ver):
    p = PALETTES[ver]
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Bottom-right keyring lug with metallic hole (authentic Digivice shape!)
    lug = [(712, 346), (754, 366), (754, 412), (712, 424)]
    d.polygon(lug, fill=p["body_dk"], outline=p["groove"])
    d.ellipse([724, 376, 744, 396], fill=(0, 0, 0, 0), outline=p["groove"], width=3)

    # Drop shadow rim of main rectangular brick body
    d.rounded_rectangle([8, 12, 728, 434], radius=26, fill=(0, 0, 0, 120))

    # Main brick shell body
    body_box = [4, 4, 722, 428]
    d.rounded_rectangle(body_box, radius=26, fill=p["body"], outline=p["groove"], width=5)

    # Crisp 3D outer bevel highlights
    d.rounded_rectangle([10, 10, 716, 422], radius=22, outline=p["body_hi"], width=4)
    d.rounded_rectangle([13, 13, 713, 419], radius=20, outline=p["body"], width=2)
    # Inner bottom/right darkening bevel
    d.line([(28, 421), (696, 421)], fill=p["body_dk"], width=6)
    d.line([(715, 28), (715, 404)], fill=p["body_dk"], width=6)

    # Subtle embossed masonry brick lines across shell face (matching the original toy!)
    def groove_h(y, x0, x1):
        d.line([(x0, y), (x1, y)], fill=p["groove"], width=3)
        d.line([(x0, y + 3), (x1, y + 3)], fill=p["groove_hi"], width=2)

    def groove_v(x, y0, y1):
        d.line([(x, y0), (x, y1)], fill=p["groove"], width=3)
        d.line([(x + 3, y0), (x + 3, y1)], fill=p["groove_hi"], width=2)

    # Horizontal mortar lines
    groove_h(72, 16, 560)
    groove_h(168, 16, 86)
    groove_h(268, 16, 86)
    groove_h(364, 16, 560)
    groove_h(156, 514, 594)
    groove_h(284, 514, 594)
    # Vertical mortar lines (staggered brick pattern)
    groove_v(150, 14, 72)
    groove_v(320, 14, 72)
    groove_v(470, 14, 72)
    groove_v(220, 364, 418)
    groove_v(390, 364, 418)
    groove_v(530, 364, 418)
    groove_v(556, 72, 156)
    groove_v(572, 156, 284)
    groove_v(556, 284, 364)

    # Subtle embossed brick face plates inside some bricks
    for rbox in ([28, 86, 76, 158], [28, 182, 76, 258], [28, 282, 76, 354]):
        d.rounded_rectangle(rbox, radius=4, outline=p["groove"], width=2)

    # Top-right docking arrow mark above button A (authentic connector cue!)
    ax, ay = 650, 30
    d.line([(ax, ay - 8), (ax, ay + 14)], fill=p["groove"], width=4)
    d.line([(ax - 12, ay + 4), (ax, ay - 10), (ax + 12, ay + 4)], fill=p["groove"], width=4)

    # Side molding divider line between LCD zone and 3-button column
    d.line([(592, 16), (592, 418)], fill=p["groove"], width=4)
    d.line([(596, 16), (596, 418)], fill=p["body_hi"], width=2)

    # Raised dark-brown outer LCD cage/bezel (iconic brick Digivice frame!)
    cage_box = [78, 62, 496, 376]
    d.rounded_rectangle([82, 66, 502, 382], radius=14, fill=(0, 0, 0, 90))
    d.rounded_rectangle(cage_box, radius=14, fill=CAGE, outline=CAGE_SH, width=4)
    d.rounded_rectangle([83, 67, 491, 371], radius=11, outline=CAGE_HI, width=3)
    d.line([(92, 371), (484, 371)], fill=CAGE_DK, width=5)
    d.line([(491, 76), (491, 364)], fill=CAGE_DK, width=5)

    # Recessed LCD aperture (x=96..468, y=82..358 -> 372x276)
    d.rounded_rectangle([92, 78, 472, 362], radius=6, fill=CAGE_SH)
    d.rectangle([96, 82, 468, 358], fill=(14, 22, 38, 255))

    # Iconic right-side keyhole latch plate on LCD cage!
    latch_box = [476, 160, 558, 276]
    d.rounded_rectangle([480, 165, 563, 281], radius=10, fill=(0, 0, 0, 90))
    d.rounded_rectangle(latch_box, radius=10, fill=CAGE, outline=CAGE_SH, width=4)
    d.rounded_rectangle([481, 165, 553, 271], radius=7, outline=CAGE_HI, width=3)
    # Recessed keyhole slot inside latch plate
    d.ellipse([503, 186, 531, 214], fill=CAGE_DK, outline=CAGE_SH, width=2)
    d.polygon([(509, 208), (525, 208), (531, 248), (503, 248)], fill=CAGE_DK, outline=CAGE_SH)
    d.line([(509, 206), (525, 206)], fill=CAGE_DK, width=4)

    # 3 iconic vertical circular dark-brown rubber buttons (A, B, C)
    btn_centers = [(654, 96, "A"), (654, 218, "B"), (654, 340, "C")]
    for (cx, cy, _lbl) in btn_centers:
        # Outer recessed plastic socket
        d.ellipse([cx - 50, cy - 50, cx + 50, cy + 50], fill=p["groove"], outline=p["body_hi"], width=3)
        # Drop shadow inside socket
        d.ellipse([cx - 43, cy - 41, cx + 45, cy + 47], fill=BTN_RIM)
        # Shaded 3D rubber button cap
        d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill=BTN_BASE, outline=BTN_SHADE if False else BTN_DK, width=4)
        # Inner ring bevel
        d.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=BTN_BASE, outline=BTN_HI, width=2)
        # Top-left dome sheen
        d.arc([cx - 28, cy - 28, cx + 28, cy + 28], start=200, end=330, fill=(148, 120, 106, 255), width=4)
        # Bottom-right inner shade
        d.arc([cx - 28, cy - 28, cx + 28, cy + 28], start=20, end=150, fill=BTN_DK, width=4)

    # Tiny reset pinhole between Button B and Button C (authentic Bandai detail!)
    d.ellipse([616, 276, 632, 292], fill=p["groove"], outline=p["body_hi"], width=2)
    d.ellipse([620, 280, 628, 288], fill=(24, 14, 14, 255))

    # Tiny corner screws / rivets on shell
    for (sx, sy) in [(26, 26), (26, 404), (580, 26)]:
        d.ellipse([sx - 6, sy - 6, sx + 6, sy + 6], fill=p["groove"], outline=p["groove_hi"], width=1)

    path = os.path.join(OUT_DIR, f"shell_{ver}.png")
    im.save(path, optimize=True)
    print("Saved", path, im.size)


def main():
    make_shell("v1")
    make_shell("v2")


if __name__ == "__main__":
    main()
