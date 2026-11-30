"""Render the Musicly icon set from icongen.py.

Needs: python3 + Pillow + Inkscape 1.x on PATH (or set INKSCAPE env var).

    python3 build/icon/render-icons.py

Writes:
    build/icons/{16,24,32,48,64,128,256,512,1024}.png
    build/icons/icon.ico              (16–256, multi-resolution)
    build/icons/icon.icns             (16–1024, PNG-compressed chunks)
    resources/icon.png                512
    resources/icon128.png             128
    resources/tray.png                32
    build/icon/preview.png            size ladder / contact sheet
"""
import os
import shutil
import struct
import subprocess
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
INK = os.environ.get("INKSCAPE") or shutil.which("inkscape") or "inkscape"

sys.path.insert(0, HERE)
import icongen  # noqa: E402

SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024]


def style_for(size):
    if size <= 24:
        return "micro"
    if size <= 48:
        return "mid"
    return "full"


def render_svg(svg_text, out_png, size):
    tmp = os.path.join(HERE, ".tmp-icon.svg")
    open(tmp, "w").write(svg_text)
    subprocess.run([INK, tmp, "--export-type=png", f"--export-filename={out_png}",
                    f"--export-width={size}", f"--export-height={size}"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(tmp)


def png_to_icns(paths, out):
    """Minimal ICNS writer: PNG payloads (icp4/icp5/icp6/ic07..ic10 + @2x)."""
    table = [
        (b"icp4", 16), (b"icp5", 32), (b"icp6", 64),
        (b"ic07", 128), (b"ic08", 256), (b"ic09", 512), (b"ic10", 1024),
        (b"ic11", 32), (b"ic12", 64), (b"ic13", 256), (b"ic14", 512),
    ]
    chunks = b""
    for tag, size in table:
        if size in paths:
            data = open(paths[size], "rb").read()
            chunks += tag + struct.pack(">I", len(data) + 8) + data
    body = b"icns" + struct.pack(">I", len(chunks) + 8) + chunks
    open(out, "wb").write(body)


def main():
    icons_dir = os.path.join(ROOT, "build", "icons")
    os.makedirs(icons_dir, exist_ok=True)

    pngs = {}
    for size in SIZES:
        out = os.path.join(icons_dir, f"{size}x{size}.png")
        render_svg(icongen.svg(style_for(size)), out, size)
        pngs[size] = out

    # electron-builder reads build/icons/<N>x<N>.png directly

    # windows .ico
    ico_sizes = [16, 24, 32, 48, 64, 128, 256]
    base = Image.open(pngs[256]).convert("RGBA")
    base.save(os.path.join(icons_dir, "icon.ico"),
              sizes=[(s, s) for s in ico_sizes], bitmap_format="bmp")
    # PyInstaller-friendly alias used by some packagers
    shutil.copyfile(os.path.join(icons_dir, "icon.ico"), os.path.join(icons_dir, "icon.ico.tmp"))
    os.replace(os.path.join(icons_dir, "icon.ico.tmp"), os.path.join(icons_dir, "icon.ico"))

    # macOS .icns
    png_to_icns(pngs, os.path.join(icons_dir, "icon.icns"))

    # runtime resources
    res = os.path.join(ROOT, "resources")
    os.makedirs(res, exist_ok=True)
    shutil.copyfile(pngs[512], os.path.join(res, "icon.png"))
    shutil.copyfile(pngs[128], os.path.join(res, "icon128.png"))
    shutil.copyfile(pngs[32], os.path.join(res, "tray.png"))

    # contact sheet — big mark, then the actual small sizes at 1:1 and 6x
    big = Image.open(pngs[256]).convert("RGBA")
    W, H = 1120, 520
    sheet = Image.new("RGBA", (W, H), (247, 248, 251, 255))
    d = ImageDraw.Draw(sheet)
    d.text((32, 26), "Musicly — redesigned app icon", fill=(22, 26, 34, 255))
    d.text((32, 44), "cobalt plate · Bilibili-pink corner light · optical size variants", fill=(110, 118, 132, 255))
    sheet.alpha_composite(big, (32, 84))
    x = 320
    for sz in (128, 64, 48):
        im = Image.open(pngs[sz]).convert("RGBA")
        sheet.alpha_composite(im, (x, 84))
        d.text((x, 84 + sz + 6), f"{sz}px", fill=(120, 126, 138, 255))
        x += sz + 28
    # light + dark rows of real pixels
    for row, bg in enumerate([(247, 248, 251, 255), (22, 24, 29, 255)]):
        y = 380 + row * 0
        band = Image.new("RGBA", (W - 64, 56), bg)
        sheet.alpha_composite(band, (32, 358 + row * 64))
        bx = 44
        for sz in (48, 32, 24, 16):
            im = Image.open(pngs[sz]).convert("RGBA")
            sheet.alpha_composite(im, (bx, 358 + row * 64 + (56 - sz) // 2))
            col = (120, 126, 138, 255) if row == 0 else (150, 156, 168, 255)
            d.text((bx + sz + 6, 358 + row * 64 + 22), f"{sz}", fill=col)
            bx += sz + 54
    sheet.save(os.path.join(HERE, "preview.png"))

    for sz in SIZES:
        im = Image.open(pngs[sz])
        assert im.size == (sz, sz), (sz, im.size)
    print("icons written:", icons_dir)


if __name__ == "__main__":
    main()
