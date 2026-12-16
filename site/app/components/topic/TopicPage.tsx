import { Card, Cards, Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { StructuredData } from "~/components/StructuredData";
import { BenchmarkLedger } from "~/components/proof/BenchmarkLedger";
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
import { prose, Tablet } from "~/components/story/kit";
import { BENCH_REALISTIC, BENCH_REALISTIC_WARM } from "~/data/bench";
import type { Topic } from "~/data/topics";
import { topicStructuredData } from "~/lib/meta";

/*
 * One layout for every topic landing page, driven by data/topics.ts.
 *
 * Search-intent pages, so the order follows the reader rather than the
 * product: name the problem in their words first, including the symptoms they
 * would recognize, then the answer, then the evidence, then the questions they
 * were going to ask anyway. The FAQ is rendered, not just marked up — hidden
 * answers behind visible schema is how structured data gets ignored.
 */
export function TopicPage({ topic }: { topic: Topic }) {
  let number = 0;
  const next = () => ++number;
  return (
    <ChapterPage>
      <StructuredData
        data={topicStructuredData({
          title: topic.metaTitle,
          description: topic.metaDescription,
          path: `/${topic.slug}`,
          faq: topic.faq,
        })}
      />
      <Opening
        name={topic.eyebrow.replace(/^Topic · /u, "")}
        title={topic.headline}
        lede={topic.lede}
        primary={{ label: "Try the guided quickstart", href: "/get-started" }}
        more={[{ label: "Jump to the questions", href: "#faq" }]}
      />
      <Chapters>
        <Pass />
        <Chapter
          number={next()}
          name="The problem"
          title={topic.problem.title}
          lede={topic.problem.body}
          side={
            <Note label="You are probably here because">
              <ul className={css.symptoms}>
                {topic.problem.symptoms.map((symptom) => (
                  <li key={symptom}>{symptom}</li>
                ))}
              </ul>
            </Note>
          }
        />
        <Pass />
        <Chapter
          number={next()}
          name="The approach"
          title={topic.answer.title}
          lede={topic.answer.lede}
        >
          <Cards className={topic.answer.points.length % 3 === 0 ? css.cards3 : css.cards2}>
            {topic.answer.points.map((point) => (
              <Card key={point.title} title={point.title}>
                <p>{prose(point.body)}</p>
              </Card>
            ))}
          </Cards>
        </Chapter>
        {topic.code ? (
          <>
            <Pass />
            <Chapter
              number={next()}
              name="In code"
              title={topic.code.caption}
              lede={topic.code.note}
              side={
                <Tablet file={{ name: topic.code.label, code: topic.code.code }}>
                  {topic.code.label}
                </Tablet>
              }
            />
          </>
        ) : null}
        <Pass />
        <Chapter
          number={next()}
          name="Evidence"
          title={topic.evidence.title}
          lede={topic.evidence.lede}
        >
          {topic.evidence.chart ? (
            <BenchmarkLedger corpus={BENCH_REALISTIC} warm={BENCH_REALISTIC_WARM} />
          ) : (
            <dl className={css.facts}>
              {topic.evidence.items.map((item) => (
                <div key={item.label} className={css.fact}>
                  <dt className={css.label}>{item.label}</dt>
                  <dd className={css.factValue}>{item.value}</dd>
                  <dd className={css.factLabel}>{prose(item.note)}</dd>
                </div>
              ))}
            </dl>
          )}
          <Signs>
            <Sign href={topic.evidence.href} linkAs={SiteLink}>
              {topic.evidence.hrefLabel}
            </Sign>
          </Signs>
        </Chapter>
        <Pass />
        <Chapter
          id="faq"
          number={next()}
          name="Questions"
          title="Questions people actually ask"
          lede="Answered here rather than buried three pages into the documentation."
        >
          <dl className={css.entries}>
            {topic.faq.map((entry) => (
              <div key={entry.q} className={css.entry}>
                <dt className={css.entryName}>{entry.q}</dt>
                <dd className={css.entryBody}>{prose(entry.a)}</dd>
              </div>
            ))}
          </dl>
        </Chapter>
      </Chapters>
      {/* Two topical links plus the hub: every guide has a path back to the index. */}
      <Close
        title="Every claim on this page is checked into the repository."
        primary={{ label: "See the proof", href: "/proof" }}
        secondary={{ label: "Try the guided quickstart", href: "/get-started" }}
        onward={[...topic.related.slice(0, 2), { label: "All guides", href: "/guides" }]}
      />
    </ChapterPage>
  );
}
