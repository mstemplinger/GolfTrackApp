"use client";

import { useEffect, useState } from "react";
import type { ArModel } from "@/lib/arModels";

type Device = "unknown" | "ios" | "android" | "desktop";

/**
 * Kacheln „Im Raum ansehen“: am iPhone/iPad öffnet ein Tipp AR Quick Look
 * (Link mit `rel="ar"`, das Bild muss das erste Kind sein), an Android den
 * Google Scene Viewer (Intent-Link), am Rechner steht ein QR-Code zum Handy.
 * Echte Größe: Quick Look ohne Skalieren (`allowsContentScaling=0`), Scene
 * Viewer mit `resizable=false`.
 */
export function ArModels({ models, siteUrl, pageUrl, qrSvg }: { models: ArModel[]; siteUrl: string; pageUrl: string; qrSvg: string }) {
  const [device, setDevice] = useState<Device>("unknown");

  useEffect(() => {
    const a = document.createElement("a");
    const quickLook = Boolean(a.relList?.supports?.("ar"));
    const ua = navigator.userAgent;
    // Erkennung erst im Browser – auf dem Server gibt es kein Gerät.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice(quickLook ? "ios" : /Android/i.test(ua) ? "android" : "desktop");
  }, []);

  function href(m: ArModel): string | undefined {
    if (device === "ios") return `/ar/${m.id}.usdz#allowsContentScaling=0`;
    if (device === "android") {
      const params = new URLSearchParams({
        file: `${siteUrl}/ar/${m.id}.glb`,
        mode: "ar_preferred",
        resizable: "false",
        title: `${m.title} · ${m.size}`,
      });
      // Scene Viewer steckt in der Google-App; mit `ar_preferred` zeigt es ohne
      // ARCore wenigstens die 3D-Ansicht (com.google.ar.core nur für `ar_only`).
      return `intent://arvr.google.com/scene-viewer/1.0?${params}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(pageUrl)};end;`;
    }
    return undefined;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-12">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {models.map((m) => {
          const link = href(m);
          const image = (
            // eslint-disable-next-line @next/next/no-img-element -- Quick Look verlangt ein echtes <img> als erstes Kind des Links
            <img
              src={`/werbemittel/ar/${m.id}.png`}
              alt={`${m.title}, ${m.size}`}
              width={640}
              height={640}
              loading="lazy"
              className="aspect-square w-full bg-[#F3EEDF] object-contain"
            />
          );
          // Titel können zweizeilig sein – der Hinweis unten bleibt trotzdem auf einer Linie.
          const label = (
            <span className="flex flex-1 flex-col p-3">
              <span className="block text-sm leading-snug font-semibold text-cream">{m.title}</span>
              <span className="mt-1 block text-xs text-cream/55">{m.size}</span>
              <span className={`mt-auto block pt-2.5 text-xs font-semibold ${link ? "text-brass" : "text-cream/40"}`}>
                {link ? "Im Raum ansehen ›" : "Am Handy öffnen"}
              </span>
            </span>
          );
          return (
            <li key={m.id} className="flex flex-col overflow-hidden rounded-[4px] border rule bg-[#0E2718]">
              {link && device === "ios" ? (
                <>
                  <a rel="ar" href={link} className="block">
                    {image}
                  </a>
                  <a rel="ar" href={link} className="flex flex-1 flex-col">
                    {label}
                  </a>
                </>
              ) : link ? (
                <a href={link} className="flex flex-1 flex-col">
                  {image}
                  {label}
                </a>
              ) : (
                <>
                  {image}
                  {label}
                </>
              )}
            </li>
          );
        })}
      </ul>
      <aside className={device === "ios" || device === "android" ? "hidden" : "lg:pt-1"}>
        <p className="marginal">Am Rechner?</p>
        <p className="mt-3 text-sm leading-relaxed text-cream/70">
          Code mit dem Handy scannen und die Werbemittel in echter Größe in deinen Raum oder auf den Platz
          stellen – iPhone, iPad und Android mit ARCore.
        </p>
        <div
          className="mt-4 w-40 rounded-[4px] bg-white p-2.5"
          role="img"
          aria-label="QR-Code zu dieser Seite"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
      </aside>
    </div>
  );
}
