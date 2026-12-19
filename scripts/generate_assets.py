#!/usr/bin/env python3
"""Generate crisp native 480x480 PNG assets for Amazfit T-Rex 3 Digivice & Watchface."""
import json
import math
import os
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SPRITES_JSON = ROOT / "scripts" / "sprites.json"
APP_ASSETS = ROOT / "watch-app" / "assets" / "trex3"
WF_ASSETS = ROOT / "watchface" / "assets" / "trex3"


def hex_to_rgba(h, alpha=255):
    if not h:
        return (0, 0, 0, 0)
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


def render_grid(grid, palette, scale=8, flip_x=False):
    h = len(grid)
    w = len(grid[0])
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y in range(h):
        row = grid[y]
        for x in range(w):
            ch = row[w - 1 - x] if flip_x else row[x]
            col = palette.get(ch)
            if col:
                px[x, y] = hex_to_rgba(col, 255)
    if scale > 1:
        img = img.resize((w * scale, h * scale), Image.NEAREST)
    return img


def render_aod_outline(grid, size=96, color=(136, 136, 136, 255)):
    """Create a 1px crisp silhouette outline on pure transparent canvas for low-OPR AOD."""
    h = len(grid)
    w = len(grid[0])
    occupied = [[grid[y][x] != "." for x in range(w)] for y in range(h)]
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = out.load()
    for y in range(h):
        for x in range(w):
            if not occupied[y][x]:
                continue
            is_edge = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or not occupied[ny][nx]:
                    is_edge = True
                    break
            if is_edge:
                px[x, y] = color
    scale = size // w
    # Keep AOD outline crisp and sparse (2px border at 96x96)
    out_img = out.resize((w * scale, h * scale), Image.NEAREST)
    # Thin slightly by keeping only outer 2px stroke inside the 6px scaled block
    mask = out_img.split()[3]
    eroded = mask.filter(ImageFilter.MinFilter(5))
    ring = ImageChops.subtract(mask, eroded)
    result = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    solid = Image.new("RGBA", (size, size), color)
    result.paste(solid, (0, 0), ring)
    return result


# Crisp 5x7 retro pixel font for watchface digital clock digits (0-9 and :)
PIXEL_FONT = {
    "0": [
        "01110",
        "10001",
        "10011",
        "10101",
        "11001",
        "10001",
        "01110",
    ],
    "1": [
        "00100",
        "01100",
        "00100",
        "00100",
        "00100",
        "00100",
        "01110",
    ],
    "2": [
        "01110",
        "10001",
        "00001",
        "00110",
        "01000",
        "10000",
        "11111",
    ],
    "3": [
        "11110",
        "00001",
        "00001",
        "01110",
        "00001",
        "00001",
        "11110",
    ],
    "4": [
        "00010",
        "00110",
        "01010",
        "10010",
        "11111",
        "00010",
        "00010",
    ],
    "5": [
        "11111",
        "10000",
        "11110",
        "00001",
        "00001",
        "10001",
        "01110",
    ],
    "6": [
        "01110",
        "10000",
        "11110",
        "10001",
        "10001",
        "10001",
        "01110",
    ],
    "7": [
        "11111",
        "00001",
        "00010",
        "00100",
        "01000",
        "01000",
        "01000",
    ],
    "8": [
        "01110",
        "10001",
        "10001",
        "01110",
        "10001",
        "10001",
        "01110",
    ],
    "9": [
        "01110",
        "10001",
        "10001",
        "01111",
        "00001",
        "00010",
        "01100",
    ],
    ":": [
        "00",
        "11",
        "11",
        "00",
        "11",
        "11",
        "00",
    ],
}


def render_digit(ch, cell=8, gap=1, color=(248, 250, 252, 255), accent=(56, 189, 248, 255), outline_only=False):
    grid = PIXEL_FONT[ch]
    rows = len(grid)
    cols = len(grid[0])
    w = cols * cell
    h = rows * cell
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                x0 = c * cell + gap
                y0 = r * cell + gap
                x1 = (c + 1) * cell - gap - 1
                y1 = (r + 1) * cell - gap - 1
                if outline_only:
                    # Slim hollow crisp >=2px stroke for low-OPR AOD
                    draw.rectangle([x0, y0, x1, y1], outline=color, width=2)
                else:
                    # DMC crisp segmented pixel block with subtle top highlight
                    draw.rectangle([x0, y0, x1, y1], fill=color)
                    if r < 2:
                        draw.rectangle([x0, y0, x1, y0 + 1], fill=accent)
    return img


def make_circular_bg(kind="app"):
    """480x480 RGBA circular mask: alpha=0 outside r>238, RGB565-safe pure black + tactical ticks."""
    size = 480
    cx = cy = 240
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Pure AMOLED black circle inside safe radius 238
    draw.ellipse([2, 2, 478, 478], fill=(0, 0, 0, 255))

    # RGB565-safe neutral grays (R === G === B)
    ring_outer = (42, 42, 42, 255)   # #2A2A2A
    ring_inner = (24, 24, 24, 255)   # #181818
    tick_dim = (64, 64, 64, 255)     # #404040
    tick_bright = (110, 110, 110, 255)  # #6E6E6E

    if kind == "app":
        draw.ellipse([6, 6, 474, 474], outline=ring_outer, width=3)
        draw.ellipse([14, 14, 466, 466], outline=ring_inner, width=1)
        # Subtle recessed tactical arena frame around central Digimon stage
        draw.rounded_rectangle([88, 144, 392, 324], radius=24, fill=(12, 12, 12, 255), outline=(42, 42, 42, 255), width=2)
        # Corner pixel brackets inside stage
        for bx, by, sx, sy in ((102, 158, 1, 1), (378, 158, -1, 1), (102, 310, 1, -1), (378, 310, -1, -1)):
            draw.line([bx, by, bx + sx * 14, by], fill=(0, 180, 216, 255), width=2)
            draw.line([bx, by, bx, by + sy * 14], fill=(0, 180, 216, 255), width=2)
        # Floor pixel horizon line
        draw.line([112, 294, 368, 294], fill=(32, 32, 32, 255), width=2)
        # Outer compass ticks every 15 deg
        for deg in range(0, 360, 15):
            rad = math.radians(deg)
            r0 = 224 if deg % 90 == 0 else 228
            r1 = 236
            col = tick_bright if deg % 90 == 0 else tick_dim
            draw.line(
                [cx + math.cos(rad) * r0, cy + math.sin(rad) * r0, cx + math.cos(rad) * r1, cy + math.sin(rad) * r1],
                fill=col,
                width=2 if deg % 90 == 0 else 1,
            )

    elif kind == "battle":
        draw.ellipse([6, 6, 474, 474], outline=ring_outer, width=3)
        draw.rounded_rectangle([46, 134, 434, 298], radius=20, fill=(10, 10, 10, 255), outline=(56, 56, 56, 255), width=2)
        # Battle ground line & VS center mark
        draw.line([62, 266, 418, 266], fill=(48, 48, 48, 255), width=2)
        draw.line([240, 146, 240, 286], fill=(28, 28, 28, 255), width=1)
        for deg in range(0, 360, 30):
            rad = math.radians(deg)
            draw.line(
                [cx + math.cos(rad) * 228, cy + math.sin(rad) * 228, cx + math.cos(rad) * 236, cy + math.sin(rad) * 236],
                fill=(90, 42, 42, 255),
                width=2,
            )

    elif kind == "wf":
        draw.ellipse([6, 6, 474, 474], outline=ring_outer, width=3)
        # Wide recessed pixel stage in middle so Digimon can walk left/right freely
        draw.rounded_rectangle([84, 160, 396, 322], radius=26, fill=(10, 10, 10, 255), outline=(42, 42, 42, 255), width=2)
        draw.line([104, 300, 376, 300], fill=(34, 34, 34, 255), width=2)
        # Subtle tactical arc tracks for left (steps) & right (battery)
        draw.arc([16, 16, 464, 464], start=132, end=228, fill=(32, 32, 32, 255), width=8)
        draw.arc([16, 16, 464, 464], start=-48, end=48, fill=(32, 32, 32, 255), width=8)
        # Degree ticks top & bottom
        for deg in range(0, 360, 6):
            # Skip side arc zones
            if (130 <= deg <= 230) or (deg <= 50) or (deg >= 310):
                continue
            rad = math.radians(deg)
            r0 = 224 if deg % 30 == 0 else 230
            draw.line(
                [cx + math.cos(rad) * r0, cy + math.sin(rad) * r0, cx + math.cos(rad) * 236, cy + math.sin(rad) * 236],
                fill=tick_bright if deg % 30 == 0 else tick_dim,
                width=2 if deg % 30 == 0 else 1,
            )

    # Guarantee exact circular alpha cutout
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.ellipse([2, 2, 478, 478], fill=255)
    r, g, b, a = img.split()
    final_a = ImageChops.multiply(a, mask)
    img.putalpha(final_a)
    return img


def make_app_icon(pyrorex_img):
    """192x192 crisp Watch App icon."""
    size = 192
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([4, 4, 188, 188], fill=(12, 16, 24, 255), outline=(255, 122, 24, 255), width=6)
    draw.ellipse([16, 16, 176, 176], outline=(56, 189, 248, 255), width=2)
    sprite = pyrorex_img.resize((128, 128), Image.NEAREST)
    img.paste(sprite, (32, 34), sprite)
    return img


def make_wf_icon(bg_wf, pyrorex_img, clock_digits):
    """324x324 Watchface preview icon showing 10:09 realistic layout."""
    canvas = bg_wf.copy()
    draw = ImageDraw.Draw(canvas)
    # Draw sample cyan step arc & emerald battery arc
    draw.arc([16, 16, 464, 464], start=152, end=228, fill=(0, 229, 255, 255), width=8)
    draw.arc([16, 16, 464, 464], start=-38, end=48, fill=(74, 222, 128, 255), width=8)

    # Compose 10:09
    chars = ["1", "0", ":", "0", "9"]
    spacing = 4
    total_w = sum(clock_digits[c].width for c in chars) + spacing * (len(chars) - 1)
    x = (480 - total_w) // 2
    for c in chars:
        d = clock_digits[c]
        canvas.paste(d, (x, 58), d)
        x += d.width + spacing

    # Center pet
    sprite = pyrorex_img.resize((128, 128), Image.NEAREST)
    canvas.paste(sprite, (176, 164), sprite)

    # Preview biometric indicator bars (no empty box)
    draw.rounded_rectangle([144, 356, 336, 388], radius=14, fill=(20, 24, 32, 255), outline=(56, 189, 248, 255), width=2)
    # Mini cyan step pips + green battery pips + red heart dot
    for i in range(4):
        draw.rectangle([162 + i * 14, 367, 171 + i * 14, 377], fill=(0, 229, 255, 255))
    draw.ellipse([236, 366, 248, 378], fill=(244, 63, 94, 255))
    for i in range(4):
        draw.rectangle([264 + i * 14, 367, 273 + i * 14, 377], fill=(74, 222, 128, 255))
    return canvas.resize((324, 324), Image.LANCZOS)


def compute_aod_opr(clock_aod, worst_sprite):
    """Composite worst-case 88:88 + date + largest AOD sprite inside 480x480 circle and compute OPR%."""
    canvas = Image.new("RGBA", (480, 480), (0, 0, 0, 255))
    chars = ["8", "8", ":", "8", "8"]
    spacing = 4
    total_w = sum(clock_aod[c].width for c in chars) + spacing * (len(chars) - 1)
    x = (480 - total_w) // 2
    for c in chars:
        d = clock_aod[c]
        canvas.paste(d, (x, 58), d)
        x += d.width + spacing
    canvas.paste(worst_sprite, (192, 178), worst_sprite)

    # Count lit pixels inside circle r <= 240
    px = canvas.load()
    lit = 0
    total = 0
    for y in range(480):
        for x in range(480):
            if (x - 240) ** 2 + (y - 240) ** 2 <= 240 ** 2:
                total += 1
                r, g, b, _ = px[x, y]
                if r > 12 or g > 12 or b > 12:
                    lit += 1
    return (lit / total) * 100.0


def make_stage_bg(bg_id):
    """300x176 crisp DMC Color stage backdrop rendered inside central arena frame."""
    w, h = 300, 176
    img = Image.new("RGBA", (w, h), (10, 12, 18, 255))
    draw = ImageDraw.Draw(img)

    if bg_id == "grasslands":
        # Sky + pixel clouds + green hills + floor
        draw.rectangle([0, 0, w, 126], fill=(20, 62, 112, 255))
        draw.rectangle([0, 88, w, 126], fill=(32, 92, 140, 255))
        draw.ellipse([26, 20, 82, 42], fill=(210, 236, 255, 190))
        draw.ellipse([198, 28, 266, 52], fill=(210, 236, 255, 180))
        draw.ellipse([-30, 96, 170, 180], fill=(26, 108, 62, 255))
        draw.ellipse([120, 104, 330, 186], fill=(20, 88, 52, 255))
        draw.rectangle([0, 134, w, h], fill=(18, 72, 42, 255))
        draw.line([0, 134, w, 134], fill=(74, 222, 128, 255), width=2)
    elif bg_id == "desert":
        draw.rectangle([0, 0, w, 126], fill=(92, 44, 24, 255))
        draw.rectangle([0, 76, w, 126], fill=(142, 68, 26, 255))
        draw.ellipse([214, 18, 256, 60], fill=(250, 204, 21, 255))
        draw.polygon([(0, 134), (72, 92), (160, 134)], fill=(168, 98, 42, 255))
        draw.polygon([(115, 134), (210, 86), (300, 134)], fill=(140, 76, 30, 255))
        draw.rectangle([0, 134, w, h], fill=(120, 66, 28, 255))
        draw.line([0, 134, w, 134], fill=(253, 186, 116, 255), width=2)
    elif bg_id == "office":
        draw.rectangle([0, 0, w, h], fill=(18, 24, 34, 255))
        for wx in range(20, 280, 68):
            draw.rectangle([wx, 18, wx + 44, 88], fill=(12, 34, 56, 255), outline=(56, 72, 94, 255), width=2)
        draw.rectangle([0, 132, w, h], fill=(28, 34, 46, 255))
        draw.line([0, 132, w, 132], fill=(100, 116, 139, 255), width=2)
    elif bg_id == "grid":
        draw.rectangle([0, 0, w, h], fill=(6, 18, 14, 255))
        for gx in range(0, w, 20):
            draw.line([gx, 0, gx, h], fill=(16, 84, 56, 255), width=1)
        for gy in range(0, h, 20):
            draw.line([0, gy, w, gy], fill=(16, 84, 56, 255), width=1)
        draw.line([0, 136, w, 136], fill=(74, 222, 128, 255), width=2)
    elif bg_id == "dmc_logo":
        draw.rectangle([0, 0, w, h], fill=(16, 20, 42, 255))
        draw.rectangle([10, 10, w - 10, h - 10], outline=(56, 189, 248, 255), width=2)
        draw.line([0, 136, w, 136], fill=(250, 204, 21, 255), width=2)
        for i in range(0, w, 30):
            draw.line([i, 136, i + 12, h], fill=(37, 99, 235, 255), width=2)
    elif bg_id == "box_art":
        draw.rectangle([0, 0, w, h], fill=(44, 14, 14, 255))
        for r in range(20, 180, 22):
            draw.ellipse([150 - r, 88 - r, 150 + r, 88 + r], outline=(180, 48, 24, 180), width=2)
        draw.rectangle([0, 136, w, h], fill=(28, 12, 16, 255))
        draw.line([0, 136, w, 136], fill=(255, 122, 24, 255), width=2)
    elif bg_id == "anniv_25":
        draw.rectangle([0, 0, w, h], fill=(22, 16, 38, 255))
        draw.rectangle([8, 8, w - 8, h - 8], outline=(250, 204, 21, 255), width=3)
        for sx, sy in ((36, 28), (92, 48), (242, 32), (264, 72), (56, 86)):
            draw.rectangle([sx, sy, sx + 4, sy + 4], fill=(253, 224, 71, 255))
        draw.line([0, 136, w, 136], fill=(192, 132, 252, 255), width=2)

    return img


def main():
    with open(SPRITES_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)
    palette = data["palette"]
    sprites = data["sprites"]
    icons = data["icons"]

    # Clean output directories
    for d in (APP_ASSETS, WF_ASSETS):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)

    for sub in ("sprites", "sprites_sm", "icons", "bgs"):
        (APP_ASSETS / sub).mkdir(parents=True, exist_ok=True)
    for sub in ("sprites", "aod", "icons", "clock", "clock_aod"):
        (WF_ASSETS / sub).mkdir(parents=True, exist_ok=True)

    # Generate all 37 DMC Ver.1 & Ver.2 sprites (35 Digimon + 2 Eggs)
    largest_aod = None
    largest_aod_lit = -1
    for sp_id, frames in sprites.items():
        img0 = render_grid(frames[0], palette, scale=8)
        img1 = render_grid(frames[1], palette, scale=8)
        img0.save(APP_ASSETS / "sprites" / f"{sp_id}_0.png")
        img1.save(APP_ASSETS / "sprites" / f"{sp_id}_1.png")
        img0.save(WF_ASSETS / "sprites" / f"{sp_id}_0.png")
        img1.save(WF_ASSETS / "sprites" / f"{sp_id}_1.png")

        # Battle 80x80 sprites (+ flipped enemy sprite)
        sm0 = render_grid(frames[0], palette, scale=5)
        sm1 = render_grid(frames[1], palette, scale=5)
        sml0 = render_grid(frames[0], palette, scale=5, flip_x=True)
        sml1 = render_grid(frames[1], palette, scale=5, flip_x=True)
        sm0.save(APP_ASSETS / "sprites_sm" / f"{sp_id}_0.png")
        sm1.save(APP_ASSETS / "sprites_sm" / f"{sp_id}_1.png")
        sml0.save(APP_ASSETS / "sprites_sm" / f"{sp_id}_l0.png")
        sml1.save(APP_ASSETS / "sprites_sm" / f"{sp_id}_l1.png")

        # Watchface AOD outline 96x96
        aod = render_aod_outline(frames[0], size=96, color=(158, 158, 158, 255))
        aod.save(WF_ASSETS / "aod" / f"{sp_id}.png")
        lit_count = sum(1 for p in aod.getdata() if p[3] > 0)
        if lit_count > largest_aod_lit:
            largest_aod_lit = lit_count
            largest_aod = aod

    # Generate UI icons
    for name, grid in icons.items():
        ic48 = render_grid(grid, palette, scale=3)
        ic48.save(APP_ASSETS / "icons" / f"{name}.png")
        if name in ("heart_on", "heart_off", "poop", "sick", "zzz", "freeze", "alert", "crown"):
            ic32 = render_grid(grid, palette, scale=2)
            ic32.save(APP_ASSETS / "icons" / f"{name}_sm.png")
            ic32.save(WF_ASSETS / "icons" / f"{name}_sm.png")

    # Generate 7 unlockable DMC stage backdrops
    for bg_id in ("grasslands", "desert", "office", "grid", "dmc_logo", "box_art", "anniv_25"):
        make_stage_bg(bg_id).save(APP_ASSETS / "bgs" / f"{bg_id}.png")

    # Generate circular AMOLED backgrounds
    bg_app = make_circular_bg("app")
    bg_battle = make_circular_bg("battle")
    bg_wf = make_circular_bg("wf")
    bg_app.save(APP_ASSETS / "bg_app.png")
    bg_battle.save(APP_ASSETS / "bg_battle.png")
    bg_wf.save(WF_ASSETS / "bg_wf.png")

    # Verify transparency outside circular mask
    for label, img in (("bg_app", bg_app), ("bg_battle", bg_battle), ("bg_wf", bg_wf)):
        assert img.getpixel((0, 0))[3] == 0, f"{label} corner (0,0) must be transparent!"
        assert img.getpixel((479, 479))[3] == 0, f"{label} corner (479,479) must be transparent!"
        assert img.getpixel((240, 240))[3] == 255, f"{label} center must be opaque!"

    # Generate Watchface digital pixel clock (normal + low-OPR AOD)
    clock_norm = {}
    clock_aod = {}
    for ch in "0123456789:":
        fname = "colon.png" if ch == ":" else f"{ch}.png"
        dn = render_digit(ch, cell=8, gap=1, color=(248, 250, 252, 255), accent=(56, 189, 248, 255), outline_only=False)
        da = render_digit(ch, cell=8, gap=1, color=(190, 190, 190, 255), accent=(190, 190, 190, 255), outline_only=True)
        dn.save(WF_ASSETS / "clock" / fname)
        da.save(WF_ASSETS / "clock_aod" / fname)
        clock_norm[ch] = dn
        clock_aod[ch] = da

    # Verify AOD OPR <= 10.0%
    opr = compute_aod_opr(clock_aod, largest_aod)
    print(f"AOD worst-case OPR (88:88 + largest outline sprite): {opr:.2f}%")
    if opr > 10.0:
        raise RuntimeError(f"AOD OPR {opr:.2f}% exceeds 10.0% budget!")

    # Icons (iconic DMC Ver.1 Greymon mascot!)
    mascot_img = render_grid(sprites["greymon"][0], palette, scale=8)
    make_app_icon(mascot_img).save(APP_ASSETS / "icon.png")
    make_wf_icon(bg_wf, mascot_img, clock_norm).save(WF_ASSETS / "icon.png")

    app_count = sum(1 for _ in APP_ASSETS.rglob("*.png"))
    wf_count = sum(1 for _ in WF_ASSETS.rglob("*.png"))
    print(f"Generated {app_count} PNGs in watch-app/assets/trex3/ and {wf_count} PNGs in watchface/assets/trex3/")


if __name__ == "__main__":
    main()
