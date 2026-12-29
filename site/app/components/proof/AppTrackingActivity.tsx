import { useEffect, useState } from "ardo/react";
import { Sign, surface } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import * as proof from "~/components/proof/proof.css";
import { Chapter, Pass, TableScroll } from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import * as kit from "~/components/story/kit.css";
import { docsHref } from "~/data/links";
import {
  APP_TRACKING_CONTRACT_URL,
  APP_USAGE_ENDPOINT,
  fetchPalamedesActivity,
  shouldFetchLiveAppUsage,
  type PalamedesActivityView,
} from "~/lib/app-usage";

export interface AppTrackingActivityProps {
  /** Pre-validated activity view for deterministic rendering and tests. */
  initialActivity?: PalamedesActivityView | null;
  /** Optional feed URL override; defaults to the public oss-metrics adapter. */
  endpoint?: string;
  /** Optional fetch implementation for isolated tests. */
  fetchImpl?: typeof fetch;
  /** Optional clock override for deterministic freshness checks in tests. */
  now?: () => Date;
}

function configuredEndpoint(endpoint?: string): string | undefined {
  if (typeof endpoint === "string" && endpoint.trim().length > 0) return endpoint.trim();
  const fromEnv = import.meta.env.VITE_APP_USAGE_ENDPOINT;
  return typeof fromEnv === "string" && fromEnv.trim().length > 0 ? fromEnv.trim() : undefined;
}

/**
 * Pure presentation ledger for verified Palamedes CLI monthly observations.
 * Matches the `/proof` Kerameikos clay-plate ledger and hides completely when
 * no screened complete-month data is available.
 */
export function AppTrackingActivityLedger({
  activity,
}: {
  activity: PalamedesActivityView | null;
}) {
  if (!activity || activity.rows.length === 0) return null;

  return (
    <>
      <Pass />
      <Chapter
        id="cli-activity"
        number={6}
        name="CLI activity"
        title="Screened monthly CLI observations, fetched live."
        lede="When enough opt-in installations and repositories pass the public screening thresholds for a complete UTC month, the rounded observation totals appear here directly from the uncached public feed."
      >
        <div className={`${surface.clay} ${css.clay}`} data-app-tracking-activity="">
          <div className={css.clayHead}>
            <div>
              <p className={kit.eyebrow}>Opt-in public feed · Complete UTC months</p>
              <h3 className={css.clayTitle}>Rounded monthly CLI observations</h3>
            </div>
            <Sign href={docsHref("telemetry")} linkAs={SiteLink}>
              Metric definition &amp; limits
            </Sign>
          </div>

          <p className={proof.environment} style={{ marginBottom: "1rem" }}>
            Window: {activity.windowLabel} · Snapshot:{" "}
            <time dateTime={activity.snapshotAt}>{activity.snapshotLabel}</time> · Rounded down to
            multiples of {activity.countRounding}
          </p>

          <TableScroll label="Screened monthly Palamedes CLI observation counts; scroll horizontally when needed">
            <table className={css.table} style={{ minWidth: "30rem" }}>
              <caption className={kit.hiddenText}>
                Rounded monthly reported CLI invocation observations for Palamedes across complete
                UTC months ({activity.windowLabel}). Streams and local or CI contexts remain
                separate.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Month (UTC)</th>
                  <th scope="col">Stream &amp; context</th>
                  <th scope="col" className="is-number">
                    Rounded observations
                  </th>
                </tr>
              </thead>
              <tbody>
                {activity.rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <span className={css.rowName}>{row.monthLabel}</span>
                    </th>
                    <td>
                      <span className={css.rowName}>{row.streamLabel}</span>
                      <span className={css.rowNote}>{row.modeLabel}</span>
                    </td>
                    <td className="is-number">
                      {row.state === "available" ? (
                        <span className={css.figure}>{row.formattedCount}</span>
                      ) : (
                        <span className={css.rowNote}>Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>

          {activity.hasPartialCoverage ? (
            <p className={css.clayFoot}>
              {activity.unavailableNotes.length > 0
                ? `Partial coverage: ${activity.unavailableNotes.join(", ")} had unavailable or withheld cells in this window and are never shown as zero.`
                : "Some streams, contexts, or months in this snapshot had unavailable or withheld coverage and are never shown as zero."}
            </p>
          ) : null}

          <p className={css.clayFoot}>
            Unit: reported CLI invocations from opt-in installations with separate history and
            publication consent, rounded down to multiples of {activity.countRounding}. These
            figures are rounded monthly observations — not unique users, active users, or total
            installations — and remain separate from npm package downloads.
          </p>

          <p className={css.clayFoot}>
            Fetched live with <code>no-store</code> from the public aggregate feed; missing or
            withdrawn periods are hidden rather than cached or turned into zero.{" "}
            <SiteLink href={docsHref("telemetry")}>Consent scope &amp; data limits</SiteLink> ·{" "}
            <a href={APP_TRACKING_CONTRACT_URL} rel="noopener">
              Public screening contract
            </a>
            .
          </p>
        </div>
      </Chapter>
    </>
  );
}

/**
 * Fetches screened complete-month Palamedes CLI activity live in the browser
 * with `cache: "no-store"`. Renders nothing on SSR, during loading, or whenever
 * the feed is unavailable, empty, withheld, malformed, oversized, or stale.
 */
export function AppTrackingActivity({
  initialActivity,
  endpoint,
  fetchImpl,
  now,
}: AppTrackingActivityProps) {
  const [activity, setActivity] = useState<PalamedesActivityView | null>(initialActivity ?? null);

  useEffect(() => {
    if (initialActivity !== undefined) {
      setActivity(initialActivity);
      return;
    }

    const overrideEndpoint = configuredEndpoint(endpoint);
    const hostname = typeof window === "undefined" ? "" : window.location.hostname;
    if (!fetchImpl && !shouldFetchLiveAppUsage(hostname, overrideEndpoint)) return;

    const controller = new AbortController();
    void fetchPalamedesActivity({
      endpoint: overrideEndpoint ?? APP_USAGE_ENDPOINT,
      fetchImpl,
      now: now?.(),
      signal: controller.signal,
    }).then((next) => {
      if (!controller.signal.aborted) {
        setActivity(next);
      }
    });

    return () => {
      controller.abort();
    };
  }, [endpoint, fetchImpl, initialActivity, now]);

  return <AppTrackingActivityLedger activity={activity} />;
}
