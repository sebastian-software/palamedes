import { FrameworkIdentity } from "~/components/FrameworkIdentity";
import { SiteLink } from "~/components/frame/links";
import { TableScroll } from "~/components/story/chapters";
import * as chapters from "~/components/story/chapters.css";
import { frameworkLandingHref } from "~/data/framework-landing";
import { cellFor, FRAMEWORKS, STRATEGIES, type MatrixCell } from "~/data/matrix";

import * as css from "./hub.css";

function CellContent({ cell }: { cell: MatrixCell }) {
  return (
    <>
      <span className={css.status}>
        <span className={cell.status === "live" ? css.dot : css.dotPending} aria-hidden="true" />✓
        verified{cell.status === "provisioning" ? " · host pending" : ""}
      </span>
      <span className={css.languages}>
        {cell.demoLinks ? (
          cell.demoLinks.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))
        ) : (
          <span className={css.pending}>public host pending</span>
        )}
      </span>
    </>
  );
}

/** Verified integrations and their public hosting state. */
export function FrameworkMatrix() {
  return (
    <div>
      <TableScroll label="Verified framework and locale strategy matrix">
        <table className={`${chapters.table} ${css.matrix}`}>
          <thead>
            <tr>
              <th scope="col">Framework</th>
              {STRATEGIES.map((strategy) => (
                <th key={strategy.slug} scope="col">
                  {strategy.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FRAMEWORKS.map((framework) => (
              <tr key={framework.slug}>
                <th scope="row">
                  <SiteLink href={frameworkLandingHref(framework.slug)}>
                    <FrameworkIdentity slug={framework.slug} name={framework.name} />
                  </SiteLink>
                  <br />
                  <abbr
                    className={css.rendering}
                    title={
                      framework.rendering === "ssr"
                        ? "Server-side rendering"
                        : "Client-side rendering"
                    }
                  >
                    {framework.rendering === "ssr" ? "SSR" : "CSR"}
                  </abbr>
                </th>
                {STRATEGIES.map((strategy) => (
                  <td key={strategy.slug}>
                    <CellContent cell={cellFor(framework.slug, strategy.slug)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className={css.legend}>
        <span className={css.dot} style={{ display: "inline-block" }} aria-hidden="true" /> public
        demo · ✓ verified in CI.
      </p>
      <p className={css.legend}>
        SSR = server-rendered HTML with hydration. CSR = client-side rendering in the browser.
        Labels describe these demos across all four locale strategies.
      </p>
    </div>
  );
}
