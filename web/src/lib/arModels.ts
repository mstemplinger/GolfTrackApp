/**
 * Werbemittel als AR-Modelle in echter Größe (`/werbung/golfplatz`, Abschnitt
 * „Im Raum ansehen“). Erzeugt von `marketing/flyer/ar-models.py`:
 * je Modell eine USDZ-Datei (iPhone/iPad, AR Quick Look) und eine GLB-Datei
 * (Android, Google Scene Viewer). Die Dateien liegen in `assets/ar/` und
 * laufen über `app/ar/[file]/route.ts` – nicht über `public/`, weil Next
 * `.usdz` sonst als `application/octet-stream` mit `nosniff` ausliefert und
 * Apple für Quick Look `model/vnd.usdz+zip` verlangt.
 */
export interface ArModel {
  id: string;
  title: string;
  /** Maße, wie sie unter der Kachel stehen. */
  size: string;
  group: "golf" | "minigolf";
}

export const AR_MODELS: ArModel[] = [
  { id: "saeule-golf", title: "Werbesäule Golf", size: "60 × 200 cm", group: "golf" },
  { id: "saeule-lernen", title: "Werbesäule Golf lernen", size: "50 × 155 cm", group: "golf" },
  { id: "bauzaunplane", title: "Bauzaunplane am Bauzaun", size: "340 × 173 cm", group: "golf" },
  { id: "saeule-minigolf", title: "Werbesäule Minigolf", size: "60 × 180 cm", group: "minigolf" },
  { id: "saeule-neon", title: "Werbesäule Schwarzlicht", size: "60 × 180 cm", group: "minigolf" },
  { id: "saeule-abenteuer", title: "Werbesäule Abenteuer", size: "60 × 180 cm", group: "minigolf" },
];

export const AR_TYPES = {
  usdz: "model/vnd.usdz+zip",
  glb: "model/gltf-binary",
} as const;
