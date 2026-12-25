#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
使用 Pillow 生成高分辨率抗锯齿安卓桌面图标（适配华为 HarmonyOS / Android 自适应图标），
覆盖 android/app/src/main/res/mipmap-* 下的默认 Capacitor 图标。
"""

import os
from PIL import Image, ImageDraw

RES_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "android", "app", "src", "main", "res")

MIPMAP_SIZES = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}


def draw_brand_canvas(size=512, transparent_bg=False, circle_mask=False, padding_ratio=0.0):
    s = 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    if not transparent_bg:
        # Smooth diagonal cobalt-indigo gradient background
        bg = Image.new("RGBA", (s, s), (66, 99, 235, 255))
        px = bg.load()
        for y in range(s):
            for x in range(s):
                t = (x + y) / (2.0 * s)
                r = int(76 * (1 - t) + 54 * t)
                g = int(110 * (1 - t) + 79 * t)
                b = int(245 * (1 - t) + 199 * t)
                px[x, y] = (r, g, b, 255)

        mask = Image.new("L", (s, s), 0)
        md = ImageDraw.Draw(mask)
        if circle_mask:
            md.ellipse([0, 0, s - 1, s - 1], fill=255)
        else:
            md.rounded_rectangle([0, 0, s - 1, s - 1], radius=112, fill=255)
        img.paste(bg, (0, 0), mask)
        draw = ImageDraw.Draw(img)

    # Scale inner artwork cleanly (adaptive foreground needs safe-zone inset)
    scale = 1.0 - 2.0 * padding_ratio
    ox = s * padding_ratio
    oy = s * padding_ratio

    def p(v):
        return ox + v * scale

    def py(v):
        return oy + v * scale

    def sc(v):
        return max(1, int(round(v * scale)))

    # White quiz card
    draw.rounded_rectangle([p(98), py(90), p(380), py(422)], radius=sc(34), fill=(255, 255, 255, 248))

    # Question lines
    draw.rounded_rectangle([p(142), py(148), p(286), py(170)], radius=sc(11), fill=(219, 228, 255, 255))
    draw.rounded_rectangle([p(142), py(198), p(336), py(216)], radius=sc(9), fill=(237, 242, 255, 255))
    draw.rounded_rectangle([p(142), py(238), p(306), py(256)], radius=sc(9), fill=(237, 242, 255, 255))
    draw.rounded_rectangle([p(142), py(294), p(252), py(316)], radius=sc(11), fill=(219, 228, 255, 255))

    # Emerald checkmark badge with white ring
    cx, cy, rad = p(348), py(348), 94 * scale
    draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(255, 255, 255, 255))
    irad = 78 * scale
    draw.ellipse([cx - irad, cy - irad, cx + irad, cy + irad], fill=(18, 184, 134, 255))

    # Thick crisp white checkmark
    pts = [(p(312), py(348)), (p(338), py(374)), (p(388), py(320))]
    draw.line(pts, fill=(255, 255, 255, 255), width=sc(22), joint="curve")
    r_cap = sc(10)
    for x, y in pts:
        draw.ellipse([x - r_cap, y - r_cap, x + r_cap, y + r_cap], fill=(255, 255, 255, 255))

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main():
    if not os.path.isdir(RES_DIR):
        raise FileNotFoundError(f"Android res directory not found: {RES_DIR}")

    for folder, (legacy_px, fg_px) in MIPMAP_SIZES.items():
        out_dir = os.path.join(RES_DIR, folder)
        os.makedirs(out_dir, exist_ok=True)

        draw_brand_canvas(legacy_px, transparent_bg=False, circle_mask=False, padding_ratio=0.0).save(
            os.path.join(out_dir, "ic_launcher.png")
        )
        draw_brand_canvas(legacy_px, transparent_bg=False, circle_mask=True, padding_ratio=0.04).save(
            os.path.join(out_dir, "ic_launcher_round.png")
        )
        draw_brand_canvas(fg_px, transparent_bg=True, circle_mask=False, padding_ratio=0.18).save(
            os.path.join(out_dir, "ic_launcher_foreground.png")
        )
        print(f"Generated icons in {folder}: legacy={legacy_px}px, fg={fg_px}px")

    # Set matching cobalt-indigo background color for adaptive icon
    bg_xml = os.path.join(RES_DIR, "values", "ic_launcher_background.xml")
    os.makedirs(os.path.dirname(bg_xml), exist_ok=True)
    with open(bg_xml, "w", encoding="utf-8") as f:
        f.write(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            '    <color name="ic_launcher_background">#4263EB</color>\n'
            "</resources>\n"
        )
    print("Updated ic_launcher_background.xml to #4263EB")


if __name__ == "__main__":
    main()
