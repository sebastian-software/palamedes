import { useArdoConfig } from "ardo/runtime";
import { Footer, GitHubMark, Lockup, Sender, SignUpForm, type FooterColumn } from "kerameikos/ui";
import emblem from "kerameikos/marks/palamedes/mark-on-dark.svg";

import wordmarkOnDark from "~/assets/brand/wordmark-on-dark.svg";
import { NPM, REPO, repoHref } from "~/data/links";

import { SiteLink } from "./links";

const COLUMNS: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Get started", href: "/get-started" },
      { label: "Frameworks", href: "/frameworks" },
      { label: "Guides", href: "/guides" },
      { label: "Docs", href: "/docs" },
      { label: "Benchmarks", href: "/proof" },
      { label: "Comparison", href: "/compare" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: REPO, icon: <GitHubMark />, external: true },
      { label: "npm", href: NPM("@palamedes/core"), external: true },
      { label: "Decisions", href: "/decisions" },
      { label: "Blog", href: "/blog" },
      { label: "Release notes", href: "/docs/release-notes-v2" },
      {
        label: "License",
        href: repoHref("README.md#license"),
        note: "MIT OR Apache-2.0",
        external: true,
      },
    ],
  },
];

/** "Built on December 14, 2026 (1a2b3c4d)", as Ardo's footer printed it; production builds only. */
function buildStamp(buildTime: string | undefined): string | undefined {
  if (!import.meta.env.PROD || !buildTime) return undefined;
  const date = new Date(buildTime);
  if (Number.isNaN(date.getTime())) return undefined;
  const day = date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return `Built on ${day} (${__PALAMEDES_BUILD_HASH__})`;
}

/** The sender band and the family footer, at the end of every page. */
export function SiteFooter() {
  const { buildTime } = useArdoConfig();

  return (
    <>
      <Sender
        statement="Palamedes is built and maintained by Sebastian Software GmbH. If you would like help fitting it into your application, Sebastian Consulting is where to ask."
        software={{
          link: { label: "Open-source projects", href: "https://oss.sebastian-software.com" },
        }}
        consulting={{
          note: "TypeScript, React, Rust, and agentic software development.",
          link: { label: "Work with us", href: "https://sebastian-consulting.com/" },
        }}
      />
      <Footer
        lockup={
          <Lockup
            size="footer"
            name="Palamedes"
            label="Palamedes, home"
            emblem={emblem}
            wordmark={wordmarkOnDark}
            href="/"
            linkAs={SiteLink}
          />
        }
        line="Open-source i18n tooling for TypeScript and Rust applications."
        family={
          <>
            Part of the <a href="https://kerameikos.design/">Kerameikos product family</a>.{" "}
            <a href="https://www.streamlinehq.com/">Icons by Streamline</a>.
          </>
        }
        signUp={
          <SignUpForm heading="Palamedes news by email" closedNote="The list is not open yet." />
        }
        columns={COLUMNS}
        copyright={
          <>
            © 2025–2026{" "}
            <a href="https://oss.sebastian-software.com/" rel="noopener">
              Sebastian Software GmbH
            </a>
          </>
        }
        legal={[
          { label: "Imprint", href: "https://sebastian-software.com/imprint" },
          { label: "Privacy", href: "https://sebastian-software.com/privacy" },
        ]}
        built={buildStamp(buildTime)}
        linkAs={SiteLink}
      />
    </>
  );
}
