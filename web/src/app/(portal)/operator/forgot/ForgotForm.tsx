"use client";

import { useActionState } from "react";
import { forgotPassword, type ForgotState } from "../actions";

const field =
  "w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-cream placeholder:text-cream/35 focus:border-brass/60 focus:outline-none";

interface Labels {
  email: string;
  sendLink: string;
  sending: string;
  sent: string;
  locked: string;
}

export function ForgotForm({ t }: { t: Labels }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(forgotPassword, {});

  if (state.sent) {
    return (
      <p role="status" className="rounded-lg border border-brass/30 bg-brass/10 px-4 py-3 text-sm leading-relaxed text-cream/85">
        {t.sent}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm text-cream/70">{t.email}</span>
        <input name="email" type="email" autoComplete="username" required autoFocus className={field} />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-[#e07a63]">
          {t.locked}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brass py-3 font-semibold text-night transition-colors hover:bg-brass-soft disabled:opacity-60"
      >
        {pending ? t.sending : t.sendLink}
      </button>
    </form>
  );
}
