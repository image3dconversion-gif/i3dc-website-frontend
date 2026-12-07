import Image from "next/image";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { PlanningPanel } from "@/components/ui/PlanningPanel";
import { Fp1HeroMedia } from "@/components/ui/Fp1HeroMedia";
import { HOME_HERO_VARIANT } from "@/content/media/hero-variant";
import { fp1Hero, fp1Qualifiers } from "@/content/media/fp1";
import { cta } from "@/content/cta-routes";
import { img } from "@/content/images";

interface HeroCopy {
  eyebrow: string;
  h1: string;
  body: string;
  utility: string;
  professionalNote: string;
}

/**
 * Homepage hero. Copy ~42% / layered planning visual ~58% on desktop; on mobile
 * the copy + primary CTA come first, the visual follows. The visual is a real
 * de-identified planning panel with a floating printed-guide card overlapping
 * it — planning → product, with clinical depth (Homepage §3).
 *
 * Hero copy is passed in from the homepage resolver (CMS-editable with static
 * fallback); the layout and visuals stay in code.
 */
export function Hero({ hero }: { hero: HeroCopy }) {
  if (HOME_HERO_VARIANT === "fp1") return <Fp1Hero hero={hero} />;
  return (
    <section className="relative overflow-hidden border-b border-white/10 band-navy text-[var(--text-on-invert)]">
      {/* light blueprint texture over the navy band, fading from the top-right */}
      <div
        aria-hidden
        className="blueprint-invert pointer-events-none absolute inset-0 [mask-image:radial-gradient(130%_100%_at_82%_-5%,black,transparent_72%)]"
      />
      <Container className="relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[43fr_57fr]">
        <div>
          <Eyebrow tone="invert">{hero.eyebrow}</Eyebrow>
          <h1 className="text-[length:var(--fs-hero)] font-bold leading-[1.03] tracking-[-0.02em] text-white">
            {hero.h1}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[var(--text-on-invert)]">{hero.body}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={cta.startCase.href} external={cta.startCase.external} variant="inverse">
              {cta.startCase.label}
            </ButtonLink>
            <ButtonLink href={cta.discussCase.href} variant="inverseOutline">
              {cta.discussCase.label}
            </ButtonLink>
          </div>

          <p className="mt-5 text-sm">
            <a
              href={cta.openPortal.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline underline-offset-4"
            >
              {hero.utility}
            </a>
          </p>
          <p className="mt-6 text-xs text-[var(--text-on-invert-muted)]">{hero.professionalNote}</p>
        </div>

        {/* Layered visual on a blueprint planning-workspace surface */}
        <div className="relative">
          {/* light blueprint grid backdrop for a technical planning-surface feel */}
          <div
            aria-hidden
            className="blueprint-invert pointer-events-none absolute -inset-5 -z-10 rounded-[var(--radius-card)] border border-white/15 [mask-image:radial-gradient(85%_85%_at_60%_45%,black,transparent)]"
          />
          {/* light technical corner brackets */}
          <span
            aria-hidden
            className="absolute -left-2 -top-2 z-10 h-7 w-7 rounded-tl-[var(--radius-sm)] border-l-2 border-t-2 border-white/40"
          />
          <span
            aria-hidden
            className="absolute -bottom-2 -right-2 z-10 h-7 w-7 rounded-br-[var(--radius-sm)] border-b-2 border-r-2 border-white/40"
          />
          <PlanningPanel
            image={img.planRestorative}
            ratio="16/11"
            label="Restoration-led implant plan"
            priority
            sizes="(max-width: 1024px) 100vw, 620px"
          />

          {/* Floating printed-guide card — planning becomes a real product. */}
          <figure className="media-frame absolute -bottom-8 -left-6 w-40 sm:w-52">
            <div className="relative aspect-square w-full bg-blue-900">
              <Image
                src={img.printedGuideModel.src}
                alt={img.printedGuideModel.alt}
                fill
                sizes="200px"
                className="object-cover"
              />
              <span aria-hidden className="panel-cohere" />
            </div>
            <figcaption className="bg-white px-3 py-2 text-[11px] font-semibold text-muted">
              Guided surgical guide, produced from the plan
            </figcaption>
          </figure>

          {/* Small floating CAD-mesh chip, top-right — neutral, extra depth. */}
          <div className="media-frame absolute -right-4 -top-6 hidden w-32 sm:block">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src={img.stlMesh.src}
                alt={img.stlMesh.alt}
                fill
                sizes="140px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/**
 * FP1 hero. Same copy, CTAs and links as the current navy hero; only the
 * ground and the media change. ACCC layout zones: desktop copy in x 5-45 %,
 * subject right; below 1280 px the copy comes first and the media follows as
 * the specified 1:1 crop. The required composition note and the FP1
 * qualifiers sit in a caption strip under the media.
 */
function Fp1Hero({ hero }: { hero: HeroCopy }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-[linear-gradient(180deg,#f8f7fe,#ebf0f9)]">
      <div className="relative flex flex-col lg:flex-row lg:items-center xl:min-h-[min(56.25vw,900px)]">
        <Fp1HeroMedia />
        <Container className="relative z-10 order-1 w-full py-12 md:py-16 lg:min-w-0 lg:flex-1 xl:order-none xl:flex-none xl:py-20">
          <div className="max-w-xl xl:max-w-[min(34rem,37vw)]">
            <Eyebrow>{hero.eyebrow}</Eyebrow>
            <h1 className="text-[length:var(--fs-hero)] font-bold leading-[1.03] tracking-[-0.02em] text-heading">
              {hero.h1}
            </h1>
            <p className="mt-5 text-lg text-ink">{hero.body}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={cta.startCase.href} external={cta.startCase.external}>
                {cta.startCase.label}
              </ButtonLink>
              <ButtonLink href={cta.discussCase.href} variant="secondary">
                {cta.discussCase.label}
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm">
              <a
                href={cta.openPortal.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand underline underline-offset-4"
              >
                {hero.utility}
              </a>
            </p>
            <p className="mt-6 text-xs text-muted">{hero.professionalNote}</p>
          </div>
        </Container>
      </div>
      <Container className="relative z-10 pb-4 pt-3 xl:pt-0">
        <p className="text-[11px] leading-snug text-muted xl:text-right">
          {fp1Hero.note} {fp1Qualifiers.join(" ")}
        </p>
      </Container>
    </section>
  );
}
