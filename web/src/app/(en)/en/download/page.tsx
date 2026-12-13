import type { Metadata } from "next";
import { SITE_URL } from "@/i18n/routes";
import { Download } from "@/views/Download";

/** Englische Weiche App Store / APK, Ziel des App-Knopfs in der englischen Kopfleiste. */
export const metadata: Metadata = {
  title: "Get GolfTrack · App Store or Android",
  description: "GolfTrack for iPhone and Apple Watch on the App Store, or as an APK for Android.",
  alternates: { canonical: `${SITE_URL}/en/download`, languages: { de: `${SITE_URL}/laden`, en: `${SITE_URL}/en/download` } },
};

export default function Page() {
  return (
    <Download
      lang="en"
      note="To keep score at a venue you don't need to install anything: the QR code on site starts the round without the app."
    />
  );
}
