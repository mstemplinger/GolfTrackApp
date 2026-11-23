# Schriften für Drucksachen

Eingebettet in den Gäste-Aushang (PDF, `src/app/qr/[slug]/aushang`) und das
A4-Blatt (SVG, `src/app/qr/[slug]`), damit die Anlagen-Themes auch auf Papier
stimmen. Gelesen von `src/lib/printThemes.ts` (`printFontFaces`). Der Server hat
diese Schriften nicht installiert; ohne die Dateien greift die Rückfallschrift.

| Datei | Schrift | Theme |
|---|---|---|
| `tilt-neon-400-*.woff2` | Tilt Neon 400 | Schwarzlicht (`neon`) |
| `rye-400-*.woff2` | Rye 400 | Abenteuer (`adventure`) |
| `alegreya-sans-{500,700,800}-*.woff2` | Alegreya Sans | Abenteuer (`adventure`) |

Je Schnitt zwei Teilmengen: `latin` und `latin-ext` (Polnisch, Tschechisch).
Dieselben Dateien, die `next/font/google` für die Website lädt (siehe
`src/lib/fonts.ts`), aus dem Build-Ordner `.next/static/media` übernommen.

Lizenz: alle drei stehen unter der SIL Open Font License 1.1
(https://openfontlicense.org). Einbetten in erzeugte Dokumente ist erlaubt. Die
Dateien liegen bewusst nicht in `public/` und werden nicht einzeln
ausgeliefert.
