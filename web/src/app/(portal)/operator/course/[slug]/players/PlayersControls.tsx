"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { OperatorLang } from "@/i18n/operator";
import { operatorPresenceCopy } from "@/i18n/operatorPresence";
import { sendMessage, switchPresence } from "./actions";

/**
 * Ein- und Ausschalten für diesen Platz. Die Texte holt die Komponente selbst
 * über `lang` – Funktionen im Copy-Objekt lassen sich nicht vom Server reichen.
 */
export function PresenceSwitch({ slug, on, lang }: { slug: string; on: boolean; lang: OperatorLang }) {
  const copy = operatorPresenceCopy(lang);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const toggle = () =>
    startTransition(async () => {
      const ok = await switchPresence(slug, !on);
      setFailed(!ok);
      if (ok) router.refresh();
    });

  return (
    <div className={on ? "" : "mt-6"}>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={
          on
            ? "inline-flex min-h-11 items-center rounded-lg border border-white/15 px-4 text-sm text-cream/75 transition-colors hover:border-white/30 hover:text-cream disabled:opacity-60"
            : "inline-flex min-h-11 items-center rounded-lg bg-brass px-5 text-sm font-semibold text-night transition-colors hover:bg-brass-soft disabled:opacity-60"
        }
      >
        {pending ? copy.switching : on ? copy.switchOff : copy.switchOn}
      </button>
      {on ? <p className="mt-2 text-xs text-cream/45">{copy.switchOffHint}</p> : null}
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {copy.errors.failed}
        </p>
      ) : null}
    </div>
  );
}

type Feedback = { kind: "ok" | "error"; text: string } | null;

/**
 * Nachricht an alle auf dem Platz. Senden geht in zwei Schritten
 * („Wirklich an 5 Spieler senden?“), weil es sofort auf vielen Handys landet.
 */
export function MessageComposer({
  slug,
  recipients,
  maxLength,
  perDay,
  lang,
}: {
  slug: string;
  recipients: number;
  maxLength: number;
  perDay: number;
  lang: OperatorLang;
}) {
  const copy = operatorPresenceCopy(lang);
  const router = useRouter();
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pending, startTransition] = useTransition();
  const length = Array.from(text.trim()).length;
  const canSend = recipients > 0 && length > 0 && length <= maxLength && !pending;

  const send = () =>
    startTransition(async () => {
      const result = await sendMessage(slug, text);
      setConfirming(false);
      if (result.status === "ok") {
        setText("");
        setFeedback({ kind: "ok", text: copy.sent(result.recipients, result.pushed) });
        router.refresh();
      } else {
        setFeedback({ kind: "error", text: copy.errors[result.status] });
      }
    });

  return (
    <div>
      <label htmlFor="presence-message" className="sr-only">
        {copy.composeLabel}
      </label>
      <textarea
        id="presence-message"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setConfirming(false);
          setFeedback(null);
        }}
        rows={3}
        maxLength={maxLength * 2}
        placeholder={copy.composePlaceholder}
        className="w-full resize-y rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-base text-cream placeholder:text-cream/35 focus:border-brass/60 focus:outline-none sm:text-sm"
      />
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-xs">
        <span className="text-cream/45">{copy.composeRule(perDay)}</span>
        <span className={length > maxLength ? "text-red-300" : "text-cream/45"} aria-live="polite">
          {copy.chars(length, maxLength)}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <span className="text-sm text-cream/80">{copy.confirm(recipients)}</span>
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              className="inline-flex min-h-11 items-center rounded-lg bg-brass px-5 text-sm font-semibold text-night transition-colors hover:bg-brass-soft disabled:opacity-60"
            >
              {pending ? copy.sending : copy.confirmYes}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-cream/60 hover:text-cream"
            >
              {copy.cancel}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setConfirming(true);
            }}
            disabled={!canSend}
            className="inline-flex min-h-11 items-center rounded-lg bg-brass px-5 text-sm font-semibold text-night transition-colors hover:bg-brass-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {recipients > 0 ? copy.send(recipients) : copy.sendNobody}
          </button>
        )}
      </div>

      {feedback ? (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-3 text-sm ${feedback.kind === "error" ? "text-red-300" : "text-emerald-300"}`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
