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
| Repeated currency                                   |  300k | 268.8 ms |  99.5 ms |
| Table cells, five number formats                    |  300k | 224.7 ms | 101.7 ms |
| Shuffled cells                                      |  300k | 228.9 ms | 106.9 ms |
| Whole rows, five numbers each                       |   60k | 225.1 ms |  98.4 ms |
| Alternating locales                                 |  300k | 239.6 ms | 115.1 ms |
| Plural, counts 0 to 6                               |  300k | 188.0 ms |  44.9 ms |
| Plural, counts from 1,000                           |  300k | 204.7 ms | 176.0 ms |
| Short date                                          |  300k | 312.1 ms | 207.0 ms |
| Short time                                          |  300k | 306.9 ms | 197.2 ms |
| Interpolation                                       |  300k |  30.6 ms |  17.0 ms |
| Interpolation with 50 catalog layers                |  300k | 107.5 ms |  19.9 ms |
| `createI18n()` with a time zone it has seen already |    3k |  96.0 ms |   1.3 ms |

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
4. **Time zones.** A validated time zone is not validated again. Invalid ones
   still throw every time and are never stored.
5. **String assembly.** Joining is a plain loop, and plurals without an `=N`
   branch no longer build that key.

## Memory

The [September report](2026-09-10-locale-buckets.md) states that these caches
hold no output strings. That changes for small integers: a cache entry can now
hold up to 1,000 short strings, filled only for values an application renders.
The strings are released with their cache entry, and the limit of 64 entries per
cache across all locales is unchanged. Time zones are limited to 64 per process.
The layer lookup holds at most one entry per message in the loaded catalogs.

## Bundle size

The tree-shaken Core client profile grows from 3,953 to 4,341 bytes gzip. That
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
