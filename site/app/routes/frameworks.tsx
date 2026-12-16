import { Card, Cards, Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { pageMeta } from "~/lib/meta";
import { FrameworkMatrix } from "~/components/frameworks/FrameworkMatrix";
import { FwPanels } from "~/components/frameworks/FwPanels";
import { Chapter, ChapterPage, Chapters, Close, Opening, Pass } from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import { STRATEGY_CARDS } from "~/data/features";
import contentStats from "~/data/generated/content-stats.json";
import { DEMO_NEXTJS_COOKIE, docsHref } from "~/data/links";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: "Framework i18n guides for TypeScript | Palamedes",
    description:
      "i18n packages for Next.js, TanStack Start, React Router, Remix, Waku, Solid, Vue, Nuxt, Svelte, and SvelteKit, each with live demos. Shared catalogs also connect Hono, Express, and Rust applications.",
    path: "/frameworks",
  });
}

export default function Frameworks() {
  return (
    <ChapterPage>
      <Opening
        name="Frameworks"
        title="Built for the framework you already use."
        lede="One message model connects Next.js, TanStack Start, React Router, Remix, Waku, Solid, Vue, Nuxt, Svelte, and SvelteKit, with Vite as the shared build integration. All ten framework families run the four matrix strategies: cookie, route prefix, subdomain, and TLD, with the same booking demo in four languages."
        primary={{ label: "See the verified matrix", href: "#frontend-frameworks" }}
        more={[{ label: "Backend integrations", href: "#backend-integrations" }]}
      />
      <Chapters>
        <Pass />
        <Chapter
          id="frontend-frameworks"
          number={1}
          name="Matrix"
          title="Four URL strategies per framework — running as apps."
          lede={`${contentStats.demoFrameworkCount} frameworks × ${contentStats.localeStrategyCount} locale strategies. Open a live demo, or read the source of the exact app behind each cell.`}
        >
          <FrameworkMatrix />
          <p className={css.fine}>
            All {contentStats.demoCount} demos are smoke-checked in the production image and have
            Playwright browser contracts. Vue and Svelte render in the browser; Nuxt, SvelteKit, and
            the six other app frameworks also check server rendering and hydration. Versioned
            screenshots cover {contentStats.screenshotExampleCount} established UI-adapter examples.
            The separate <a href="https://vite-mdx.examples.palamedes.dev">Vite MDX demo</a> is also
            live. See the <a href={docsHref("demo-deployments")}>hosting evidence</a> for public
            verification.
          </p>
        </Chapter>
        <Pass />
        <Chapter
          number={2}
          name="Strategies"
          title="Pick the locale strategy your product needs — not the one your framework dictates."
        >
          <Cards className={css.cards4}>
            {STRATEGY_CARDS.map((card) => (
              <Card key={card.slug} title={card.title}>
                {card.body}
              </Card>
            ))}
          </Cards>
          <div>
            <p className={css.text}>
              Explicit language domains are a fifth option in the shared locale controls. Map
              my-product.com to English and mein-produkt.de to German, with no locale path prefix.
              TLD mode changes only the final DNS label; domain mode maps the complete hostname.
              This additional option and SEO link generation have focused core tests; the live
              matrix above covers cookie, route prefix, subdomain, and TLD.
            </p>
            <Signs className={css.signs}>
              <Sign href="/locale-routing" linkAs={SiteLink}>
                Which strategy to pick, and what each one costs
              </Sign>
              <Sign href={docsHref("locale-strategies")} linkAs={SiteLink}>
                Locale strategies in depth
              </Sign>
            </Signs>
          </div>
        </Chapter>
        <Pass />
        <Chapter number={3} name="Per framework" title="Your stack, specifically.">
          <FwPanels />
        </Chapter>
        <Pass />
        <Chapter
          id="backend-integrations"
          number={4}
          name="Backend"
          title="Backend services are a separate integration path."
          lede="Hono and Express do not use a frontend adapter. They call the shared runtime with request-local locale resolution, so transactional emails, API errors, and PDF generation use the same catalogs without pretending to be framework UI."
          intro={
            <Signs className={css.signs}>
              <Sign href={docsHref("backend-servers")} linkAs={SiteLink}>
                Backend servers guide
              </Sign>
            </Signs>
          }
        />
        <Pass />
        <Chapter
          id="rust-applications"
          number={5}
          name="Rust"
          title="Your Rust app can load translations separately."
          lede="Cargo prepares external language catalogs for native CLIs and services. Translate text, display arguments, string selects, and cardinal and ordinal plurals. The guide includes the Cargo dependency, supported message forms, and a complete example you can run."
          intro={
            <Signs className={css.signs}>
              <Sign href={docsHref("rust-applications")} linkAs={SiteLink}>
                Rust applications guide
              </Sign>
            </Signs>
          }
        />
      </Chapters>
      <Close
        title="See your framework speaking four languages — right now."
        lede="The live demos are the same applications CI checks. Switch the language and watch server and client stay in step."
        primary={{ label: "Open a live demo", href: DEMO_NEXTJS_COOKIE }}
        secondary={{ label: "Get started", href: "/get-started" }}
      />
    </ChapterPage>
  );
}
