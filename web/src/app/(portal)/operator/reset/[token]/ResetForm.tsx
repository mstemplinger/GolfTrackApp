"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { MIN_OPERATOR_PASSWORD } from "@/i18n/operator";
import { resetPassword, type ResetState } from "../../actions";

const field =
  "w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-cream placeholder:text-cream/35 focus:border-brass/60 focus:outline-none";

interface Labels {
  newPassword: string;
  newPasswordHint: string;
  repeatPassword: string;
  save: string;
  saving: string;
  done: string;
  errTooShort: string;
  errMismatch: string;
  errLocked: string;
  invalid: string;
  requestNew: string;
}

export function ResetForm({ token, t }: { token: string; t: Labels }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, {});
  // Wie beim Login: volle Navigation, damit die Anfrage durch den Proxy der Subdomain läuft.
  useEffect(() => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (state.done) window.location.assign("/");
  }, [state.done]);

  if (state.error === "invalid") {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm leading-relaxed text-[#e07a63]">
          {t.invalid}
        </p>
        <Link
          href="/forgot"
          className="block w-full rounded-lg bg-brass py-3 text-center font-semibold text-night transition-colors hover:bg-brass-soft"
        >
          {t.requestNew}
        </Link>
      </div>
    );
  }

  const error =
    state.error === "errTooShort" ? t.errTooShort : state.error === "errMismatch" ? t.errMismatch : state.error ? t.errLocked : null;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <label className="block">
        <span className="mb-1.5 block text-sm text-cream/70">{t.newPassword}</span>
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_OPERATOR_PASSWORD}
          maxLength={200}
          autoFocus
          className={field}
        />
        <span className="mt-1.5 block text-xs text-cream/45">{t.newPasswordHint}</span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-cream/70">{t.repeatPassword}</span>
        <input
          name="repeatPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_OPERATOR_PASSWORD}
          maxLength={200}
          className={field}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-[#e07a63]">
          {error}
        </p>
      ) : null}
      {state.done ? (
        <p role="status" className="text-sm text-[#7fd19b]">
          ✓ {t.done}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || state.done}
        className="w-full rounded-lg bg-brass py-3 font-semibold text-night transition-colors hover:bg-brass-soft disabled:opacity-60"
      >
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
