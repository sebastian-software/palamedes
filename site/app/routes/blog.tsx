import { Chapter, ChapterPage, Chapters, Close, Opening, Pass } from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import { pageMeta } from "~/lib/meta";
import { REPO } from "~/data/links";
import posts from "~/data/generated/blog-posts.json";

export const handle = { layout: "bare" };

const formatDate = new Intl.DateTimeFormat("en", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function meta() {
  return pageMeta({
    title: "Palamedes blog — notes from building i18n tooling in the open",
    description:
      "Design notes, honest benchmarks, and lessons from the third time around — written by the maintainer, not a content team.",
    path: "/blog",
  });
}

export default function Blog() {
  return (
    <ChapterPage>
      <Opening
        name="Blog"
        title={<>Building i18n tooling in the&nbsp;open.</>}
        lede="Design notes, honest benchmarks, and lessons from the third time around — written by the maintainer, not a content team."
        primary={{ label: "Read the latest note", href: posts[0]?.href ?? "/blog" }}
        more={[{ label: "Inspect the evidence", href: "/proof" }]}
      />
      <Chapters>
        <Pass />
        <Chapter number={1} name="Posts" title="Notes from the maintainer.">
          <ol className={css.entries}>
            {posts.map((post) => (
              <li key={post.title} className={css.entry}>
                <p className={css.entryMeta}>
                  <time dateTime={post.date}>
                    {formatDate.format(new Date(`${post.date}T00:00:00Z`))}
                  </time>
                  <span aria-hidden> · </span>~{post.readMinutes} min
                </p>
                <div className={css.entryBody}>
                  <h3 className={css.entryName}>
                    <a href={post.href}>{post.title}</a>
                  </h3>
                  <p>{post.excerpt}</p>
                </div>
              </li>
            ))}
          </ol>
        </Chapter>
      </Chapters>
      <Close
        title="Prefer reading code to reading posts?"
        primary={{ label: "Browse the repo", href: REPO }}
        secondary={{ label: "Get started", href: "/get-started" }}
      />
    </ChapterPage>
  );
}
