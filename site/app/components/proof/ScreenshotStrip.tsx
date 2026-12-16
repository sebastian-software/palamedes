import nextjsRoute from "~/assets/screenshots/nextjs-route-interactive.png";
import reactRouterCookie from "~/assets/screenshots/react-router-cookie-interactive.png";
import solidRoute from "~/assets/screenshots/solid-route-interactive.png";
import wakuCookie from "~/assets/screenshots/waku-cookie-interactive.png";
import { Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { docsHref } from "~/data/links";

import * as css from "./proof.css";

interface Shot {
  src: string;
  caption: string;
  url: string;
}

const SHOTS: Shot[] = [
  { src: nextjsRoute, caption: "nextjs-route · /de · CI run", url: "nextjs-route…/de" },
  {
    src: reactRouterCookie,
    caption: "react-router-cookie · de · CI run",
    url: "react-router-cookie…",
  },
  { src: solidRoute, caption: "solid-route · /de · CI run", url: "solid-route…/de" },
  { src: wakuCookie, caption: "waku-cookie · de · CI run", url: "waku-cookie…" },
];

/*
 * Filmstrip of real, versioned Playwright captures — the "diffable artifact"
 * the copy talks about. Four of the established UI-adapter set; the link leads
 * to the full screenshot set.
 */
export function ScreenshotStrip() {
  return (
    <div>
      <div
        className={css.shots}
        tabIndex={0}
        role="region"
        aria-label="Framework verification screenshots"
      >
        {SHOTS.map((shot) => (
          <figure key={shot.caption} className={css.shot} data-covers="">
            <div className={css.shotBar}>
              <span className={css.shotDot} />
              <span className={css.shotDot} />
              <span className={css.shotDot} />
              <span style={{ marginLeft: "0.3rem" }}>{shot.url}</span>
            </div>
            <img
              src={shot.src}
              alt={`Versioned CI screenshot: ${shot.caption}`}
              width={288}
              height={216}
              loading="lazy"
              style={{ display: "block", width: "100%", height: "auto" }}
            />
            <figcaption className={css.shotCaption}>{shot.caption}</figcaption>
          </figure>
        ))}
      </div>
      <Signs>
        <Sign href={docsHref("example-screenshots")} linkAs={SiteLink}>
          All versioned screenshots
        </Sign>
      </Signs>
    </div>
  );
}
