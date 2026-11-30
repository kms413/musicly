"""Musicly app icon — parametric SVG generator.

Palette   : Fluent cobalt gradient + Bilibili-pink corner glow.
Mark      : eighth note, 'sail' flag, optical variants for small sizes.
Renderer  : plain SVG paths and gradients only (no filters, no masks),
            so Inkscape / rsvg / Chromium all produce identical output.

    python3 icongen.py --style full --out icon.svg
"""
import argparse

S = 1024
PLATE_MARGIN = 40
PLATE_RADIUS = 226


def rounded_rect(x0, y0, w, h, r):
    x1, y1 = x0 + w, y0 + h
    k = 0.5523 * r
    return (f"M{x0+r},{y0} L{x1-r},{y0} C{x1-r+k:.1f},{y0} {x1},{y0+r-k:.1f} {x1},{y0+r} "
            f"L{x1},{y1-r} C{x1},{y1-r+k:.1f} {x1-r+k:.1f},{y1} {x1-r},{y1} "
            f"L{x0+r},{y1} C{x0+r-k:.1f},{y1} {x0},{y1-r+k:.1f} {x0},{y1-r} "
            f"L{x0},{y0+r} C{x0},{y0+r-k:.1f} {x0+r-k:.1f},{y0} {x0+r},{y0} Z")


PLATE = rounded_rect(PLATE_MARGIN, PLATE_MARGIN,
                     2 * (S // 2 - PLATE_MARGIN), 2 * (S // 2 - PLATE_MARGIN), PLATE_RADIUS)

# ---------------------------------------------------------------- palette
PALETTE = dict(
    # cobalt body, light from the top-left, Bilibili pink in the lower-right corner
    body=[(0.00, "#6BCBFF"), (0.30, "#2E90E6"), (0.62, "#155F9F"), (1.00, "#07294C")],
    pink=("#FF6E9C", 0.42, (980, 1010), 720),
    sky=("#E4F7FF", 0.24, (120, -80), 820),
)

# ---------------------------------------------------------------- glyph
def sail_flag(sx0, sx1, top, sweep, drop, thick):
    """Note flag: a tapered sail, tip curling back toward the stem."""
    tipx, tipy = sx1 + sweep * 0.72, top + drop
    return (f"M {sx0},{top+44} "
            f"C {sx0},{top+15} {sx0+20},{top} {sx0+52},{top} "
            f"L {sx1},{top} "
            f"C {sx1+sweep*0.85:.1f},{top+drop*0.02:.1f} "
            f"{sx1+sweep*1.06:.1f},{top+drop*0.55:.1f} {tipx:.1f},{tipy:.1f} "
            f"C {sx1+sweep*0.62:.1f},{top+drop*0.62:.1f} "
            f"{sx1+sweep*0.46:.1f},{top+thick*1.35:.1f} {sx1},{top+thick} "
            f"L {sx1},{top+thick+260} L {sx0},{top+thick+260} Z")


def glyph(sw, rx, ry, rot, stem, sweep, drop, thick, flag, target):
    sx0, sx1 = rx * 0.5, rx * 0.5 + sw
    top, bot = -stem, ry * 0.58
    body = f'<rect x="{sx0}" y="{top}" width="{sw}" height="{bot-top}" fill="url(#glyph)"/>'
    if flag:
        body += f'<path fill="url(#glyph)" d="{sail_flag(sx0, sx1, top, sweep, drop, thick)}"/>'
    body += f'<ellipse cx="0" cy="0" rx="{rx}" ry="{ry}" transform="rotate({rot})" fill="url(#glyph)"/>'

    x_min, x_max = -rx * 1.03, (sx1 + sweep * 1.06) if flag else sx1 * 1.02
    y_min, y_max = top - 4, ry * 1.08
    bw, bh = x_max - x_min, y_max - y_min
    k = target / bh
    tx = S / 2 - (x_min + bw / 2) * k
    ty = S / 2 - (y_min + bh / 2) * k + 2
    return f'<g transform="translate({tx:.2f},{ty:.2f}) scale({k:.4f})">{body}</g>'


STYLES = {
    # 16px: quarter note — nothing to lose at that size
    "micro": dict(sw=104, rx=178, ry=138, rot=-18, stem=420,
                  sweep=0, drop=0, thick=0, flag=False, target=600),
    # 24–48px: bold eighth note
    "mid": dict(sw=84, rx=160, ry=126, rot=-20, stem=448,
                sweep=152, drop=232, thick=152, flag=True, target=590),
    # 64px+: full mark
    "full": dict(sw=64, rx=140, ry=110, rot=-20, stem=470,
                 sweep=190, drop=280, thick=102, flag=True, target=570),
}


def defs():
    body = "".join(f'<stop offset="{o:.2f}" stop-color="{c}"/>' for o, c in PALETTE["body"])
    wc, wo, (wx, wy), wr = PALETTE["pink"]
    cc, co, (cx, cy), cr = PALETTE["sky"]
    return f"""<defs>
  <linearGradient id="plate" gradientUnits="userSpaceOnUse" x1="128" y1="16" x2="900" y2="1012">
    {body}
  </linearGradient>
  <radialGradient id="pink" gradientUnits="userSpaceOnUse" cx="{wx}" cy="{wy}" r="{wr}">
    <stop offset="0" stop-color="{wc}" stop-opacity="{wo}"/>
    <stop offset="0.5" stop-color="{wc}" stop-opacity="{wo*0.32:.2f}"/>
    <stop offset="1" stop-color="{wc}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="{cr}">
    <stop offset="0" stop-color="{cc}" stop-opacity="{co}"/>
    <stop offset="0.5" stop-color="{cc}" stop-opacity="{co*0.30:.2f}"/>
    <stop offset="1" stop-color="{cc}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="shade" gradientUnits="userSpaceOnUse" x1="512" y1="652" x2="512" y2="1024">
    <stop offset="0" stop-color="#00101F" stop-opacity="0"/>
    <stop offset="1" stop-color="#00101F" stop-opacity="0.24"/>
  </linearGradient>
  <linearGradient id="glyph" gradientUnits="userSpaceOnUse" x1="330" y1="230" x2="670" y2="900">
    <stop offset="0" stop-color="#FFFFFF"/>
    <stop offset="0.68" stop-color="#F7FBFF"/>
    <stop offset="1" stop-color="#DEEDFF"/>
  </linearGradient>
  <linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="512" y1="40" x2="512" y2="740">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.52"/>
    <stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.09"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.02"/>
  </linearGradient>
  <linearGradient id="rimPink" gradientUnits="userSpaceOnUse" x1="1010" y1="1010" x2="660" y2="660">
    <stop offset="0" stop-color="#FF8FB6" stop-opacity="0.75"/>
    <stop offset="0.55" stop-color="#FF8FB6" stop-opacity="0.22"/>
    <stop offset="1" stop-color="#FF8FB6" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="rimSky" gradientUnits="userSpaceOnUse" x1="40" y1="40" x2="360" y2="360">
    <stop offset="0" stop-color="#E8FBFF" stop-opacity="0.85"/>
    <stop offset="0.6" stop-color="#E8FBFF" stop-opacity="0.20"/>
    <stop offset="1" stop-color="#E8FBFF" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="clip"><path d="{PLATE}"/></clipPath>
</defs>"""


def plate():
    return f"""
  <g clip-path="url(#clip)">
    <rect width="{S}" height="{S}" fill="url(#plate)"/>
    <rect width="{S}" height="{S}" fill="url(#pink)"/>
    <rect width="{S}" height="{S}" fill="url(#sky)"/>
    <rect width="{S}" height="{S}" fill="url(#shade)"/>
    <path d="{PLATE}" fill="none" stroke="url(#rim)" stroke-width="9"/>
    <path d="{PLATE}" fill="none" stroke="url(#rimPink)" stroke-width="14"/>
    <path d="{PLATE}" fill="none" stroke="url(#rimSky)" stroke-width="12"/>
  </g>"""


def svg(style="full"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" '
            f'viewBox="0 0 {S} {S}">{defs()}{plate()}{glyph(**STYLES[style])}</svg>')


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--style", default="full", choices=sorted(STYLES))
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    open(args.out, "w").write(svg(args.style))
    print(args.out)
