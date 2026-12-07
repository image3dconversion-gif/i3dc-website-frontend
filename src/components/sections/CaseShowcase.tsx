import Image from "next/image";
import { Section } from "@/components/ui/Section";
import { ButtonLink } from "@/components/ui/Button";
import { CaseFilm } from "@/components/ui/CaseFilm";
import type { Img } from "@/content/images";
import type { Chapter, Still } from "@/content/media/fp3";
import {
  fp3Copy,
  fp3Ctas,
  fp3Qualifiers,
  fp3Chapters,
  fp3Film,
  fp3FilmDescription,
  fp3Stills,
} from "@/content/media/fp3";
import {
  fp1Copy,
  fp1Qualifiers,
  fp1Chapters,
  fp1Film,
  fp1FilmDescription,
  fp1Stills,
} from "@/content/media/fp1";

/** Clinical qualifiers, shown beside every case visual (they are not in the picture). */
export function Qualifiers({ items, className = "" }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={`space-y-1 border-l-2 border-blue-200 pl-3 ${className}`} aria-label="About these views">
      {items.map((q) => (
        <li key={q} className="text-xs leading-snug text-muted">{q}</li>
      ))}
    </ul>
  );
}

interface CaseBlockProps {
  id: string;
  eyebrow: string;
  heading: string;
  description: readonly string[];
  film: {
    duration: number;
    sources: { desktop: string; tablet: string; phone: string };
    chaptersVtt: string;
    descriptionsVtt: string;
    poster: Img;
  };
  chapters: Chapter[];
  filmDescription: string;
  qualifiers: readonly string[];
  stills: Still[];
}

function CaseBlock({ id, eyebrow, heading, description, film, chapters, filmDescription, qualifiers, stills }: CaseBlockProps) {
  return (
    <article id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20">
      <p className="text-xs font-bold uppercase tracking-wider text-brand">{eyebrow}</p>
      <h3 id={`${id}-h`} className="mt-2 text-2xl">{heading}</h3>
      {description.map((d) => (
        <p key={d} className="mt-3 max-w-2xl text-ink">{d}</p>
      ))}

      <div className="mt-8">
        <CaseFilm
          id={`${id}-film`}
          title={heading}
          sources={film.sources}
          poster={film.poster}
          duration={film.duration}
          chapters={chapters}
          chaptersVtt={film.chaptersVtt}
          descriptionsVtt={film.descriptionsVtt}
          description={filmDescription}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <Qualifiers items={qualifiers} />
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-start">
          <ButtonLink href={fp3Ctas.primary.href}>{fp3Ctas.primary.label}</ButtonLink>
          <ButtonLink href={fp3Ctas.secondary.href} variant="secondary">{fp3Ctas.secondary.label}</ButtonLink>
        </div>
      </div>

      <h4 className="mt-12 text-base font-semibold text-heading">Key design views</h4>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stills.map((s) => (
          <li key={s.src}>
            <figure className="media-frame">
              <div className="relative w-full bg-[#eef1f7]" style={{ aspectRatio: "16/9" }}>
                <Image src={s.src} alt={s.alt} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, calc(100vw - 40px)" className="object-cover" />
              </div>
              <figcaption className="bg-white px-4 py-2 text-xs font-semibold text-heading">{s.caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <Qualifiers items={qualifiers} className="mt-4" />
    </article>
  );
}

/**
 * Case Evidence two-case showcase: FP1 (primary) and FP3 (complementary),
 * presented as different clinical requirements, never ranked against each other.
 * Both blocks share the approved CTAs.
 */
export function CaseShowcase() {
  return (
    <Section aria-labelledby="showcase-h" id="case-showcase" className="scroll-mt-20">
      <span aria-hidden className="tech-rule mb-4 block" />
      <h2 id="showcase-h" className="max-w-3xl">{fp3Copy.showcaseHeading}</h2>

      <div className="mt-10">
        <CaseBlock
          id="fp1-case"
          eyebrow="Full-arch · FP1 · one case"
          heading={fp1Copy.heading}
          description={fp1Copy.description}
          film={fp1Film}
          chapters={fp1Chapters}
          filmDescription={fp1FilmDescription}
          qualifiers={fp1Qualifiers}
          stills={fp1Stills}
        />
      </div>

      <div className="mt-16 border-t border-line pt-14">
        <CaseBlock
          id="fp3-case"
          eyebrow="Full-arch · FP3 · one case"
          heading={fp3Copy.heading}
          description={[fp3Copy.description]}
          film={fp3Film}
          chapters={fp3Chapters}
          filmDescription={fp3FilmDescription}
          qualifiers={fp3Qualifiers}
          stills={fp3Stills}
        />
      </div>
    </Section>
  );
}

/**
 * Compact FP3 still strip for /how-it-works/ (step 04, plan, design and review).
 * Three of the ACCC stills, with chapter captions, qualifiers and a link to the
 * full case. Wording is reused approved copy only.
 */
export function Fp3StillStrip({ step }: { step: string }) {
  const picks = [fp3Stills[0], fp3Stills[2], fp3Stills[5]];
  return (
    <div className="mt-12">
      <p className="text-xs font-bold uppercase tracking-wider text-brand">{step}</p>
      <h3 className="mt-2 text-xl">{fp3Copy.heading}</h3>
      <ul className="mt-5 grid gap-4 sm:grid-cols-3">
        {picks.map((s) => (
          <li key={s.src}>
            <figure className="media-frame">
              <div className="relative w-full bg-[#eef1f7]" style={{ aspectRatio: "16/9" }}>
                <Image src={s.src} alt={s.alt} fill loading="lazy" sizes="(min-width: 1024px) 400px, (min-width: 640px) 33vw, calc(100vw - 40px)" className="object-cover" />
              </div>
              <figcaption className="bg-white px-4 py-2 text-xs font-semibold text-heading">{s.caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Qualifiers items={fp3Qualifiers} />
        <a href="/case-evidence/#fp3-case" className="shrink-0 text-sm font-semibold text-brand underline underline-offset-4">
          Watch the full FP3 case, chapter by chapter
        </a>
      </div>
    </div>
  );
}
