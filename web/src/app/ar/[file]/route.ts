import { readFile } from "node:fs/promises";
import path from "node:path";
import { AR_MODELS, AR_TYPES } from "@/lib/arModels";

/**
 * AR-Modelle der Werbemittel: `/ar/<id>.usdz` (iPhone) und `/ar/<id>.glb`
 * (Android). Nur Namen aus `AR_MODELS`, damit niemand über den Pfad an andere
 * Dateien kommt. Siehe `lib/arModels.ts`, warum nicht `public/`.
 */
export async function GET(_request: Request, ctx: RouteContext<"/ar/[file]">) {
  const { file } = await ctx.params;
  const match = /^([a-z-]+)\.(usdz|glb)$/.exec(file);
  if (!match || !AR_MODELS.some((m) => m.id === match[1])) {
    return new Response("Not found", { status: 404 });
  }
  const ext = match[2] as keyof typeof AR_TYPES;
  try {
    const bytes = await readFile(path.join(process.cwd(), "assets", "ar", file));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": AR_TYPES[ext],
        "Content-Length": String(bytes.length),
        "Cache-Control": "public, max-age=86400",
        // Scene Viewer lädt die Datei aus der Google-App heraus
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
