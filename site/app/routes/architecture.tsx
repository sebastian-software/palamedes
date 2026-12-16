import { Sign, Signs } from "kerameikos/ui";

import { AdrChip } from "~/components/architecture/AdrChip";
import * as arch from "~/components/architecture/architecture.css";
import { SiteLink } from "~/components/frame/links";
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
import { Tablet } from "~/components/story/kit";
import { decisionHref, repoHref } from "~/data/links";
import { pageMeta } from "~/lib/meta";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: "Palamedes architecture — one native core, thin host adapters",
    description:
      "How Palamedes keeps extraction, catalog operations, compilation, and runtime artifacts coherent across TypeScript application hosts.",
    path: "/architecture",
  });
}

const MECHANISMS = [
  {
    number: "01",
    title: "Compiled, not interpreted",
    body: "In v2, generated catalogs compile into message functions in development and production. Package roots and compiled subpaths use the same parser-free runtime. Invalid ICU fails compilation; missing compiled entries reach host error handling.",
    artifact: "Native catalog renderer",
    href: repoHref("crates/palamedes-node/src/catalog.rs"),
    adr: ["019", "004", "005"],
  },
  {
    number: "02",
    title: "The cache trusts the file system, conservatively",
    body: "Extraction caches source analysis behind conservative file stamps. A cache miss is normal; a result that cannot be trusted is discarded instead of being treated as an optimization win.",
    artifact: "Extraction cache",
    href: repoHref("crates/palamedes/src/extract_cache.rs"),
    adr: ["022"],
  },
  {
    number: "03",
    title: "Arenas are reused, not allocated per file",
    body: "Each extraction worker owns a thread-local Oxc arena and resets it between files. On the 1,500-file corpus, replacing per-file allocation removed the allocator pressure that had obscured useful parallel work.",
    artifact: "Thread-local extraction arena",
    href: repoHref("crates/palamedes/src/extract.rs"),
    adr: ["002", "023"],
  },
  {
    number: "04",
    title: "SIMD is used where it pays",
    body: "Ferrocat's PO scanner uses vectorized byte search—including a NEON path—then falls back to portable search. The optimization lives below the catalog contract, so host adapters do not need to know it exists.",
    artifact: "Ferrocat PO scanner",
    href: "https://github.com/sebastian-software/ferrocat/blob/main/crates/ferrocat-po/src/scan.rs",
    adr: ["009"],
  },
  {
    number: "05",
    title: "Parallelism is earned by measurement",
    body: "The 1,500-file fixture measured 119 ms serial, reached 45 ms at four workers, then regressed to 197 ms at twenty. Profiling attributed 92.8% of twenty-worker samples to mach_vm_protect, so the default is bounded rather than maximal.",
    artifact: "Worker-count evidence",
    href: decisionHref("023-bounded-parallel-extraction"),
    adr: ["023"],
  },
  {
    number: "06",
    title: "Ferrocat is one catalog engine",
    body: "Ferrocat performs catalog parsing, merging, auditing, and compilation as one semantic surface. It exists so catalog correctness does not depend on a set of loosely coordinated scripts.",
    artifact: "Catalog artifact pipeline",
    href: repoHref("crates/palamedes/src/catalog_artifact", "tree"),
    adr: ["009", "021", "004"],
  },
  {
    number: "07",
    title: "The host boundary is typed and workflow-shaped",
    body: "The Node binding passes typed values across N-API and exposes meaningful workflow operations. It avoids JSON transport and avoids pushing catalog semantics back into TypeScript orchestration.",
    artifact: "Node binding surface",
    href: repoHref("crates/palamedes-node/src/lib.rs"),
    adr: ["013", "017", "018"],
  },
  {
    number: "08",
    title: "Adapters stay thin",
    body: "Framework integrations own host concerns such as module hooks, routing conventions, and rendering. They do not become alternate implementations of extraction, catalog behavior, or runtime meaning.",
    artifact: "Adapter architecture",
    href: decisionHref("008-framework-adapter-architecture"),
    adr: ["002", "008", "024"],
  },
  {
    number: "09",
    title: "Hosts converge on one runtime contract",
    body: "Servers load the active locale's complete compiled catalog lazily and share immutable messages across requests. Request-local locale and formatter state stays isolated. Browser adapters deliver the document locale's fragments along the module graph.",
    artifact: "Request-scope contract",
    href: decisionHref("006-universal-geti18n-runtime-model"),
    adr: ["006", "007"],
  },
  {
    number: "10",
    title: "Machine checks guard the marketing",
    body: "The site derives benchmark display, corpus scope, matrix axes, and decision indexes from checked repository data. A changed fixture or missing decision cannot silently become a stronger public claim.",
    artifact: "Public-evidence guards",
    href: repoHref("scripts/verify-site-bench-data.mjs"),
    adr: ["022", "011"],
  },
] as const;

/*
 * The native core is not one monolith: three first-party crates own the parts
 * that are not Palamedes-specific. Naming them here keeps the "so it is glue
 * around oxc and ferrocat?" question answerable with links instead of prose.
 */
const FOUNDATION_CRATES = [
  {
    name: "ferrocat",
    role: "Catalog and ICU semantics: PO and FCL parsing, merging, auditing, and compilation.",
    href: "https://github.com/sebastian-software/ferrocat",
  },
  {
    name: "ferromark",
    role: "CommonMark and MDX parsing behind the MDX extraction path.",
    href: "https://github.com/sebastian-software/ferromark",
  },
  {
    name: "ferralk",
    role: "Parallel source discovery during extraction.",
    href: "https://github.com/sebastian-software/ferralk",
  },
] as const;

const MACHINE_LAYERS = [
  {
    number: "01",
    title: "Application",
    body: "Routes, documents, locale policy, rendering",
  },
  {
    number: "02",
    title: "Toolchain",
    body: "Author, transform, extract, validate",
  },
  {
    number: "03",
    title: "Native core",
    body: "Catalog semantics, audit, merge, compile",
  },
  {
    number: "04",
    title: "Artifacts",
    body: "Generated modules, types, locale catalogs",
  },
  {
    number: "05",
    title: "Runtime",
    body: "Request-scoped lookup and formatting",
  },
] as const;

// Exact output from `renderCatalogModule()` for a catalog containing a greeting
// and a plural message. Generated with the local native renderer on 2026-08-13;
// its source and contract tests are linked from mechanism 01 below.
const COMPILED_CATALOG_ARTIFACT =
  'import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";const __pm0=(v,r)=>r.join("Hallo ",r.value(v,"name"));const __pb0=(v,r,p)=>r.join(r.pound(p)," Nachricht");const __pb1=(v,r,p)=>r.join(r.pound(p)," Nachrichten");const __pc0={["one"]:__pb0,["other"]:__pb1};const __pm1=(v,r)=>r.plural(v,"count",0,"plural",__pc0);export const messages=__palamedesDefineCompiledCatalog({["greeting"]:__pm0,["inbox"]:__pm1});export default { messages };';

export default function Architecture() {
  return (
    <ChapterPage>
      <Opening
        name="Architecture"
        title="One model, from your code to every runtime."
        lede="Palamedes has two halves. A native core does the heavy, shared work — extraction, catalogs, checks, compilation. Thin adapters connect it to each framework. That split is why changing or adding a framework doesn’t change your messages or your catalogs."
        primary={{ label: "Inspect the evidence", href: "/proof" }}
        more={[{ label: "Read the decision trail", href: decisionHref() }]}
        side={
          <div className={arch.notes}>
            <Note label="In plain words" head="Why is the core written in Rust?">
              <p>
                Extraction and catalog work run on every save and in every CI job. Native code does
                that work in milliseconds instead of seconds — the same reason bundlers and
                compilers such as esbuild, SWC, and Oxc went native. And because every adapter calls
                the same core, every framework gets the same behavior.
              </p>
            </Note>
            <Note label="In plain words" head="What is an adapter?">
              <p>
                The small framework-specific piece that plugs Palamedes into Next.js, Solid, or
                another host: it hooks into the build, loads the right catalog on the server, and
                hands messages to the browser. It never re-implements the translation logic.
              </p>
            </Note>
          </div>
        }
      />
      <Chapters>
        <Pass />
        <Chapter
          number={1}
          name="One model, several hosts"
          title="Your app keeps its decisions. Palamedes keeps the model consistent."
          lede="An application owns its routing, locale policy, rendering, and hosting. Palamedes owns the work that must stay consistent when any of those choices changes: authoring, transforms, catalogs, validation, compilation, and the runtime contract."
          side={
            <Note label="The answer">
              <p>
                Palamedes is not a native wrapper around five JavaScript implementations. It is one
                model that crosses a typed host boundary, produces inspectable artifacts, and leaves
                each framework adapter responsible only for its host.
              </p>
            </Note>
          }
        >
          <div>
            <ol className={arch.layers}>
              {MACHINE_LAYERS.map((layer, index) => (
                <li key={layer.number} className={index === 2 ? arch.layerCore : arch.layer}>
                  <span className={arch.layerNumber}>{layer.number}</span>
                  <h3 className={arch.layerName}>{layer.title}</h3>
                  <p>{layer.body}</p>
                </li>
              ))}
            </ol>
            <p className={arch.boundary}>
              Typed N-API boundary · between orchestration and native semantics
            </p>
          </div>
        </Chapter>
        <Pass />
        <Chapter
          number={2}
          name="Compiled output"
          title="The catalog enters the application as code, not a parser job."
          lede="The native compiler renders executable catalog modules. This is exact output from the renderer—not a hand-written approximation. Production hosts load that checked artifact through the parser-free entrypoint."
        >
          <div>
            <Tablet
              file={{ name: "Generated catalog module", code: COMPILED_CATALOG_ARTIFACT }}
              wrap
            >
              A real production artifact: generated catalog module
            </Tablet>
            <Signs className={css.signs}>
              <Sign href={repoHref("crates/palamedes-node/src/catalog.rs")} direction="out">
                Inspect native renderer
              </Sign>
            </Signs>
          </div>
        </Chapter>
        <Pass />
        <Chapter
          number={3}
          name="The machine"
          title="Ten places where the design refuses to split apart."
          lede="Rust explains the speed. The rest of the story is where each decision lives and what keeps it from drifting. Every item below points to the code or the accepted decision behind it."
        >
          <ol className={css.entries}>
            {MECHANISMS.map((mechanism) => (
              <li key={mechanism.number} className={css.entry}>
                <h3 className={css.entryName}>
                  <span className={arch.mechanismNumber}>{mechanism.number}</span>
                  {mechanism.title}
                </h3>
                <div className={css.entryBody}>
                  <p>{mechanism.body}</p>
                  <p className={css.chips}>
                    {mechanism.adr.map((number) => (
                      <AdrChip key={number} number={number} />
                    ))}
                  </p>
                  <Sign
                    href={mechanism.href}
                    linkAs={mechanism.href.startsWith("/") ? SiteLink : undefined}
                    direction={mechanism.href.startsWith("/") ? undefined : "out"}
                  >
                    {mechanism.artifact}
                  </Sign>
                </div>
              </li>
            ))}
          </ol>
          <div>
            <h3 className={css.subhead}>First-party Rust foundations</h3>
            <p className={css.text}>
              Three crates from the same open-source family carry the work that is not specific to
              Palamedes. Each is released separately, so the parsing and traversal layers can be
              read and reported against on their own.
            </p>
            <ul className={css.entries} style={{ marginTop: "1.2rem" }}>
              {FOUNDATION_CRATES.map((crate) => (
                <li key={crate.name} className={css.entry}>
                  <p className={css.entryName}>
                    <a href={crate.href}>{crate.name}</a>
                  </p>
                  <p className={css.entryBody}>{crate.role}</p>
                </li>
              ))}
            </ul>
          </div>
        </Chapter>
      </Chapters>
      <Close
        title="Inspect the evidence before you choose the foundation."
        primary={{ label: "Review benchmarks and proof", href: "/proof" }}
        secondary={{ label: "Choose your framework", href: "/frameworks" }}
      />
    </ChapterPage>
  );
}
