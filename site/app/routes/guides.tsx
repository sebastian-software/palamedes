import { Card, Cards, Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { Chapter, ChapterPage, Chapters, Close, Opening, Pass } from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import { docsHref } from "~/data/links";
import { TOPICS } from "~/data/topics";
import { pageMeta } from "~/lib/meta";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: "Palamedes guides — server components, ICU, locale routing and performance",
    description:
      "Guides to the decisions that actually cost you time in a TypeScript i18n project: server-component rendering, ICU MessageFormat, locale routing strategies, and extraction performance. Each one is backed by something checked into the repository.",
    path: "/guides",
  });
}

/*
 * The hub exists so topic pages have one home as their number grows, rather
 * than four footer entries that would become twelve. It is also a plain
 * crawlable index — every guide is one link from here and from the footer.
 */
export default function Guides() {
  return (
    <ChapterPage>
      <Opening
        name="Guides"
        title="The decisions that actually cost you time."
        lede="Four questions get expensive when a TypeScript i18n project answers them late: server components, message syntax, URL strategy, and build speed. Each guide explains the choice in plain terms and backs it with something you can re-run."
        primary={{ label: "Follow the guided quickstart", href: "/get-started" }}
        more={[{ label: "Browse the documentation", href: docsHref() }]}
      />
      <Chapters>
        <Pass />
        <Chapter
          number={1}
          name="Guides"
          title="Start with the one that is biting you."
          lede="Each page names the problem in the terms you would recognize it by, then the approach, then the evidence, then the questions people ask afterwards."
        >
          <Cards className={css.cards2}>
            {TOPICS.map((topic) => (
              <Card
                key={topic.slug}
                title={topic.headline}
                href={`/${topic.slug}`}
                linkAs={SiteLink}
                level={3}
              >
                {topic.problem.title}
              </Card>
            ))}
          </Cards>
        </Chapter>
        <Pass />
        <Chapter
          number={2}
          name="Elsewhere"
          title="Looking for something else?"
          lede="Guides answer a question. These answer a different kind."
        >
          <Cards className={css.cards3}>
            <Card
              title="Weighing Palamedes against another library"
              href="/compare"
              linkAs={SiteLink}
            >
              Eight head-to-head comparisons, each opening with what the other project does better.
            </Card>
            <Card title="Checking the claims yourself" href="/proof" linkAs={SiteLink}>
              Benchmarks, the ICU proof, the verified example matrix and the decision records.
            </Card>
            <Card title="Implementing something specific" href={docsHref()} linkAs={SiteLink}>
              The reference documentation: configuration, CLI, API and troubleshooting.
            </Card>
          </Cards>
        </Chapter>
        <Pass />
        <Chapter
          number={3}
          name="Rust · Experimental"
          title="Building a native CLI or service?"
          lede="Use Cargo to prepare PO catalogs, then load the selected language file when your Rust program runs. The Rust guide covers setup, deployment, and the current limits of the unpublished crates."
          intro={
            <Signs className={css.signs}>
              <Sign href={docsHref("rust-applications")} linkAs={SiteLink}>
                Try the Rust applications guide
              </Sign>
            </Signs>
          }
        />
      </Chapters>
      <Close
        title="Every guide is backed by something you can re-run."
        primary={{ label: "See the proof", href: "/proof" }}
        secondary={{ label: "Get started", href: "/get-started" }}
      />
    </ChapterPage>
  );
}
