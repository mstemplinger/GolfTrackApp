import type { Metadata, Viewport } from "next";
import { Document, pageMetadata } from "@/components/Shell";

export const metadata: Metadata = pageMetadata("en", "home");
/**
 * Bewusst ohne `viewportFit: "cover"`: Mit `cover` färbt Safari (iPhone, ab
 * iOS 26) die Zone hinter seinen schwebenden Leisten nicht ein, und der
 * gescrollte Inhalt scheint durch. Die Farbe dort kommt von der festen
 * Kopfleiste (`.safari-bar` in globals.css).
 */
export const viewport: Viewport = { themeColor: "#08180f" };

export default function EnglishRootLayout({ children }: { children: React.ReactNode }) {
  return <Document lang="en">{children}</Document>;
}
