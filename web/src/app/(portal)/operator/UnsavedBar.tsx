"use client";

import { useEffect, useRef } from "react";

export interface UnsavedText {
  message: string;
  undo: string;
  save: string;
  saving: string;
}

/**
 * Hinweis unten rechts, solange ein Formular im Portal ungespeicherte
 * Änderungen hat: „Rückgängig“ setzt auf den gespeicherten Stand zurück,
 * „Speichern“ schickt das Formular ab (über `form`, damit der Knopf nicht im
 * Formular stehen muss). Am Handy über die ganze Breite.
 *
 * Solange etwas offen ist, fragt der Browser beim Verlassen oder Neuladen der
 * Seite nach.
 */
export function UnsavedBar({
  show,
  saving,
  formId,
  onUndo,
  text,
}: {
  show: boolean;
  saving: boolean;
  /** `id` des Formulars, das „Speichern“ abschickt. */
  formId: string;
  onUndo: () => void;
  text: UnsavedText;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!show) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
    return () => window.removeEventListener("beforeunload", warn);
  }, [show]);

  if (!show && !saving) return null;

  return (
    <div
      ref={ref}
      role="status"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-brass/40 bg-night/95 p-4 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)] backdrop-blur sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-md"
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-cream">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-brass" />
        {text.message}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onUndo}
          disabled={saving}
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-cream/75 transition-colors hover:text-cream disabled:opacity-50"
        >
          {text.undo}
        </button>
        <button
          type="submit"
          form={formId}
          disabled={saving}
          className="inline-flex min-h-11 items-center rounded-lg bg-brass px-4 text-sm font-semibold text-night transition-opacity disabled:opacity-60"
        >
          {saving ? text.saving : text.save}
        </button>
      </span>
    </div>
  );
}
