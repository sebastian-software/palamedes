import { Card, Cards } from "kerameikos/ui";

import { FragmentDemo } from "~/components/FragmentDemo";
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
import { repoHref } from "~/data/links";

export const handle = { layout: "bare" };
export function meta() {
  return pageMeta({
    title: "Palamedes message splitting — a live fragment demo",
    description:
      "Watch a real Vite/React application load active-locale translation fragments on entry and navigation. Compare its loaded messages with the whole catalog.",
    path: "/message-splitting",
  });
}

export default function MessageSplitting() {
  return (
    <ChapterPage>
      <Opening
        name="Message splitting"
        title="Load the view. Load its messages."
        lede="Your first screen doesn’t need every translation in the application. Open the small workspace below and watch the translations for each view arrive together with its code — and not a moment earlier."
        side={
          <Note label="In plain words" head="What is message splitting?">
            <p>
              Modern apps are already split into pieces that load when needed — a route, a dialog, a
              settings screen. Palamedes splits the translations along the same lines: each piece
              carries the messages it uses, in the visitor’s language only. The first screen gets
              lighter, and nobody downloads text for screens they never open.
            </p>
          </Note>
        }
      >
        <ReleaseNotice />
      </Opening>
      <Chapters>
        <Pass />
        <Chapter
          number={1}
          name="Live demo"
          title="Start small. Add a view."
          lede="Overview is part of the entry module. Projects and Billing are ordinary dynamic imports. Open either view, return to Overview, then change language or restart the document."
        >
          <FragmentDemo />
        </Chapter>
      </Chapters>
      <Close
        title="Defer translations with the code that uses them."
        primary={{ label: "Set up your framework", href: "/get-started#install" }}
        secondary={{ label: "Read the adapter guide", href: "/docs/api/vite-plugin" }}
        onward={[
          { label: "Inspect the demo source", href: repoHref("site/fragment-demo", "tree") },
        ]}
        onwardHead="The demo"
      >
        <Cards className={css.cards3}>
          <Card title="On entry">
            The adapter supplies the first view&apos;s compiled messages before it runs. Unopened
            views keep their translations deferred.
          </Card>
          <Card title="On navigation">
            An ordinary lazy module brings its active-locale fragment. Return to a loaded view and
            the document reuses the module.
          </Card>
          <Card title="In your application">
            Write messages beside the UI. The adapter wires the catalog dependencies; your
            application keeps its usual code-splitting boundaries.
          </Card>
        </Cards>
        <p className={css.fine}>
          This is a browser-delivery demonstration of the workspace&apos;s Vite adapter, not an SSR,
          server-memory, or timing benchmark. Eagerly imported application code still brings its
          messages on entry. Fragment and import-map overhead matters, especially in small apps. The
          Next.js adapter follows the same graph-delivery contract; its host behavior has separate
          integration checks.
        </p>
      </Close>
    </ChapterPage>
  );
}
