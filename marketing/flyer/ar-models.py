#!/usr/bin/env python3
"""GolfTrack – Werbemittel als AR-Modelle in echter Größe.

Baut aus den Druck-Texturen (20 px/cm) für jedes Werbemittel
  - USDZ  für iPhone/iPad (AR Quick Look, ARKit)  und
  - GLB   für Android (Google Scene Viewer, ARCore).
Ohne Blender und ohne Zusatzpakete: Die Geometrie ist einfach genug, um sie
direkt zu schreiben – USD als Text (.usda), mit /usr/bin/usdzip gepackt.

Werbemittel:
  saeule-golf 60×200, saeule-minigolf 60×180, saeule-lernen 50×155,
  saeule-neon 60×180, saeule-abenteuer 60×180  – elliptische Wellpappsäulen
  (Linsenquerschnitt wie ellipse-column-3d.py, θ = 0,9 rad, 4 mm Pappe)
  bauzaunplane 340×173 an einem mobilen Bauzaun 3,5×2,0 m mit Betonfüßen,
  vorne Abschlag-, hinten Range-Motiv.

Vorher die Texturen erzeugen:
  node ellipse-column.mjs && node ellipse-column-themes.mjs && node fence-banner.mjs
Aufruf:   python3 ar-models.py [--only=saeule-neon]
Ausgabe:  out/ar/<id>.usdz, out/ar/<id>.glb, out/ar/<id>.png (Vorschau via usdrecord)

Maßstab: 1 Einheit = 1 m, Y oben, Vorderseite zeigt nach +Z. Der Ursprung
liegt in der Mitte der Standfläche, damit das Modell auf dem Boden steht.
"""
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out", "ar")
COL_TEX = os.path.join(HERE, "out", "ellipsensaeule", "tex")
FENCE_TEX = os.path.join(HERE, "out", "bauzaun", "tex")
ONLY = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--only=")), "")
THETA = 0.9
SEG = 48
PAPER = 0.004
MAX_TEX = 4096

# ---------------------------------------------------------------- Geometrie


class Mesh:
    """Dreiecksnetz mit eigenen Eckpunkten je Fläche (harte Kanten erlaubt)."""

    def __init__(self, name, material):
        self.name, self.material = name, material
        self.p, self.n, self.uv, self.idx = [], [], [], []

    def quad(self, a, b, c, d, n=None, uvs=((0, 0), (1, 0), (1, 1), (0, 1)), normals=None):
        """Viereck a-b-c-d gegen den Uhrzeigersinn von außen gesehen."""
        base = len(self.p)
        if normals is None:
            normals = [n] * 4
        for pt, nn, t in zip((a, b, c, d), normals, uvs):
            self.p.append(pt)
            self.n.append(nn)
            self.uv.append(t)
        self.idx += [base, base + 1, base + 2, base, base + 2, base + 3]

    def box(self, x0, y0, z0, x1, y1, z1):
        P = lambda x, y, z: (x, y, z)  # noqa: E731
        self.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), (0, 0, 1))
        self.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), (0, 0, -1))
        self.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), (1, 0, 0))
        self.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), (-1, 0, 0))
        self.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), (0, 1, 0))
        self.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), (0, -1, 0))


def column(motif, w_cm, h_cm):
    """Zwei gewölbte Druckflächen, innen Kraftpapier, oben/unten schmale Kanten."""
    L, H = w_cm / 100, h_cm / 100
    R = L / (2 * THETA)
    c0 = R * math.cos(THETA)
    front, back = Mesh("Vorne", f"{motif}_vorne"), Mesh("Hinten", f"{motif}_hinten")
    kraft = Mesh("Pappe", "kraft")

    def ring(side, r):
        # side=+1: Vorderseite (wölbt nach +Z), -1: Rückseite. u läuft für den
        # jeweiligen Betrachter von links nach rechts.
        pts = []
        for i in range(SEG + 1):
            u = i / SEG
            phi = -THETA + 2 * THETA * u
            x = r * math.sin(phi) * side
            z = side * (r * math.cos(phi) - c0)
            nrm = (math.sin(phi) * side, 0.0, math.cos(phi) * side)
            pts.append((x, z, nrm, u))
        return pts

    for side, mesh in ((1, front), (-1, back)):
        outer, inner = ring(side, R), ring(side, R - PAPER)
        for (xa, za, na, ua), (xb, zb, nb, ub) in zip(outer, outer[1:]):
            mesh.quad((xa, 0, za), (xb, 0, zb), (xb, H, zb), (xa, H, za),
                      uvs=((ua, 0), (ub, 0), (ub, 1), (ua, 1)), normals=[na, nb, nb, na])
        for (xa, za, na, _), (xb, zb, nb, _) in zip(inner, inner[1:]):
            ia, ib = tuple(-c for c in na), tuple(-c for c in nb)
            kraft.quad((xb, 0, zb), (xa, 0, za), (xa, H, za), (xb, H, zb), normals=[ib, ia, ia, ib])
        for (xa, za, _, _), (xb, zb, _, _), (xc, zc, _, _), (xd, zd, _, _) in zip(outer, outer[1:], inner[1:], inner):
            kraft.quad((xa, H, za), (xb, H, zb), (xc, H, zc), (xd, H, zd), (0, 1, 0))
            kraft.quad((xd, 0, zd), (xc, 0, zc), (xb, 0, zb), (xa, 0, za), (0, -1, 0))
    tex = {f"{motif}_vorne": os.path.join(COL_TEX, f"{motif}-vorne.png"),
           f"{motif}_hinten": os.path.join(COL_TEX, f"{motif}-hinten.png")}
    return [front, back, kraft], tex


def fence_banner():
    """Mobiler Bauzaun 3,5×2,0 m auf zwei Betonfüßen, Plane mittig, beidseitig bedruckt."""
    PW, PH = 3.40, 1.73
    foot_h = 0.15
    frame_bottom, frame_top = foot_h + 0.02, foot_h + 2.0
    half = 1.75
    tube = 0.04
    yb = (frame_bottom + frame_top) / 2 - PH / 2
    t = 0.0012
    front, back = Mesh("PlaneVorne", "plane_vorne"), Mesh("PlaneHinten", "plane_hinten")
    zf, zb = 0.03 + t, 0.03 - t  # Plane hängt vor dem Gitter (Abschlagseite)
    front.quad((-PW / 2, yb, zf), (PW / 2, yb, zf), (PW / 2, yb + PH, zf), (-PW / 2, yb + PH, zf), (0, 0, 1))
    back.quad((PW / 2, yb, zb), (-PW / 2, yb, zb), (-PW / 2, yb + PH, zb), (PW / 2, yb + PH, zb), (0, 0, -1))
    steel = Mesh("Rahmen", "stahl")
    for x in (-half, half - tube):
        steel.box(x, frame_bottom, -tube / 2, x + tube, frame_top, tube / 2)
    for y in (frame_bottom, frame_top - tube):
        steel.box(-half, y, -tube / 2, half, y + tube, tube / 2)
    # Gitter: senkrechte Drähte alle 10 cm, waagrechte alle 25 cm (4 mm)
    d = 0.004
    x = -half + 0.1
    while x < half - 0.05:
        steel.box(x - d / 2, frame_bottom, -d / 2, x + d / 2, frame_top, d / 2)
        x += 0.1
    y = frame_bottom + 0.25
    while y < frame_top - 0.1:
        steel.box(-half, y - d / 2, -d / 2, half, y + d / 2, d / 2)
        y += 0.25
    # Kabelbinder/Ösen-Andeutung: kleine dunkle Klötzchen an den Ösen der Plane
    ties = Mesh("Binder", "binder")
    for i in range(7):
        xx = -PW / 2 + 0.06 + i * (PW - 0.12) / 6
        for yy in (yb + PH - 0.06, yb + 0.06):
            ties.box(xx - 0.008, yy - 0.012, -0.004, xx + 0.008, yy + 0.012, zf + 0.004)
    concrete = Mesh("Fuesse", "beton")
    for x in (-half, half):
        concrete.box(x - 0.36, 0, -0.1, x + 0.36, foot_h, 0.1)
    tex = {"plane_vorne": os.path.join(FENCE_TEX, "abschlag.png"),
           "plane_hinten": os.path.join(FENCE_TEX, "range.png")}
    return [front, back, steel, ties, concrete], tex


PLAIN = {"kraft": (0.55, 0.40, 0.25), "stahl": (0.62, 0.64, 0.66), "beton": (0.58, 0.57, 0.55), "binder": (0.08, 0.08, 0.08)}
ROUGH = {"kraft": 0.9, "stahl": 0.45, "beton": 0.95, "binder": 0.6}
METAL = {"stahl": 0.8}

MODELS = {
    "saeule-golf": ("GolfTrack Werbesäule Golf", lambda: column("golf", 60, 200)),
    "saeule-minigolf": ("GolfTrack Werbesäule Minigolf", lambda: column("minigolf", 60, 180)),
    "saeule-lernen": ("GolfTrack Werbesäule Golf lernen", lambda: column("lernen", 50, 155)),
    "saeule-neon": ("GolfTrack Werbesäule Schwarzlicht", lambda: column("neon", 60, 180)),
    "saeule-abenteuer": ("GolfTrack Werbesäule Abenteuer", lambda: column("abenteuer", 60, 180)),
    "bauzaunplane": ("GolfTrack Bauzaunplane", fence_banner),
}

# ---------------------------------------------------------------- Texturen


def jpeg(src, dst):
    """PNG → JPEG (sRGB), längste Seite höchstens MAX_TEX."""
    w, h = (int(v) for v in subprocess.check_output(
        ["sips", "-g", "pixelWidth", "-g", "pixelHeight", src], text=True).split()[-3::2])
    args = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", "82"]
    if max(w, h) > MAX_TEX:
        args += ["-Z", str(MAX_TEX)]
    subprocess.check_call(args + [src, "--out", dst], stdout=subprocess.DEVNULL)

# ---------------------------------------------------------------- USD


def f3(v):
    return "(" + ", ".join(f"{c:.5f}" for c in v) + ")"


def usda(title, meshes, textures):
    lines = ['#usda 1.0', '(', '    defaultPrim = "Werbemittel"', '    metersPerUnit = 1', '    upAxis = "Y"',
             f'    doc = "{title} – golftrack.app"', ')', '',
             'def Xform "Werbemittel" (', '    kind = "component"', ')', '{']
    for m in meshes:
        lines += [f'    def Mesh "{m.name}" (', '        prepend apiSchemas = ["MaterialBindingAPI"]', '    )', '    {',
                  f'        rel material:binding = </Werbemittel/Materialien/{m.material}>',
                  '        uniform token subdivisionScheme = "none"',
                  '        uniform bool doubleSided = 0',
                  f'        int[] faceVertexCounts = [{", ".join(["3"] * (len(m.idx) // 3))}]',
                  f'        int[] faceVertexIndices = [{", ".join(map(str, m.idx))}]',
                  f'        point3f[] points = [{", ".join(f3(p) for p in m.p)}]',
                  f'        normal3f[] normals = [{", ".join(f3(n) for n in m.n)}] (',
                  '            interpolation = "vertex"', '        )',
                  f'        texCoord2f[] primvars:st = [{", ".join(f"({u:.5f}, {v:.5f})" for u, v in m.uv)}] (',
                  '            interpolation = "vertex"', '        )']
        xs, ys, zs = zip(*m.p)
        lines += [f'        float3[] extent = [{f3((min(xs), min(ys), min(zs)))}, {f3((max(xs), max(ys), max(zs)))}]', '    }']
    lines += ['    def Scope "Materialien"', '    {']
    for name in sorted({m.material for m in meshes}):
        lines += [f'        def Material "{name}"', '        {',
                  f'            token outputs:surface.connect = </Werbemittel/Materialien/{name}/Oberflaeche.outputs:surface>',
                  '            def Shader "Oberflaeche"', '            {',
                  '                uniform token info:id = "UsdPreviewSurface"',
                  f'                float inputs:roughness = {ROUGH.get(name, 0.62)}',
                  f'                float inputs:metallic = {METAL.get(name, 0.0)}',
                  '                token outputs:surface']
        if name in textures:
            lines += [f'                color3f inputs:diffuseColor.connect = </Werbemittel/Materialien/{name}/Bild.outputs:rgb>',
                      '            }',
                      '            def Shader "UV"', '            {',
                      '                uniform token info:id = "UsdPrimvarReader_float2"',
                      '                string inputs:varname = "st"', '                float2 outputs:result', '            }',
                      '            def Shader "Bild"', '            {',
                      '                uniform token info:id = "UsdUVTexture"',
                      f'                asset inputs:file = @{name}.jpg@',
                      '                token inputs:sourceColorSpace = "sRGB"',
                      '                token inputs:wrapS = "clamp"', '                token inputs:wrapT = "clamp"',
                      f'                float2 inputs:st.connect = </Werbemittel/Materialien/{name}/UV.outputs:result>',
                      '                float3 outputs:rgb', '            }']
        else:
            lines += [f'                color3f inputs:diffuseColor = {f3(PLAIN[name])}', '            }']
        lines += ['        }']
    lines += ['    }', '}', '']
    return "\n".join(lines)

# ---------------------------------------------------------------- glTF (GLB)


def glb(title, meshes, textures, jpgs, path):
    blob = bytearray()
    views, accessors = [], []

    def add_view(data, target=None):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **({"target": target} if target else {})})
        blob.extend(data)
        return len(views) - 1

    def add_acc(values, comp, typ, fmt, target, minmax=False):
        data = b"".join(struct.pack(fmt, *v) if isinstance(v, tuple) else struct.pack(fmt, v) for v in values)
        acc = {"bufferView": add_view(data, target), "componentType": comp, "count": len(values), "type": typ}
        if minmax:
            acc["min"] = [min(v[i] for v in values) for i in range(3)]
            acc["max"] = [max(v[i] for v in values) for i in range(3)]
        accessors.append(acc)
        return len(accessors) - 1

    names = sorted({m.material for m in meshes})
    images, gl_textures, materials = [], [], []
    for name in names:
        pbr = {"metallicFactor": METAL.get(name, 0.0), "roughnessFactor": ROUGH.get(name, 0.62)}
        if name in textures:
            with open(jpgs[name], "rb") as fh:
                images.append({"bufferView": add_view(fh.read()), "mimeType": "image/jpeg"})
            gl_textures.append({"source": len(images) - 1, "sampler": 0})
            pbr["baseColorTexture"] = {"index": len(gl_textures) - 1}
        else:
            r, g, b = PLAIN[name]
            # glTF erwartet lineare Werte, die Farben oben sind sRGB
            pbr["baseColorFactor"] = [((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)] + [1.0]
        materials.append({"name": name, "pbrMetallicRoughness": pbr, "doubleSided": False})

    gl_meshes = []
    for m in meshes:
        prim = {
            "attributes": {
                "POSITION": add_acc(m.p, 5126, "VEC3", "<3f", 34962, True),
                "NORMAL": add_acc(m.n, 5126, "VEC3", "<3f", 34962),
                "TEXCOORD_0": add_acc([(u, 1 - v) for u, v in m.uv], 5126, "VEC2", "<2f", 34962),
            },
            "indices": add_acc(m.idx, 5125, "SCALAR", "<I", 34963),
            "material": names.index(m.material),
        }
        gl_meshes.append({"name": m.name, "primitives": [prim]})

    doc = {
        "asset": {"version": "2.0", "generator": "GolfTrack ar-models.py", "extras": {"title": title}},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(gl_meshes)))}],
        "nodes": [{"name": m.name, "mesh": i} for i, m in enumerate(meshes)],
        "meshes": gl_meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    if images:
        doc.update(images=images, textures=gl_textures, samplers=[{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}])
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    while len(blob) % 4:
        blob.append(0)
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<4sII", b"glTF", 2, total))
        fh.write(struct.pack("<I4s", len(js), b"JSON") + js)
        fh.write(struct.pack("<I4s", len(blob), b"BIN\x00") + bytes(blob))

# ---------------------------------------------------------------- Ablauf


def main():
    os.makedirs(OUT, exist_ok=True)
    for mid, (title, build) in MODELS.items():
        if ONLY and mid != ONLY:
            continue
        meshes, textures = build()
        work = tempfile.mkdtemp(prefix=f"ar-{mid}-")
        jpgs = {}
        for name, src in textures.items():
            jpgs[name] = os.path.join(work, f"{name}.jpg")
            jpeg(src, jpgs[name])
        layer = os.path.join(work, f"{mid}.usda")
        with open(layer, "w") as fh:
            fh.write(usda(title, meshes, textures))
        # Binär (.usdc) ist deutlich kleiner und lädt schneller als Text
        usdc = os.path.join(work, f"{mid}.usdc")
        subprocess.check_call(["usdcat", layer, "-o", usdc])
        usdz = os.path.join(OUT, f"{mid}.usdz")
        if os.path.exists(usdz):
            os.remove(usdz)
        subprocess.check_call(["usdzip", usdz, f"{mid}.usdc", *[os.path.basename(p) for p in jpgs.values()]], cwd=work)
        glb(title, meshes, textures, jpgs, os.path.join(OUT, f"{mid}.glb"))
        shutil.rmtree(work)
        kb = lambda p: os.path.getsize(p) // 1024  # noqa: E731
        print(f"OK -> {mid}: usdz {kb(usdz)} KB, glb {kb(os.path.join(OUT, mid + '.glb'))} KB")


if __name__ == "__main__":
    main()
