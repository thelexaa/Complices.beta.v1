#!/usr/bin/env python3
"""Stamp a "BETA" band on the beta branch's icons (run once from the repo root, then `npm run assets`).

The originals are read from git (origin/main), so running it twice never stacks two bands.
Inputs: assets/icon-only.png (square icon), assets/icon-foreground.png (adaptive foreground, 66 % safe zone),
public/icon-192.png, icon-512.png, apple-touch-icon.png (web icons).
"""
import io
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'
AMBER, INK = (255, 181, 71, 255), (27, 22, 19, 255)


def original(path: str) -> Image.Image:
    data = subprocess.run(['git', 'show', f'origin/main:{path}'], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(data))


def band(img: Image.Image, top: float, height: float, left: float = 0.0, right: float = 1.0) -> Image.Image:
    img = img.convert('RGBA')
    w, h = img.size
    d = ImageDraw.Draw(img)
    box = (round(w * left), round(h * top), round(w * right), round(h * (top + height)))
    d.rounded_rectangle(box, radius=round(h * height * 0.22), fill=AMBER)
    font = ImageFont.truetype(FONT, round(h * height * 0.72))
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    d.text((cx, cy), 'BETA', font=font, fill=INK, anchor='mm')
    return img


def save(img: Image.Image, path: str, rgb: bool) -> None:
    (img.convert('RGB') if rgb else img).save(path, optimize=True)


def main() -> int:
    # Square icon: full-width band at the bottom.
    save(band(original('assets/icon-only.png'), 0.75, 0.15, 0.14, 0.86), 'assets/icon-only.png', True)
    # Adaptive foreground: the launcher crops to a circle of 66 % of the width, keep the band inside it.
    save(band(original('assets/icon-foreground.png'), 0.64, 0.12, 0.27, 0.73), 'assets/icon-foreground.png', False)
    for p in ('public/icon-192.png', 'public/icon-512.png', 'public/apple-touch-icon.png'):
        save(band(original(p), 0.75, 0.15, 0.14, 0.86), p, True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
