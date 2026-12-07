/**
 * FP1 website showcase (I3DC-FP1-W01 "Preserving Bone"). Isolated preview only.
 *
 * Website authorization: register row I3DC-CASE-FP1-0001-U-WEBAUTH-2026-12-06.
 * Paid advertising is NOT authorized.
 *
 * Two assets with separate purposes:
 *  - Film: FINAL master sha256 187944b6…e78bea1 (Founder-approved REVIEW-V2),
 *    1920x1080, 30 fps, 38.6 s. All film and guide-loop files derive from it.
 *  - Homepage hero candidate: motion is 33.700–37.867 s of the earlier master
 *    (sha d01c415f…, kept by ACCC only as the hero motion source), with a 0.5 s
 *    crossfade seam. Phones get ACCC's specified 1:1 crop (x 43.75–100 %).
 *
 * Wording: chapter titles, descriptions, qualifiers and the hero page note are
 * verbatim from I3DC-FP1-W01_CHAPTERS_ACCESSIBILITY_LOOP.md (FINAL, 7 Dec);
 * the heading and description are MKT-08 approved copy (5 Dec). Do not paraphrase.
 */
import type { Img } from "@/content/images";
import type { Chapter, Still } from "@/content/media/fp3";

const BASE = "/media/fp1";

export const fp1Copy = {
  heading: "Preserving Bone. Planning the Restoration.",
  description: [
    "Explore a genuine FP1 digital workflow in which extraction was planned with bone preservation considerations and no upper-arch bone reduction in this particular case.",
    "Discover the relationship between virtual implant positioning, restorative planning and surgical-guide design.",
  ],
} as const;

export const fp1Qualifiers = [
  "CAD design views of one case · genuine geometry, original design positions.",
  "Pre-treatment anatomy shown; no extraction or post-operative anatomy is depicted.",
  "Highlights show computed design proximity, not clinical accuracy.",
  "Clinical decisions remain with the treating clinician.",
] as const;

export const fp1Chapters: Chapter[] = [
  { start: 0, title: "Original anatomy", description: "A scan of an upper dental arch with natural teeth appears. A scan line then builds the upper-jaw bone model above it." },
  { start: 4.486, title: "Restorative objective", description: "A translucent, softly outlined wax-up of the planned teeth appears over the arch, showing the restorative goal." },
  { start: 8.973, title: "Bone-preserving concept", description: "Side view of the pre-treatment upper-jaw bone model on its own. The plan preserves the existing bone; no bone reduction is shown." },
  { start: 13.459, title: "Virtual implant planning", description: "The bone becomes translucent and four planned implants appear in it. Blue marks show where each implant site meets the bone model." },
  { start: 17.945, title: "Implant placement guide", description: "View from below of the translucent blue-grey surgical guide on the arch scan. Blue highlights show the sleeve channels and where the guide sits on the scan." },
  { start: 24.674, title: "Provisional", description: "A tooth-coloured provisional restoration appears on the bone model." },
  { start: 26.917, title: "Definitive FP1", description: "A metal reinforcement framework appears, followed by the definitive fixed bridge and gum-coloured gingiva on the bone model." },
  { start: 31.404, title: "Combined design", description: "A slow pull-back from the definitive bridge and gingiva on the preserved bone model." },
  { start: 33.667, title: "Definitive FP1 hero", description: "A low, slowly arcing camera move around the definitive fixed bridge and gingiva on the preserved bone model. It settles on a centred front view at 38.1 s, then fades as the music ends." },
];

export const fp1FilmDescription =
  "A CAD animation of one upper full-arch fixed (FP1) restoration case, with no on-screen text. It moves from the original arch scan and bone model, through the restorative goal and virtual planning of four implants, to the implant placement guide. It then shows the provisional restoration and the metal reinforcement framework. It ends on the definitive bridge with gingiva on the preserved bone, seen from a centred front view. Music, no narration.";

export const fp1Film = {
  duration: 38.6,
  sources: {
    desktop: `${BASE}/fp1-w01-film-1080.mp4`,
    tablet: `${BASE}/fp1-w01-film-720.mp4`,
    phone: `${BASE}/fp1-w01-film-480.mp4`,
  },
  chaptersVtt: `${BASE}/fp1-w01-chapters.vtt`,
  descriptionsVtt: `${BASE}/fp1-w01-descriptions.vtt`,
  poster: {
    src: `${BASE}/fp1-w01-still-06.png`,
    width: 2560,
    height: 1440,
    alt: "CAD view of one upper full-arch FP1 case: the definitive fixed bridge on the preserved upper-jaw bone model.",
  } satisfies Img,
};

/** Implant placement guide loop (22.800–24.633 s of the FINAL, ping-pong). */
export const fp1GuideLoop = {
  sources: {
    large: `${BASE}/fp1-guide-loop-720.mp4`,
    phone: `${BASE}/fp1-guide-loop-480.mp4`,
  },
  poster: {
    src: `${BASE}/fp1-guide-loop-poster.png`,
    width: 1920,
    height: 1080,
    alt: "CAD view from below of the translucent implant placement guide on the arch scan, with blue highlights on the sleeve channels.",
  } satisfies Img,
  caption: "Implant placement guide: sleeve channels and the surfaces where the guide sits on the scan.",
};

/** Homepage hero candidate (FP1-W02 asymmetric workflow-station composition). */
export const fp1Hero = {
  sources: {
    desktop: `${BASE}/fp1-hero-1080.mp4`,
    /** ACCC mobile crop: 1:1, x 43.75–100 % of the frame. */
    phoneSquare: `${BASE}/fp1-hero-sq720.mp4`,
  },
  poster: {
    src: `${BASE}/fp1-hero-poster.png`,
    width: 1920,
    height: 1080,
    alt: "CAD views of one upper full-arch FP1 case: the definitive fixed bridge and gingiva on the preserved bone model, with the implant placement guide, provisional restoration and metal framework shown below as workflow stages.",
  } satisfies Img,
  /** Required page note for this composition (never an assembly). */
  note: "Workflow stages of the same case shown side by side for illustration.",
};

export const fp1Stills: Still[] = [
  { src: `${BASE}/fp1-w01-still-01.png`, width: 2560, height: 1440, caption: "Original anatomy", alt: "Upper arch scan with natural teeth beneath the upper-jaw bone model." },
  { src: `${BASE}/fp1-w01-still-02.png`, width: 2560, height: 1440, caption: "Restorative objective", alt: "Wax-up of the planned teeth over the arch, showing the restorative goal." },
  { src: `${BASE}/fp1-w01-still-03.png`, width: 2560, height: 1440, caption: "Virtual implant planning", alt: "Translucent bone model with four planned implants." },
  { src: `${BASE}/fp1-w01-still-04.png`, width: 2560, height: 1440, caption: "Implant placement guide", alt: "Translucent blue-grey surgical guide seen from below, with highlighted sleeve channels." },
  { src: `${BASE}/fp1-w01-still-05.png`, width: 2560, height: 1440, caption: "Metal reinforcement", alt: "Metal reinforcement framework beneath the preserved bone model." },
  { src: `${BASE}/fp1-w01-still-06.png`, width: 2560, height: 1440, caption: "Definitive FP1", alt: "Definitive fixed bridge on the preserved upper-jaw bone model." },
];
