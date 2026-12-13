import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PLAY_URL } from "@/i18n/routes";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { operatorLang, operatorT } from "@/lib/operatorLang";
import { CourseHeader } from "../../../CourseHeader";
import { courseForOperator } from "../access";
import { RulesForm } from "./RulesForm";

export async function generateMetadata(): Promise<Metadata> {
  const tools = operatorToolsCopy(await operatorLang());
  return { title: tools.titleRules, robots: { index: false, follow: false } };
}

/**
 * Spielregeln der Anlage und das Dankeschön fürs anonyme Teilen. Nur bei
 * Minigolf – der Reiter erscheint bei Golfplätzen gar nicht erst.
 */
export default async function OperatorRulesPage({ params }: PageProps<"/operator/course/[slug]/rules">) {
  const { slug } = await params;
  const { op, course } = await courseForOperator(slug);
  if (course.kind !== "minigolf") notFound();
  const { lang, t } = await operatorT();
  const tools = operatorToolsCopy(lang);
  const copy = tools.rules;

  const pars = Array.from(
    { length: course.holes },
    (_, index) => course.holeData.find((hole) => hole.number === index + 1)?.par ?? null,
  );

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <CourseHeader course={course} active="rules" showBack={op.courses.length > 1} t={t} tools={tools} />

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-8">
        <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
          <h2 className="font-display text-2xl tracking-tight">{copy.title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream/65">{copy.intro}</p>
          <RulesForm
            slug={course.slug}
            lang={lang}
            holes={course.holes}
            initial={{ maxStrokes: course.maxStrokes, pars, rules: course.gameRules }}
          />
        </section>

        <aside className="rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          {/* Jede Runde hat ihren eigenen Code – nachsehen im Reiter „Codes“ (live). */}
          <h2 className="text-sm font-medium text-cream/80">{copy.todayCode}</h2>
          <p className="mt-3 text-xs leading-relaxed text-cream/50">{copy.todayCodeHint}</p>
          <Link
            href={`/course/${course.slug}/live`}
            className="mt-4 flex min-h-11 items-center justify-center rounded-lg border border-brass/50 px-4 text-sm text-brass transition-colors hover:bg-brass/10"
          >
            {tools.tabs.live} →
          </Link>
          <a
            href={`${PLAY_URL}/p/${course.slug}`}
            target="_blank"
            rel="noopener"
            className="mt-4 inline-flex min-h-11 items-center text-sm text-brass underline-offset-4 hover:underline"
          >
            {copy.tryIt} ↗
          </a>
        </aside>
      </div>
    </div>
  );
}
