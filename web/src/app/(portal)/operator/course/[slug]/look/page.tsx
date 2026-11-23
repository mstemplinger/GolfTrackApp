import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PLAY_URL } from "@/i18n/routes";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { operatorLang, operatorT } from "@/lib/operatorLang";
import { CourseHeader } from "../../../CourseHeader";
import { courseForOperator } from "../access";
import { LookForm } from "./LookForm";

export async function generateMetadata(): Promise<Metadata> {
  const tools = operatorToolsCopy(await operatorLang());
  return { title: tools.titleLook, robots: { index: false, follow: false } };
}

/**
 * Erscheinungsbild der Zählkarte – etwa „Schwarzlicht“ für UV-Hallen. Nur bei
 * Minigolf, wie die Spielregeln.
 */
export default async function OperatorLookPage({ params }: PageProps<"/operator/course/[slug]/look">) {
  const { slug } = await params;
  const { op, course } = await courseForOperator(slug);
  if (course.kind !== "minigolf") notFound();
  const { lang, t } = await operatorT();
  const tools = operatorToolsCopy(lang);
  const copy = tools.look;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <CourseHeader course={course} active="look" showBack={op.courses.length > 1} t={t} tools={tools} />

      <section className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl tracking-tight">{copy.title}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream/65">{copy.intro}</p>
          </div>
          <a
            href={`${PLAY_URL}/p/${course.slug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center text-sm text-brass underline-offset-4 hover:underline"
          >
            {copy.tryIt} ↗
          </a>
        </div>
        <LookForm slug={course.slug} lang={lang} holes={course.holes} initial={course.theme} />
      </section>
    </div>
  );
}
