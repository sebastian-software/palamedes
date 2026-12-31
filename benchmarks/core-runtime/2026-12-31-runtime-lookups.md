# Runtime lookups around Intl and catalog layers

Formatting one value should cost roughly what `Intl` costs. Since formatter
caches started to snapshot their effective options (#1486), building that key
took longer than formatting the number itself. This comparison covers the
follow-up that removes repeated lookup work from the compiled Core runtime.

- **Main:** `31f44fc7312fb908bd6ce9e62189f21574ed5149`.
- **Current:** the same commit with the changes listed below.

Environment: Chromium 151.0.7922.34, Node 24.24.0, macOS arm64 / Apple M1 Ultra.
Nine fresh browser contexts per variant in alternating order; values are
medians. Other programs were running on this developer machine, and this is not
a statistical significance claim. For every row below, the slowest current
sample was still faster than the fastest main sample.

| Workload                                            | Calls |     Main |  Current |
| --------------------------------------------------- | ----: | -------: | -------: |
| Repeated currency                                   |  300k | 265.9 ms |  99.2 ms |
| Table cells, five number formats                    |  300k | 226.7 ms | 104.6 ms |
| Shuffled cells                                      |  300k | 229.2 ms | 106.7 ms |
| Whole rows, five numbers each                       |   60k | 228.4 ms |  98.7 ms |
| Alternating locales                                 |  300k | 241.7 ms | 116.1 ms |
| Plural, counts 0 to 6                               |  300k | 187.1 ms |  45.3 ms |
| Plural, counts from 1,000                           |  300k | 207.2 ms | 174.2 ms |
| Short date                                          |  300k | 313.5 ms | 198.9 ms |
| Short time                                          |  300k | 306.7 ms | 205.0 ms |
| Interpolation                                       |  300k |  30.7 ms |  17.1 ms |
| Interpolation with 50 catalog layers                |  300k | 107.6 ms |  19.7 ms |
| `createI18n()` with a time zone it has seen already |    3k | 100.3 ms |   1.1 ms |

[All samples](results/2026-12-31-runtime-lookups.json) are retained, together
with [the general Core benchmark](results/2026-12-31-core.json) for the same two
builds.

## What changed

1. **Style-keyed formatters.** Compiled messages name one of a few static
   styles. They now look up a formatter by locale and style instead of
   normalizing an options object on every call. Direct `i18n.number()` and
   `i18n.date()` calls with inline options keep the general cache.
2. **Small integers.** Each default number formatter and each plural rule keeps
   its result for integers from 0 to 999. "Plural, counts from 1,000" is the
   control without that shortcut.
3. **Layer lookup.** Hosts can load one catalog object per client module. An
   instance with several layers remembers where it found a message. `load()` and
   `activate()` discard those entries; one layer is read directly.
4. **Time zones.** A validated time zone is not validated again while it stays
   in a small set shared by all instances. Invalid ones still throw every time
   and are never stored.
5. **String assembly.** Joining is a plain loop, and plurals without an `=N`
   branch no longer build that key.

## Memory

The [September report](2026-09-10-locale-buckets.md) states that these caches
hold no output strings. That changes for small integers: a cache entry can now
hold up to 1,000 short strings, filled only for values an application renders.
The strings are released with their cache entry, and the limit of 64 entries per
cache across all locales is unchanged. The time-zone set holds up to 64 names and
starts over when it is full. All of these limits apply per loaded copy of Core;
an application that loads both the ESM and the CommonJS build has two.
The layer lookup holds at most one entry per message in the loaded catalogs.

## Bundle size

The tree-shaken Core client profile grows from 3,953 to 4,395 bytes gzip. That
is the price of the additional caches, paid once per application.

## Limits

These are synthetic Core workloads. They are not page-load, hydration, or
framework measurements. An application that formats a few values per page will
not notice the difference; long tables, lists with counts, and server rendering
benefit most.

## Reproduction

Build Core in a checkout of main and in the current one, then run:

```sh
node scripts/benchmark-formatter-cache.mjs \
  main=/absolute/main/packages/core/dist \
  current=/absolute/current/packages/core/dist
node scripts/benchmark-core-runtime.mjs /absolute/main/packages/core/dist
```
