import {
  ArdoErrorBoundary,
  ArdoGeneratedSidebar,
  ArdoRoot,
  ArdoRootLayout,
  ArdoSidebar,
  ArdoSidebarGroup,
  ArdoSidebarLink,
  ArdoSidebarSection,
} from "ardo/ui";

import { useArdoPath } from "ardo/runtime";
import { FONT_HOST } from "kerameikos/ui";
import favicon from "kerameikos/marks/palamedes/mark-small.svg";
import appleTouchIcon from "kerameikos/marks/palamedes/icons/apple-touch-icon.png";

import docsNavigation from "~/data/generated/docs-navigation.json";
import decisionLedger from "~/data/generated/decision-ledger.json";
import blogPosts from "~/data/generated/blog-posts.json";
import editSources from "~/data/generated/edit-sources.json";
import { SiteAnalytics } from "~/components/SiteAnalytics";
import { SiteFooter } from "~/components/frame/SiteFooter";
import { SiteHeader } from "~/components/frame/SiteHeader";

import { PALAMEDES_THEME } from "./ardo-theme";

// The family's tokens, faces, and component styles, then its page ground and
// fluid root size, then its Ardo heading rule; the site's own layer last.
import "kerameikos/ui.css";
import "kerameikos/ui/page.css";
import "kerameikos/ardo.css";
import "./app.css";

export function meta() {
  return [
    // Elena, the family's voice face, comes from the Sebastian Software asset host.
    {
      tagName: "link" as const,
      rel: "preconnect",
      href: FONT_HOST,
      crossOrigin: "anonymous" as const,
    },
  ];
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ArdoRootLayout colorScheme="light" icon={favicon}>
      {children}
    </ArdoRootLayout>
  );
}

function renderSidebarSections() {
  return (
    <>
      <ArdoSidebarSection id="docs" label="Docs" to="/docs">
        {docsNavigation.map((group) => (
          <ArdoSidebarGroup key={group.title} title={group.title} collapsed={group.collapsed}>
            {group.items.map((item) => (
              <ArdoSidebarLink key={item.route} to={item.route as never}>
                {item.title}
              </ArdoSidebarLink>
            ))}
          </ArdoSidebarGroup>
        ))}
      </ArdoSidebarSection>
      <ArdoSidebarSection id="api-reference" label="API" to="/api-reference">
        <ArdoGeneratedSidebar section="api-reference" />
      </ArdoSidebarSection>
      <ArdoSidebarSection id="decisions" label="Decisions" to="/decisions">
        <ArdoSidebarGroup title="Decision trail" collapsible={false}>
          {decisionLedger.map((decision) => (
            <ArdoSidebarLink key={decision.href} to={decision.href as never}>
              {decision.number} · {decision.title}
            </ArdoSidebarLink>
          ))}
        </ArdoSidebarGroup>
      </ArdoSidebarSection>
      <ArdoSidebarSection id="blog" label="Blog" to="/blog" match="/blog/">
        <ArdoSidebarGroup title="Notes from the maintainer" collapsible={false}>
          {blogPosts.map((post) => (
            <ArdoSidebarLink key={post.href} to={post.href as never}>
              {post.title}
            </ArdoSidebarLink>
          ))}
        </ArdoSidebarGroup>
      </ArdoSidebarSection>
    </>
  );
}

const EDIT_SOURCES: Readonly<Record<string, string>> = editSources;

/* Pages generated from docs/, adr/, or blog sources link to that file; other
 * pages (marketing, the docs landing page, generated API output) get no edit link. */
function editLinkFor(pathname: string) {
  const route = pathname.length > 1 ? pathname.replace(/\/+$/u, "") : pathname;
  const source = EDIT_SOURCES[route];
  return source
    ? {
        pattern: `https://github.com/sebastian-software/palamedes/edit/main/${source}`,
        text: "Edit this page on GitHub",
      }
    : undefined;
}

export default function App() {
  const pathname = useArdoPath();
  const sidebar = <ArdoSidebar>{renderSidebarSections()}</ArdoSidebar>;

  return (
    <>
      <SiteAnalytics />
      <ArdoRoot
        theme={PALAMEDES_THEME}
        scrollMode="document"
        icon={favicon}
        appleTouchIcon={appleTouchIcon}
        tocLabel="Page outline"
        editLink={editLinkFor(pathname)}
        lastUpdated={{ enabled: true, text: "Last updated" }}
        header={<SiteHeader sidebar={sidebar} />}
        sidebar={sidebar}
        footer={<SiteFooter />}
      />
    </>
  );
}

export const ErrorBoundary = ArdoErrorBoundary;
