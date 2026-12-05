"""Draw the Pot Drill home-screen icons into docs/icons/.

Run from the project folder:   python tools/make_icons.py
Needs Pillow (already installed on this machine). Only rerun if the icon
design changes; the PNGs it makes are committed.

The design: a red $5 chip seen from above, on the felt-green table colour.
Everything is drawn at 1024 px and shrunk, which smooths the edges.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "docs" / "icons"
S = 1024
FELT, FELT_EDGE = (0x21, 0x61, 0x4D), (0x14, 0x40, 0x34)
RED, RED_EDGE, WHITE = (0xC8, 0x35, 0x2B), (0x7A, 0x1E, 0x18), (0xF6, 0xF2, 0xF0)


def felt_background():
    """Radial gradient: lighter green in the middle, darker at the edges."""
    mask = Image.radial_gradient("L").resize((int(S * 1.5),) * 2).crop(
        (S // 4, S // 4, S // 4 + S, S // 4 + S))
    return Image.composite(Image.new("RGB", (S, S), FELT_EDGE), Image.new("RGB", (S, S), FELT), mask)


def chip(img, radius):
    d = ImageDraw.Draw(img)
    c = S / 2

    def circle(r, **kw):
        d.ellipse((c - r, c - r, c + r, c + r), **kw)

    circle(radius * 1.03, fill=(0, 0, 0, 90))                    # soft shadow ring
    circle(radius, fill=RED_EDGE)
    circle(radius * 0.97, fill=RED)
    for i in range(6):                                           # six white edge inserts
        a = i * 60
        d.pieslice((c - radius * 0.97, c - radius * 0.97, c + radius * 0.97, c + radius * 0.97),
                   a - 11, a + 11, fill=WHITE)
    circle(radius * 0.78, fill=RED)                              # cover the inner part of the inserts
    w = max(2, int(radius * 0.035))
    circle(radius * 0.66, outline=WHITE, width=w)                # inner ring
    circle(radius * 0.58, fill=RED_EDGE)
    circle(radius * 0.55, fill=RED)
    # Small dashes around the inner ring, like a real chip's printed edge.
    for i in range(24):
        a = math.radians(i * 15 + 7.5)
        r1, r2 = radius * 0.69, radius * 0.75
        d.line((c + r1 * math.cos(a), c + r1 * math.sin(a), c + r2 * math.cos(a), c + r2 * math.sin(a)),
               fill=WHITE, width=w)


def make(radius_frac):
    img = felt_background()
    chip(img, S * radius_frac)
    return img


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    full = make(0.36)           # iPhone and Android round the corners themselves
    safe = make(0.29)           # maskable: Android may crop to a circle, so keep the chip inside
    for name, img, size in [
        ("apple-touch-icon.png", full, 180),
        ("icon-192.png", full, 192),
        ("icon-512.png", full, 512),
        ("icon-maskable-512.png", safe, 512),
        ("favicon-32.png", make(0.46), 32),
    ]:
        img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
        print("wrote", OUT / name)


if __name__ == "__main__":
    main()
