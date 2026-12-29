/**
 * Client-side consumer for the public, screened Palamedes CLI monthly usage
 * projection served by `sebastian-software/oss-metrics` (`/v1/app-usage.json`).
 *
 * Contract invariants (verified against `oss-metrics/src/app-tracking.ts` and
 * `app-tracking/docs/monthly-history.md`):
 * - Always fetched live in the browser with `cache: "no-store"` and no stored
 *   or stale fallback.
 * - Publishes rounded monthly reported CLI observations (rounded down to
 *   multiples of 10, minimum screened cohort count 20), never unique users or
 *   installations, and always separate from npm package downloads.
 * - Keeps streams (`events` vs `legacy`) and contexts (`local` vs `ci`)
 *   separate; never sums them or converts unavailable (`null`) cells to zero.
 */

export const APP_USAGE_ENDPOINT = "https://metrics.sebastian-software.com/v1/app-usage.json";
export const APP_TRACKING_CONTRACT_URL =
  "https://github.com/sebastian-software/app-tracking/blob/main/docs/monthly-history.md";

/** Upper bound on accepted response payload size (256 KiB, matching oss-metrics). */
export const MAX_APP_USAGE_BYTES = 262_144;

/** Maximum rows permitted by the upstream catalog (9 registered pairs * 2 modes * 24 months). */
export const MAX_PUBLIC_SERIES_ROWS = 432;

/**
 * Maximum acceptable age of `snapshot_at` on the browser client.
 * The upstream isolate reuses snapshots for at most 300 seconds; allowing 24 hours
 * tolerates minor user clock skew while rejecting stale cached snapshots.
 */
export const MAX_SNAPSHOT_AGE_MS = 24 * 60 * 60 * 1000;

/** Maximum future clock skew tolerated for `snapshot_at`. */
export const MAX_SNAPSHOT_FUTURE_SKEW_MS = 15 * 60 * 1000;

/** Default client fetch timeout in milliseconds. */
export const APP_USAGE_TIMEOUT_MS = 5000;

/**
 * Minimum rounded count for an available screened cohort in `oss-metrics`.
 * Every published cohort requires at least 20 installations and 20 known projects,
 * so available counts are always multiples of 10 >= 20 (`"0"` is invalid).
 */
export const MIN_SCREENED_OBSERVATIONS = 20n;

/** Rounding increment fixed by the public wire schema. */
export const COUNT_ROUNDING = 10;

/** Maximum recent complete UTC months displayed in the editorial ledger. */
export const MAX_DISPLAY_MONTHS = 12;

export type AppUsageStream = "events" | "legacy";
export type AppUsageMode = "local" | "ci";
export type AppUsageState = "available" | "unavailable";

export interface AppUsageSeriesRow {
  month: string;
  tool_id: string;
  stream: AppUsageStream;
  metric: string;
  mode: AppUsageMode;
  state: AppUsageState;
  count: string | null;
}

export interface AppUsageSnapshot {
  schema_version: 1;
  unit: "reported_observations";
  window: "complete_utc_months";
  count_rounding: 10;
  snapshot_at: string;
  series: AppUsageSeriesRow[];
}

export interface PalamedesActivityEntry {
  key: string;
  month: string;
  monthLabel: string;
  stream: AppUsageStream;
  streamLabel: string;
  mode: AppUsageMode;
  modeLabel: string;
  scopeLabel: string;
  state: AppUsageState;
  count: string | null;
  formattedCount: string;
}

export interface PalamedesActivityView {
  snapshotAt: string;
  snapshotLabel: string;
  windowLabel: string;
  monthCount: number;
  countRounding: 10;
  rows: readonly PalamedesActivityEntry[];
  hasPartialCoverage: boolean;
  unavailableNotes: readonly string[];
}

export interface FetchPalamedesActivityOptions {
  endpoint?: string;
  fetchImpl?: typeof fetch;
  now?: Date;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const ISO_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/u;
const MONTH_START_RE = /^(\d{4})-(0[1-9]|1[0-2])-01$/u;
const TOOL_ID_RE = /^[a-z0-9-]{1,32}$/u;
const METRIC_RE = /^[a-z0-9._-]{1,64}$/u;
const POSITIVE_COUNT_RE = /^[1-9][0-9]{0,39}$/u;
const JSON_CONTENT_TYPE_RE = /^\s*application\/json(?:\s*;|$)/iu;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const SCOPE_ORDER: readonly { stream: AppUsageStream; mode: AppUsageMode }[] = [
  { stream: "events", mode: "local" },
  { stream: "events", mode: "ci" },
  { stream: "legacy", mode: "local" },
  { stream: "legacy", mode: "ci" },
];

const STREAM_LABELS: Record<AppUsageStream, string> = {
  events: "Unified CLI",
  legacy: "Legacy CLI",
};

const MODE_LABELS: Record<AppUsageMode, string> = {
  local: "Local runs",
  ci: "CI runs",
};

const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH_ONLY_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

const COUNT_FORMAT = new Intl.NumberFormat("en-US");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function utcMonthStart(date: Date): string {
  return `${date.getUTCFullYear().toString().padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function utcMonthsAgoStart(date: Date, months: number): string {
  return utcMonthStart(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, 1)));
}

function parseMonthStartUtc(month: string): Date | null {
  const match = MONTH_START_RE.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const date = new Date(Date.UTC(year, monthIndex, 1));
  if (
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== monthIndex ||
    date.getUTCDate() !== 1
  ) {
    return null;
  }
  return date;
}

function formatUtcTimestamp(timestampMs: number): string {
  const date = new Date(timestampMs);
  const year = date.getUTCFullYear().toString().padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute} UTC`;
}

function formatMonthLabel(month: string): string {
  const date = parseMonthStartUtc(month);
  return date ? MONTH_FORMAT.format(date) : month;
}

function formatWindowLabel(monthsDescending: readonly string[]): string {
  const newest = monthsDescending[0];
  const oldest = monthsDescending.at(-1);
  if (!newest || !oldest) return "";
  const newestDate = parseMonthStartUtc(newest);
  const oldestDate = parseMonthStartUtc(oldest);
  if (!newestDate || !oldestDate) return newest;
  if (newest === oldest) return MONTH_FORMAT.format(newestDate);
  if (oldestDate.getUTCFullYear() === newestDate.getUTCFullYear()) {
    return `${MONTH_ONLY_FORMAT.format(oldestDate)} – ${MONTH_FORMAT.format(newestDate)}`;
  }
  return `${MONTH_FORMAT.format(oldestDate)} – ${MONTH_FORMAT.format(newestDate)}`;
}

function formatObservationCount(count: string): string {
  return COUNT_FORMAT.format(BigInt(count));
}

function scopeKey(stream: AppUsageStream, mode: AppUsageMode): string {
  return `${stream}:${mode}`;
}

function scopeLabel(stream: AppUsageStream, mode: AppUsageMode): string {
  return `${STREAM_LABELS[stream]} · ${MODE_LABELS[mode]}`;
}

/**
 * Determine whether automatic live fetching should run on the current host.
 * Local loopback hosts skip external live fetches unless an explicit endpoint
 * override is supplied so local previews and offline route checks stay quiet.
 */
export function shouldFetchLiveAppUsage(hostname: string, explicitEndpoint?: string): boolean {
  if (typeof explicitEndpoint === "string" && explicitEndpoint.trim().length > 0) return true;
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) return false;
  return !LOOPBACK_HOSTS.has(normalized);
}

/**
 * Strictly validate an untrusted JSON payload against the `oss-metrics`
 * `/v1/app-usage.json` wire schema, reconstructing only allowlisted fields.
 * Returns `null` for any malformed, unsupported, inconsistent, or stale payload.
 */
export function parseAppUsageSnapshot(value: unknown, now = new Date()): AppUsageSnapshot | null {
  if (
    !isRecord(value) ||
    value.schema_version !== 1 ||
    value.unit !== "reported_observations" ||
    value.window !== "complete_utc_months" ||
    value.count_rounding !== COUNT_ROUNDING ||
    typeof value.snapshot_at !== "string" ||
    !ISO_TIMESTAMP_RE.test(value.snapshot_at) ||
    !Array.isArray(value.series) ||
    value.series.length > MAX_PUBLIC_SERIES_ROWS
  ) {
    return null;
  }

  const nowMs = now.getTime();
  const snapshotMs = Date.parse(value.snapshot_at);
  if (
    !Number.isFinite(nowMs) ||
    !Number.isFinite(snapshotMs) ||
    snapshotMs > nowMs + MAX_SNAPSHOT_FUTURE_SKEW_MS ||
    snapshotMs < nowMs - MAX_SNAPSHOT_AGE_MS
  ) {
    return null;
  }

  const snapshotDate = new Date(snapshotMs);
  const currentMonthNow = utcMonthStart(now);
  const currentMonthSnapshot = utcMonthStart(snapshotDate);
  const upperMonthExclusive =
    currentMonthNow < currentMonthSnapshot ? currentMonthNow : currentMonthSnapshot;
  const earliestMonth = utcMonthsAgoStart(snapshotDate, 24);

  const seen = new Set<string>();
  const series: AppUsageSeriesRow[] = [];

  for (const row of value.series) {
    if (!isRecord(row)) return null;
    if (
      typeof row.month !== "string" ||
      !parseMonthStartUtc(row.month) ||
      row.month < earliestMonth ||
      row.month >= upperMonthExclusive
    ) {
      return null;
    }
    if (typeof row.tool_id !== "string" || !TOOL_ID_RE.test(row.tool_id)) return null;
    if (row.stream !== "events" && row.stream !== "legacy") return null;
    if (typeof row.metric !== "string" || !METRIC_RE.test(row.metric)) return null;
    if (row.tool_id === "palamedes" && row.metric !== "cli.invocation") return null;
    if (row.mode !== "local" && row.mode !== "ci") return null;
    if (row.state !== "available" && row.state !== "unavailable") return null;

    let validatedCount: string | null = null;
    if (row.state === "available") {
      if (typeof row.count !== "string" || !POSITIVE_COUNT_RE.test(row.count)) return null;
      const numericCount = BigInt(row.count);
      if (
        numericCount < MIN_SCREENED_OBSERVATIONS ||
        numericCount % BigInt(COUNT_ROUNDING) !== 0n
      ) {
        return null;
      }
      validatedCount = row.count;
    } else if (row.count !== null) {
      return null;
    }

    const key = [row.month, row.tool_id, row.stream, row.metric, row.mode].join(":");
    if (seen.has(key)) return null;
    seen.add(key);

    series.push({
      month: row.month,
      tool_id: row.tool_id,
      stream: row.stream,
      metric: row.metric,
      mode: row.mode,
      state: row.state,
      count: validatedCount,
    });
  }

  return {
    schema_version: 1,
    unit: "reported_observations",
    window: "complete_utc_months",
    count_rounding: COUNT_ROUNDING,
    snapshot_at: value.snapshot_at,
    series,
  };
}

/**
 * Project a validated snapshot into a display view for Palamedes CLI activity.
 * Returns `null` when no screened, complete-month Palamedes cell is available
 * (including empty series, other-tool-only series, and withheld-only coverage).
 */
export function selectPalamedesActivity(snapshot: AppUsageSnapshot): PalamedesActivityView | null {
  const palamedesRows = snapshot.series.filter(
    (row) => row.tool_id === "palamedes" && row.metric === "cli.invocation",
  );
  if (palamedesRows.length === 0) return null;

  const activeMonthSet = new Set<string>();
  for (const row of palamedesRows) {
    if (row.state === "available" && row.count !== null) {
      activeMonthSet.add(row.month);
    }
  }
  if (activeMonthSet.size === 0) return null;

  const displayedMonths = [...activeMonthSet]
    .sort((left, right) => right.localeCompare(left))
    .slice(0, MAX_DISPLAY_MONTHS);
  const displayedMonthSet = new Set(displayedMonths);

  const displayedSourceRows = palamedesRows.filter((row) => displayedMonthSet.has(row.month));
  const activeScopeKeys = new Set<string>();
  const rowsByMonthAndScope = new Map<string, AppUsageSeriesRow>();

  for (const row of displayedSourceRows) {
    const scope = scopeKey(row.stream, row.mode);
    rowsByMonthAndScope.set(`${row.month}:${scope}`, row);
    if (row.state === "available" && row.count !== null) {
      activeScopeKeys.add(scope);
    }
  }

  const activeScopes = SCOPE_ORDER.filter(({ stream, mode }) =>
    activeScopeKeys.has(scopeKey(stream, mode)),
  );

  const rows: PalamedesActivityEntry[] = [];
  for (const month of displayedMonths) {
    const monthLabel = formatMonthLabel(month);
    for (const { stream, mode } of activeScopes) {
      const source = rowsByMonthAndScope.get(`${month}:${scopeKey(stream, mode)}`);
      if (!source) continue;
      rows.push({
        key: `${month}:${stream}:${mode}`,
        month,
        monthLabel,
        stream,
        streamLabel: STREAM_LABELS[stream],
        mode,
        modeLabel: MODE_LABELS[mode],
        scopeLabel: scopeLabel(stream, mode),
        state: source.state,
        count: source.count,
        formattedCount:
          source.state === "available" && source.count !== null
            ? formatObservationCount(source.count)
            : "Unavailable",
      });
    }
  }

  if (rows.length === 0) return null;

  const unavailableNotes: string[] = [];
  for (const { stream, mode } of SCOPE_ORDER) {
    const key = scopeKey(stream, mode);
    if (activeScopeKeys.has(key)) continue;
    const hasUnavailable = displayedSourceRows.some(
      (row) => row.stream === stream && row.mode === mode && row.state === "unavailable",
    );
    if (hasUnavailable) {
      unavailableNotes.push(scopeLabel(stream, mode));
    }
  }

  const hasPartialCoverage =
    unavailableNotes.length > 0 ||
    rows.some((row) => row.state === "unavailable") ||
    palamedesRows.some((row) => row.state === "unavailable");

  const snapshotMs = Date.parse(snapshot.snapshot_at);

  return {
    snapshotAt: snapshot.snapshot_at,
    snapshotLabel: formatUtcTimestamp(snapshotMs),
    windowLabel: formatWindowLabel(displayedMonths),
    monthCount: displayedMonths.length,
    countRounding: snapshot.count_rounding,
    rows,
    hasPartialCoverage,
    unavailableNotes,
  };
}

async function readBoundedUtf8(
  response: Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<string | null> {
  const contentLengthHeader = response.headers?.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      void response.body?.cancel().catch(() => {});
      return null;
    }
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const text = await response.text();
    const byteLength = new TextEncoder().encode(text).byteLength;
    return byteLength <= maxBytes ? text : null;
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", onAbort, { once: true });

  try {
    for (;;) {
      if (signal.aborted) return null;
      const next = await reader.read();
      if (signal.aborted) return null;
      if (next.done) break;
      totalBytes += next.value.byteLength;
      if (totalBytes > maxBytes) return null;
      chunks.push(next.value);
    }
  } finally {
    signal.removeEventListener("abort", onAbort);
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(merged);
}

/**
 * Fetch, strictly validate, and project the live public app-usage feed.
 * Always uses `cache: "no-store"` and returns `null` on any outage, disabled
 * state, network error, oversize body, schema mismatch, staleness, or empty
 * Palamedes coverage.
 */
export async function fetchPalamedesActivity({
  endpoint = APP_USAGE_ENDPOINT,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  signal,
  timeoutMs = APP_USAGE_TIMEOUT_MS,
}: FetchPalamedesActivityOptions = {}): Promise<PalamedesActivityView | null> {
  if (typeof fetchImpl !== "function") return null;

  const controller = new AbortController();
  const onCallerAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) return null;
    signal.addEventListener("abort", onCallerAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      headers: { accept: "application/json" },
      cache: "no-store",
      credentials: "omit",
      signal: controller.signal,
    });

    if (response.status !== 200) {
      void response.body?.cancel().catch(() => {});
      return null;
    }

    const contentType = response.headers?.get("content-type");
    if (
      contentType !== null &&
      contentType !== undefined &&
      !JSON_CONTENT_TYPE_RE.test(contentType)
    ) {
      void response.body?.cancel().catch(() => {});
      return null;
    }

    const text = await readBoundedUtf8(response, MAX_APP_USAGE_BYTES, controller.signal);
    if (text === null) return null;

    const parsed: unknown = JSON.parse(text);
    const snapshot = parseAppUsageSnapshot(parsed, now);
    if (!snapshot) return null;

    return selectPalamedesActivity(snapshot);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onCallerAbort);
  }
}
