import type { Metadata } from "next";
import Link from "next/link";
import { MIN_OPERATOR_PASSWORD } from "@/i18n/operator";
import { currentOperator } from "@/lib/operatorAuth";
import { operatorT } from "@/lib/operatorLang";
import { checkResetToken } from "@/lib/operatorReset";
import { GoHome } from "./GoHome";
import { ResetForm } from "./ResetForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await operatorT();
  // Kein Referrer: der Token steht in der Adresse.
  return { title: t.reset.titleReset, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Ziel des Links aus der Mail: neues Passwort festlegen. */
export default async function OperatorResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [{ t }, valid] = await Promise.all([operatorT(), checkResetToken(token)]);
  // Gerade gespeichert (oder schon angemeldet): weiter zur Startseite statt „ungültig“.
  const signedIn = !valid && (await currentOperator()) !== null;

  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-brass">
          <span className="h-1.5 w-1.5 rounded-full bg-brass" />
          {t.forOperators}
        </p>
        {signedIn ? (
          <GoHome label={t.reset.done} />
        ) : valid ? (
          <>
            <h1 className="mt-2 font-display text-3xl tracking-tight">{t.reset.newTitle}</h1>
            <p className="mt-2 text-sm leading-relaxed text-cream/60">{t.reset.newIntro}</p>
            <div className="mt-8">
              <ResetForm
                token={token}
                t={{
                  newPassword: t.account.newPassword,
                  newPasswordHint: t.account.newPasswordHint(MIN_OPERATOR_PASSWORD),
                  repeatPassword: t.account.repeatPassword,
                  save: t.reset.save,
                  saving: t.reset.saving,
                  done: t.reset.done,
                  errTooShort: t.account.errTooShort(MIN_OPERATOR_PASSWORD),
                  errMismatch: t.account.errMismatch,
                  errLocked: t.account.errLocked,
                  invalid: t.reset.invalidText,
                  requestNew: t.reset.requestNew,
                }}
              />
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-2 font-display text-3xl tracking-tight">{t.reset.invalidTitle}</h1>
            <p className="mt-2 text-sm leading-relaxed text-cream/60">{t.reset.invalidText}</p>
            <Link
              href="/forgot"
              className="mt-8 block w-full rounded-lg bg-brass py-3 text-center font-semibold text-night transition-colors hover:bg-brass-soft"
            >
              {t.reset.requestNew}
            </Link>
          </>
        )}
        <p className="mt-8 text-sm">
          <Link href="/login" className="text-brass hover:underline">
            {t.reset.backToLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
