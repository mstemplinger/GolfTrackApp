# Favicon-Zeichen mit transparentem Hintergrund aus dem App-Icon:
#   python favicon_mark.py <AppIcon.png> mark.png  -> danach auf 16/32/48 (favicon.ico), 192, 512 skalieren

import sys
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W, H = im.size
BG = (43, 82, 55)
GREEN = (38, 112, 66)
GOLD = (196, 160, 70)

px = im.load()
res = Image.new("RGBA", (W, H))
rp = res.load()
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        # Abstand zum Hintergrundgrün, normiert auf Weiß
        lum = (r + g + b) / 3
        a = (lum - 60) / (205 - 60)
        a = max(0.0, min(1.0, a))
        a = min(1.0, a * 1.6)
        gold = r > g * 0.95 and r - b > 50
        c = GOLD if gold else GREEN
        rp[x, y] = (*c, int(a * 255))

# Zeichen auf den Inhalt zuschneiden (quadratisch, kleiner Rand)
bbox = res.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
x0, y0, x1, y1 = bbox
side = max(x1 - x0, y1 - y0)
pad = int(side * 0.04)
side += 2 * pad
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
crop = res.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side))
crop.save(out)
print(bbox, side)
