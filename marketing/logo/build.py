"""GolfTrack-Wortmarke: Schriftzug als Pfade, das „o“ in „Golf“ ist der Golfball aus dem App-Icon.

Aufruf:  python build.py <font.ttf> <gewicht> <ausgabeordner>
Erzeugt SVGs (Wortmarke hell/dunkel, Lockup mit Icon hell/dunkel).
"""
import base64, math, random, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

HERE = Path(__file__).parent
ICON = HERE.parent.parent / "GolfTrackApp/Assets.xcassets/AppIcon.appiconset/AppIcon.png"

GREEN = "#2b5237"      # Icon-Hintergrund
BALL = "#e7eee5"       # Ball hell
SHADE = "#cfdecd"      # Ball Schatten / Dellen
GOLD = "#c0ab5e"       # Gold aus dem Icon
GOLD_DARK = "#a38c3e"  # Gold auf hellem Grund (mehr Kontrast)

# ---------------------------------------------------------------- Golfball
def ball_svg(cx, cy, r, uid):
    """Golfball wie im Icon: Schattensichel unten rechts, Dellen, Strichliste."""
    lx, ly, lr = cx - 0.10 * r, cy - 0.12 * r, 0.93 * r   # heller Teil
    out = [f'<defs><clipPath id="b{uid}"><circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}"/></clipPath>'
           f'<clipPath id="l{uid}"><circle cx="{lx:.2f}" cy="{ly:.2f}" r="{lr:.2f}"/></clipPath>'
           f'<mask id="s{uid}"><rect x="{cx-r:.2f}" y="{cy-r:.2f}" width="{2*r:.2f}" height="{2*r:.2f}" fill="#fff"/>'
           f'<circle cx="{lx:.2f}" cy="{ly:.2f}" r="{lr:.2f}" fill="#000"/></mask></defs>']
    out.append(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="{SHADE}"/>')
    out.append(f'<g clip-path="url(#b{uid})"><circle cx="{lx:.2f}" cy="{ly:.2f}" r="{lr:.2f}" fill="{BALL}"/></g>')

    # Dellen: Punkte auf der Kugel, orthografisch projiziert (Verkürzung zum Rand hin)
    dark, light = [], []
    rng = random.Random(7)
    rows = [(-0.22, 5), (0.04, 5), (0.30, 5), (0.55, 4), (0.78, 3)]
    for ri, (y, n) in enumerate(rows):
        w = math.sqrt(max(0.0, 1 - y * y))
        for i in range(n):
            t = (i + 0.5 * (ri % 2) + 0.15) / n
            x = (-0.95 + 1.9 * t) * w
            if x * x + y * y > 0.86:
                continue
            z = math.sqrt(max(0.0, 1 - x * x - y * y))
            nx, ny = x / max(1e-6, math.hypot(x, y)), y / max(1e-6, math.hypot(x, y))
            ang = math.degrees(math.atan2(ny, nx))
            rad = (0.10 + 0.012 * rng.random()) * r
            px, py = cx + x * r, cy + y * r
            e = f'<ellipse cx="{px:.2f}" cy="{py:.2f}" rx="{rad*max(z,0.35):.2f}" ry="{rad:.2f}" transform="rotate({ang:.1f} {px:.2f} {py:.2f})"/>'
            # Strichliste unten rechts freihalten
            if 0.12 < x < 0.9 and 0.0 < y < 0.85:
                continue
            dark.append(e); light.append(e)
    out.append(f'<g clip-path="url(#l{uid})" fill="{SHADE}"><g clip-path="url(#b{uid})">{"".join(dark)}</g></g>')
    out.append(f'<g mask="url(#s{uid})" fill="{BALL}"><g clip-path="url(#b{uid})">{"".join(light)}</g></g>')

    # Strichliste (drei Striche + Querstrich), wie im Icon
    sw = 0.095 * r
    def P(x, y): return f"{cx + x * r:.2f} {cy + y * r:.2f}"
    strokes = [((0.36, 0.38), (0.33, 0.74)), ((0.53, 0.27), (0.50, 0.64)), ((0.70, 0.12), (0.67, 0.53)),
               ((0.20, 0.70), (0.82, 0.14))]
    d = " ".join(f"M{P(*a)} L{P(*b)}" for a, b in strokes)
    out.append(f'<path d="{d}" stroke="{GREEN}" stroke-width="{sw:.2f}" stroke-linecap="round" fill="none"/>')
    return "".join(out)

# ---------------------------------------------------------------- Schrift
def load_font(path, wght):
    f = TTFont(path)
    if "fvar" in f:
        f = instantiateVariableFont(f, {"wght": wght})
    return f

def glyph(font, ch):
    gs = font.getGlyphSet()
    name = font.getBestCmap()[ord(ch)]
    return gs, name, gs[name].width

# fT-Ligatur in Schrift-Einheiten von Outfit (f-Stamm 121.5–253, T-Balken 581.75–703, T-Stamm 136.5 breit)
_TX = 330                       # Ursprung des T relativ zum f
_SEAM = 330                     # Farbwechsel: Ende des f-Bogens, ab hier ist der Balken das T
FT_LIGATURE = [
    # f: Stamm und Bogen bis zur Naht + Querstrich
    (f"M121.5 0 L121.5 520 Q121.5 703 304.5 703 L{_SEAM} 703 L{_SEAM} 581.75 L320 581.75 "
     f"Q253 581.75 253 520 L253 0 Z M10.25 368 L10.25 483 L395.5 483 L395.5 368 Z", 0),
    # T: ganzer Balken ab der Naht + Stamm
    (f"M{_SEAM} 703 L{_TX + 607} 703 L{_TX + 607} 581.75 L{_TX + 382.5} 581.75 L{_TX + 382.5} 0 "
     f"L{_TX + 246} 0 L{_TX + 246} 581.75 L{_SEAM} 581.75 Z", 1),
]
FT_ADVANCE = _TX + 629

def word_paths(font, text, size, x0, base, ball_at=None, tracking=0.0):
    """Liefert ([(pfad, zeichenindex)], ball_box, breite) in px."""
    upm = font["head"].unitsPerEm
    s = size / upm
    hmtx_kern = None
    x = x0
    items, ball = [], None
    skip = False
    for i, ch in enumerate(text):
        if skip:
            skip = False
            continue
        gs, name, adv = glyph(font, ch)
        if text[i:i + 2] == "fT":
            # Ligatur: der Bogen des f läuft als Querbalken ins T. Naht (Farbwechsel) an der linken Kante des T-Stamms.
            tf = f'transform="translate({x:.2f} {base:.2f}) scale({s:.5f} {-s:.5f})"'
            for d, idx in FT_LIGATURE:
                items.append((f'<path {tf} d="{d}"/>', i + idx))
            x += FT_ADVANCE * s + tracking * size
            skip = True
            continue
        if i == ball_at:
            bp = BoundsPen(gs); gs[name].draw(bp)
            xmin, ymin, xmax, ymax = bp.bounds
            ball = (x + xmin * s, base - ymax * s, x + xmax * s, base - ymin * s)
        else:
            pen = SVGPathPen(gs); gs[name].draw(pen)
            d = pen.getCommands()
            items.append((f'<path transform="translate({x:.2f} {base:.2f}) scale({s:.5f} {-s:.5f})" d="{d}"/>', i))
        x += adv * s + tracking * size
    return items, ball, x - x0 - tracking * size

def wordmark(font, size, x0, base, dark_bg, uid, colors=None):
    golf_col = BALL if dark_bg else GREEN
    track_col = GOLD if dark_bg else GOLD_DARK
    if colors:
        golf_col, track_col = colors
    items, box, width = word_paths(font, "GolfTrack", size, x0, base, ball_at=1, tracking=-0.01)
    g1 = "".join(p for p, i in items if i < 4)
    g2 = "".join(p for p, i in items if i >= 4)
    x1, y1, x2, y2 = box
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    R = max(x2 - x1, y2 - y1) / 2 * 1.04          # leichte Überhöhung wie bei runden Buchstaben
    disc = f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{R:.2f}" fill="{GREEN}"/>'
    stem = stem_width(font) * size
    inner = ball_svg(cx, cy, (R - 0.45 * stem) if not dark_bg else R, uid)
    svg = (f'<g fill="{golf_col}">{g1}</g>' + (disc if not dark_bg else "") + inner +
           f'<g fill="{track_col}">{g2}</g>')
    return svg, width

def stem_width(font):
    gs, name, _ = glyph(font, "l")
    bp = BoundsPen(gs); gs[name].draw(bp)
    return (bp.bounds[2] - bp.bounds[0]) / font["head"].unitsPerEm

def cap_height(font):
    gs, name, _ = glyph(font, "H")
    bp = BoundsPen(gs); gs[name].draw(bp)
    return bp.bounds[3] / font["head"].unitsPerEm

def build(font_path, wght, outdir):
    font = load_font(font_path, wght)
    outdir = Path(outdir); outdir.mkdir(parents=True, exist_ok=True)
    size = 200
    ch = cap_height(font) * size
    pad = 60
    icon_b64 = base64.b64encode(ICON.read_bytes()).decode()

    for dark in (False, True):
        bg = GREEN if dark else "#ffffff"
        tag = "dunkel" if dark else "hell"
        # Wortmarke allein
        svg, w = wordmark(font, size, pad, pad + ch, dark, f"w{tag}")
        W, H = w + 2 * pad, ch + 2 * pad + 0.25 * size
        (outdir / f"golftrack-wortmarke-{tag}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}">'
            f'<rect width="100%" height="100%" fill="{bg}"/>{svg}</svg>')
        # Lockup: Icon links, Schrift rechts
        ic = ch * 2.0
        gap = ch * 0.55
        top = pad
        base = top + ic / 2 + ch / 2
        svg, w = wordmark(font, size, pad + ic + gap, base, dark, f"l{tag}")
        W, H = pad + ic + gap + w + pad, ic + 2 * pad
        rr = ic * 0.2237
        icon = (f'<defs><clipPath id="ic"><rect x="{pad}" y="{top}" width="{ic:.2f}" height="{ic:.2f}" rx="{rr:.2f}"/></clipPath></defs>'
                f'<image href="data:image/png;base64,{icon_b64}" x="{pad}" y="{top}" width="{ic:.2f}" height="{ic:.2f}" clip-path="url(#ic)"/>')
        if dark:  # auf grünem Grund das Icon mit feinem Rand absetzen
            icon += f'<rect x="{pad}" y="{top}" width="{ic:.2f}" height="{ic:.2f}" rx="{rr:.2f}" fill="none" stroke="{BALL}" stroke-opacity=".18" stroke-width="2"/>'
        (outdir / f"golftrack-logo-{tag}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}">'
            f'<rect width="100%" height="100%" fill="{bg}"/>{icon}{svg}</svg>')

    # Website: transparent, eng zugeschnitten, in den Farben der Seite (cream / brass aus web/src/app/globals.css)
    top = 0.80 * size                       # Oberkante f/l/G mit etwas Luft
    svg, w = wordmark(font, size, 2, top, True, "web", colors=("#f2ede3", "#c9a035"))
    W, H = w + 4, top + 0.03 * size
    web = HERE.parent.parent / "web/public/golftrack-wortmarke.svg"
    web.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}">'
        f'<title>GolfTrack</title>{svg}</svg>')

if __name__ == "__main__":
    build(sys.argv[1], float(sys.argv[2]), sys.argv[3])
