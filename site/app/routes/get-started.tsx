import { Fragment } from "ardo/react";
import { Card, Cards, Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { PipelineDiagram } from "~/components/get-started/PipelineDiagram";
import { StackPicker } from "~/components/get-started/StackPicker";
import {
  Chapter,
  ChapterPage,
  Chapters,
  Close,
  Note,
  Opening,
  Pass,
} from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import { ReleaseNotice } from "~/components/V2ReleaseNotice";
import { pageMeta } from "~/lib/meta";
import { NEXT_STEP_CARDS } from "~/data/features";
import { frameworkLandingHref } from "~/data/framework-landing";
import { docsHref } from "~/data/links";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: "Get started with Palamedes — your first working translation",
    description:
      "Set up your first translation in Next.js, Vite/React, or Solid. Follow the manual guide or use the repository agent skill for supported setup and Lingui migration.",
    path: "/get-started",
  });
}

const OTHER_FRAMEWORKS = [
  { label: "TanStack Start", href: frameworkLandingHref("tanstack") },
  { label: "React Router", href: frameworkLandingHref("react-router") },
  { label: "Waku", href: frameworkLandingHref("waku") },
  { label: "Remix", href: frameworkLandingHref("remix") },
] as const;

const WORDS = [
  {
    question: "Macro",
    answer:
      "<Trans> and <Plural> look like components but are rewritten during the build into fast lookups. You write readable JSX; the browser gets optimized code.",
  },
  {
    question: "Extraction",
    answer:
      "pmds extract scans your source and writes every message into one catalog per language — nobody copies text by hand.",
  },
  {
    question: "Catalog (.po)",
    answer:
      "A plain text file per language: the original sentence, its translation, and where it came from. It lives in your repository.",
  },
  {
    question: "Compile",
    answer:
      "The build turns each translation into ready-to-run JavaScript, so the browser never parses message syntax — and broken messages fail early.",
  },
] as const;

const OUTCOMES = [
  "The CLI and your framework adapter installed",
  "One palamedes.yaml that names your languages",
  "A message extracted into an English and a German catalog",
  "The German sentence rendering in your running app",
] as const;

export default function GetStarted() {
  return (
    <ChapterPage>
      <Opening
        name="Get started"
        title="Your first working translation."
        lede="Pick your framework, write one sentence, and watch it render in a second language. Follow the steps yourself — or hand them to your coding agent with the Palamedes setup skill."
        primary={{ label: "Choose your framework", href: "#install" }}
        more={[{ label: "Set up with your agent", href: docsHref("agent-skill") }]}
        side={
          <Note label="What you will have at the end">
            <ul className={css.symptoms}>
              {OUTCOMES.map((outcome) => (
                <li key={outcome}>{outcome}</li>
              ))}
            </ul>
            <p className={css.fine}>
              The same loop then carries every message your application adds.
            </p>
          </Note>
        }
      >
        <ReleaseNotice />
      </Opening>
      <Chapters>
        <Pass />
        <Chapter
          id="loop"
          number={1}
          name="The loop"
          title="Four steps you will keep using."
          lede="Write a message, extract it, translate it, render it. The first translation follows the same loop as every one after it — so learning it once is enough."
        >
          <PipelineDiagram />
          <Cards className={css.cards4}>
            {WORDS.map((word) => (
              <Card key={word.question} title={word.question}>
                {word.answer}
              </Card>
            ))}
          </Cards>
        </Chapter>
        <Pass />
        <Chapter
          id="install"
          number={2}
          name="Choose a host"
          title="Pick your stack. Follow seven short steps."
          lede="Each path goes from installation to a rendered translation. Your application keeps deciding which language a visitor gets; the adapter delivers the compiled messages for it."
        >
          <StackPicker />
          <p className={css.text}>
            Using another framework? TanStack Start, React Router, Waku, and Remix each have their
            own setup page:{" "}
            {OTHER_FRAMEWORKS.map((framework, index) => (
              <Fragment key={framework.href}>
                <a href={framework.href}>{framework.label}</a>
                {index < OTHER_FRAMEWORKS.length - 1 ? ", " : "."}
              </Fragment>
            ))}
          </p>
          <Note head="Prefer to work with your coding agent?">
            <p>
              The Palamedes skill covers Next.js App Router and Vite/React, including migration from
              Lingui. It checks the target version, preserves your translations and locale policy,
              and verifies a working result in both languages.
            </p>
            <Signs className={css.signs}>
              <Sign href={docsHref("agent-skill")} linkAs={SiteLink}>
                Install and use the skill
              </Sign>
            </Signs>
          </Note>
        </Chapter>
        <Pass />
        <Chapter
          number={3}
          name="Next"
          title="Where to go after the first sentence."
          lede="Plurals and dates, a URL strategy, backend messages, a migration, or help when something breaks — pick what your application needs next."
        >
          <Cards className={css.cards3}>
            {NEXT_STEP_CARDS.map((card) => (
              <Card key={card.title} title={card.title} href={card.href} linkAs={SiteLink}>
                {card.body}
              </Card>
            ))}
          </Cards>
        </Chapter>
      </Chapters>
      <Close
        title="Ready for production? Choose its shape."
        lede="Pick the framework integration and the way languages appear in your URLs. Each combination already runs as a checked example app."
        primary={{ label: "Choose your framework", href: "/frameworks" }}
        secondary={{ label: "Explore locale architecture", href: "/locale-routing" }}
      />
    </ChapterPage>
  );
}
