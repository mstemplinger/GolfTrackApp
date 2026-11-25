import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentOperator } from "@/lib/operatorAuth";
import { operatorT } from "@/lib/operatorLang";
import { ForgotForm } from "./ForgotForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await operatorT();
  return { title: t.reset.titleForgot, robots: { index: false, follow: false } };
}

/** „Passwort vergessen“: E-Mail eingeben, Link kommt per Mail (operatorReset.ts). */
export default async function OperatorForgotPage() {
  if (await currentOperator()) redirect("/");
  const { t } = await operatorT();

  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-brass">
          <span className="h-1.5 w-1.5 rounded-full bg-brass" />
          {t.forOperators}
        </p>
        <h1 className="mt-2 font-display text-3xl tracking-tight">{t.reset.forgotTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-cream/60">{t.reset.forgotIntro}</p>
        <div className="mt-8">
          <ForgotForm
            t={{
              email: t.email,
              sendLink: t.reset.sendLink,
              sending: t.reset.sending,
              sent: t.reset.sent,
              locked: t.locked,
            }}
          />
        </div>
        <p className="mt-8 text-sm">
          <Link href="/login" className="text-brass hover:underline">
            {t.reset.backToLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
