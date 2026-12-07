/**
 * FP3 website showcase (I3DC-FP3-W01 "Guide Support", the 16:9 website master of
 * the approved Q02 V2 film). Isolated preview only.
 *
 * Source: ACCC package output/i3dc-fullarch-web-showcase/FP3 (6 Dec 2026),
 * master sha256 beba82b4…c88e1a9, 1920x1080, 30 fps, 33.3 s, Rec.709 SDR.
 * Every file under /media/fp3 is a derivative of that one master (or of the
 * ACCC 4K stills). Derivatives change size, codec and container only; the
 * single exception is the loop, which uses the ACCC-recommended range
 * 27.433–32.000 s with a 0.5 s crossfade at the seam (MKT-03 instruction).
 *
 * Website permission: register row I3DC-CASE-FP3-0001-U (Founder website line,
 * 25 Nov). Wording: chapter titles, descriptions and qualifiers are verbatim from
 * I3DC-FP3-W01_CHAPTERS_ACCESSIBILITY_LOOP.md; headings, descriptions and CTA
 * labels are MKT-08 approved copy (5 Dec). Do not paraphrase.
 */
import type { Img } from "@/content/images";
import { discussCaseHref } from "@/content/cta-routes";
import { portal } from "@/content/site";

const BASE = "/media/fp3";

export const fp3Copy = {
  showcaseHeading: "Different Clinical Requirements. Thoughtful Digital Planning.",
  heading: "Different Components. One Coordinated Plan.",
  description:
    "Explore the relationship between a reduction guide and an implant placement guide within a coordinated sequential full-arch workflow.",
  portalPositioning: "Your Digital Dentistry Workspace.",
} as const;

/** Approved showcase CTAs (MKT-08 final confirmation, 5 Dec). Showcase blocks only. */
export const fp3Ctas = {
  primary: {
    label: "Discuss Your Full-Arch Case",
    // = /discuss-a-case/?service=full-arch-stackable#form (existing CRM intent).
    href: discussCaseHref("/full-arch-stackable-workflow/"),
  },
  secondary: {
    label: "Request Portal Access",
    href: portal.requestInvitationUrl,
  },
} as const;

/** The clinical qualifiers removed from the picture: shown beside every FP3 visual. */
export const fp3Qualifiers = [
  "CAD design views of one case · genuine geometry, original design positions.",
  "Highlights show computed design proximity, not clinical accuracy.",
  "Guide design and clinical decisions remain with the treating clinician.",
] as const;

export interface Chapter {
  start: number;
  title: string;
  description: string;
}

export const fp3Chapters: Chapter[] = [
  { start: 0, title: "Reduction guide", description: "A translucent blue-grey surgical reduction guide for an upper full arch turns slowly against a pale blue background." },
  { start: 3.429, title: "Guide on the bone model", description: "The upper-arch bone model appears, rising from the level of the guide. The guide sits on it as designed. Side view." },
  { start: 6.857, title: "Guide support surfaces", description: "View from above the guide. Blue highlights sweep along the guide where its design surface meets the bone model." },
  { start: 13.714, title: "Contact mapped on the bone model", description: "Side view. The guide fades away, leaving the bone model; a blue band marks where the guide design meets the bone model." },
  { start: 17.143, title: "Implant placement guide", description: "A second, paper-white guide from the same case is revealed below the reduction guide and bone model." },
  { start: 20.571, title: "Sequential positioning", description: "Close front view. The placement guide moves straight up toward the reduction guide. This is an illustrative visualisation, not a clinical insertion path." },
  { start: 24.0, title: "Seat and stacking interface", description: "The placement guide arrives at its original design position on the reduction guide. Blue highlights mark where the two guide designs meet." },
  { start: 27.428, title: "Combined assembly", description: "A slow pull-back from a lower three-quarter angle shows both guides stacked on the bone model. From 32.1 s the scene fades into the background as the music fades out." },
];

export const fp3FilmDescription =
  "This is a text-free CAD animation of one upper full-arch case. It shows a reduction guide on the bone model and the surfaces where the guide design meets the bone. A second guide, the implant placement guide, then moves into its original design position on top of the reduction guide. The meeting surfaces are highlighted, and the camera pulls back on the combined assembly. The video has music and no narration or on-screen text.";

export const fp3Film = {
  duration: 33.3,
  sources: {
    desktop: `${BASE}/fp3-w01-film-1080.mp4`,
    tablet: `${BASE}/fp3-w01-film-720.mp4`,
    phone: `${BASE}/fp3-w01-film-480.mp4`,
  },
  chaptersVtt: `${BASE}/fp3-w01-chapters.vtt`,
  descriptionsVtt: `${BASE}/fp3-w01-descriptions.vtt`,
  poster: {
    src: `${BASE}/fp3-w01-cover.png`,
    width: 2560,
    height: 1440,
    alt: "CAD view of one upper full-arch case: an implant placement guide stacked on a reduction guide, both on the bone model, with highlights where the two guide designs meet.",
  } satisfies Img,
};

/** Silent stacked-guide loop (27.433–32.000 s of the master, 0.5 s crossfade seam). */
export const fp3Loop = {
  sources: {
    large: `${BASE}/fp3-w01-loop-720.mp4`,
    phone: `${BASE}/fp3-w01-loop-480.mp4`,
  },
  poster: {
    src: `${BASE}/fp3-w01-loop-poster.png`,
    width: 1920,
    height: 1080,
    alt: "CAD view of one upper full-arch case: the implant placement guide stacked on the reduction guide on the bone model.",
  } satisfies Img,
  caption: "Combined assembly: the placement guide in its original design position on the reduction guide.",
};

export interface Still extends Img {
  caption: string;
}

/** ACCC 4K stills (served through next/image). Captions follow the chapter titles. */
export const fp3Stills: Still[] = [
  { src: `${BASE}/fp3-w01-still-01.png`, width: 2560, height: 1440, caption: "Reduction guide", alt: "CAD view of a translucent reduction guide for an upper full arch." },
  { src: `${BASE}/fp3-w01-still-02.png`, width: 2560, height: 1440, caption: "Guide on the bone model", alt: "Side view of the reduction guide on the upper-arch bone model, in its design position." },
  { src: `${BASE}/fp3-w01-still-03.png`, width: 2560, height: 1440, caption: "Guide support surfaces", alt: "View from above the reduction guide with blue highlights where its design surface meets the bone model." },
  { src: `${BASE}/fp3-w01-still-04.png`, width: 2560, height: 1440, caption: "Contact mapped on the bone model", alt: "Side view of the bone model with a blue band marking where the guide design meets it." },
  { src: `${BASE}/fp3-w01-still-05.png`, width: 2560, height: 1440, caption: "Sequential positioning (illustrative visualisation, not a clinical insertion path)", alt: "Front view of the implant placement guide below the reduction guide and bone model." },
  { src: `${BASE}/fp3-w01-still-06.png`, width: 2560, height: 1440, caption: "Combined assembly", alt: "Three-quarter view of the placement guide stacked on the reduction guide on the bone model." },
];
