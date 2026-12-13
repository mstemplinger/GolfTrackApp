import { permanentRedirect } from "next/navigation";

/** Tippfehler-Weg: /downloads führt auf die Weiche /download. */
export default function Page() {
  permanentRedirect("/download");
}
