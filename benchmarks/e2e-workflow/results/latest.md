# End-to-End Extraction Workflow Benchmark

Generated: 2026-12-12T00:55:38.631Z
Node: v24.22.3
Platform: linux/x64
Seed: 20260703
Warmup: 3
Runs: 7
Machine-local: yes
Machine: GitHub-hosted ubuntu-24.04 runner (AMD EPYC 7763 64-Core Processor, 4 logical CPUs, 16 GB)
Workflow run: https://github.com/sebastian-software/palamedes/actions/runs/48904382117/attempts/1
Revision: c50a066600af2bfb798dc7f7d99d0d1f32755baa
Palamedes reporting state: fresh (decision: undecided)

## Versions

- Palamedes CLI: pmds (Palamedes) v2.4.0
- Lingui CLI: 6.13.0
- React Intl extraction CLI (@formatjs/cli): 6.23.3
- fbtee CLI (@nkzw/fbtee-compiler): 6.0.1 (corpus authored against fbtee 6.0.1)
- i18next-cli: 1.98.0
- General Translation CLI (gtx-cli): 2.29.0 (corpus authored against gt-react 11.4.26)

## Methodology

- Scope: scan sources, extract messages, update catalogs, and write catalog files
- Corpus: same generated logical message inventory rendered into each tool's idiomatic source shape
- Reset: catalog files and tool caches are reset to the same baseline state before every cold warmup and measured run
- Semantic check: active catalog messages are normalized after each tool run and compared with the generated current inventory
- React Intl scope: source scan, extraction, content-hash ID generation, and one aggregated extracted-message JSON write; the React Intl extraction workflow does not update locale translation catalogs, so this lane covers less work than every other lane in the table
- fbtee scope: two-command local workflow: fbtee collect scans sources and writes source_strings.json, then fbtee prepare-translations merges/updates existing en/de JSON catalogs; each command starts a Node launcher that spawns the native fbtee executable, and both startups are inside the timed boundary
- General Translation scope: source scan, extraction, content-hash keying, and merge/update of existing en/de catalogs; gtx-cli generate runs fully locally, seeds new entries with the source text, and drops removed entries immediately instead of marking them obsolete
- Other tool scope: source scan, extraction, merge/update of existing en/de catalogs, and catalog writes
- Palamedes reporting state: pmds runs against a fresh, empty reporting state directory (APP_TRACKING_STATE_DIR), as on a new installation, so the result does not depend on the operator's own reporting decision

## Small

- Corpus: 80 files, 640 current messages, 624 baseline messages
- Inventory mix: 48 changed, 64 new, 48 removed
- Semantic validation: 640 active messages per catalog target and tool

### Cold

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 10.41 ms | 3.4 % | 10.21 ms, 10.32 ms, 10.40 ms, 10.41 ms, 10.50 ms, 10.68 ms, 11.05 ms |
| Lingui | 1011.72 ms | 1.8 % | 1006.44 ms, 1006.48 ms, 1010.74 ms, 1011.72 ms, 1016.55 ms, 1024.63 ms, 1039.34 ms |
| React Intl | 97.09 ms | 3.9 % | 93.69 ms, 93.83 ms, 94.60 ms, 97.09 ms, 97.22 ms, 97.61 ms, 98.39 ms |
| fbtee | 105.28 ms | 1.5 % | 103.56 ms, 104.09 ms, 104.77 ms, 105.28 ms, 105.30 ms, 105.68 ms, 106.44 ms |
| i18next-cli | 445.49 ms | 2.5 % | 434.40 ms, 436.39 ms, 441.85 ms, 445.49 ms, 445.56 ms, 447.60 ms, 448.41 ms |
| General Translation | 775.91 ms | 2.5 % | 764.21 ms, 764.93 ms, 770.18 ms, 775.91 ms, 782.66 ms, 784.57 ms, 784.97 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 97.22x |
| Palamedes vs React Intl | Palamedes | 9.33x |
| Palamedes vs fbtee | Palamedes | 10.12x |
| Palamedes vs i18next-cli | Palamedes | 42.81x |
| Palamedes vs General Translation | Palamedes | 74.56x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 9.64 ms | 1.5 % | 9.31 ms, 9.53 ms, 9.59 ms, 9.64 ms, 9.66 ms, 9.68 ms, 10.02 ms |
| Lingui | 1023.08 ms | 1.5 % | 1007.48 ms, 1016.13 ms, 1017.89 ms, 1023.08 ms, 1026.55 ms, 1031.66 ms, 1035.53 ms |
| React Intl | 96.90 ms | 2.8 % | 94.54 ms, 94.76 ms, 95.41 ms, 96.90 ms, 97.46 ms, 97.49 ms, 97.78 ms |
| fbtee | 107.52 ms | 2.6 % | 105.08 ms, 105.11 ms, 105.51 ms, 107.52 ms, 107.84 ms, 107.94 ms, 108.67 ms |
| i18next-cli | 437.13 ms | 1.6 % | 428.57 ms, 433.68 ms, 436.24 ms, 437.13 ms, 438.06 ms, 440.49 ms, 446.48 ms |
| General Translation | 776.74 ms | 2.2 % | 765.52 ms, 767.82 ms, 775.66 ms, 776.74 ms, 778.87 ms, 785.23 ms, 786.86 ms |

## Medium

- Corpus: 240 files, 1920 current messages, 1872 baseline messages
- Inventory mix: 144 changed, 192 new, 144 removed
- Semantic validation: 1920 active messages per catalog target and tool

### Cold

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 21.21 ms | 6.6 % | 20.15 ms, 20.85 ms, 21.02 ms, 21.21 ms, 21.67 ms, 22.25 ms, 22.57 ms |
| Lingui | 1358.60 ms | 1.3 % | 1324.91 ms, 1343.51 ms, 1352.11 ms, 1358.60 ms, 1359.99 ms, 1360.81 ms, 1361.21 ms |
| React Intl | 127.58 ms | 4.2 % | 122.66 ms, 123.12 ms, 126.17 ms, 127.58 ms, 128.18 ms, 128.42 ms, 128.91 ms |
| fbtee | 143.08 ms | 2.0 % | 141.65 ms, 142.07 ms, 142.74 ms, 143.08 ms, 144.54 ms, 144.93 ms, 148.10 ms |
| i18next-cli | 748.22 ms | 1.6 % | 737.97 ms, 739.52 ms, 743.17 ms, 748.22 ms, 749.35 ms, 751.85 ms, 752.12 ms |
| General Translation | 882.87 ms | 1.3 % | 875.16 ms, 875.71 ms, 879.25 ms, 882.87 ms, 885.63 ms, 886.86 ms, 898.77 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 64.04x |
| Palamedes vs React Intl | Palamedes | 6.01x |
| Palamedes vs fbtee | Palamedes | 6.74x |
| Palamedes vs i18next-cli | Palamedes | 35.27x |
| Palamedes vs General Translation | Palamedes | 41.62x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 18.46 ms | 5.8 % | 17.70 ms, 17.89 ms, 18.41 ms, 18.46 ms, 18.55 ms, 18.96 ms, 19.00 ms |
| Lingui | 1383.28 ms | 1.2 % | 1358.79 ms, 1371.55 ms, 1372.47 ms, 1383.28 ms, 1386.39 ms, 1387.56 ms, 1397.57 ms |
| React Intl | 126.67 ms | 1.5 % | 125.04 ms, 126.04 ms, 126.35 ms, 126.67 ms, 126.87 ms, 127.88 ms, 132.51 ms |
| fbtee | 146.64 ms | 5.4 % | 141.89 ms, 142.73 ms, 144.01 ms, 146.64 ms, 147.33 ms, 150.66 ms, 153.32 ms |
| i18next-cli | 744.31 ms | 1.3 % | 742.25 ms, 742.29 ms, 742.75 ms, 744.31 ms, 744.66 ms, 752.31 ms, 755.48 ms |
| General Translation | 876.65 ms | 0.3 % | 874.58 ms, 875.97 ms, 876.05 ms, 876.65 ms, 877.76 ms, 878.61 ms, 901.24 ms |

## Realistic

- Corpus: 1500 files, 6000 current messages, 5850 baseline messages
- Inventory mix: 450 changed, 600 new, 450 removed
- Semantic validation: 6000 active messages per catalog target and tool

### Cold

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 92.18 ms | 9.6 % | 90.99 ms, 91.15 ms, 92.00 ms, 92.18 ms, 96.43 ms, 100.00 ms, 111.43 ms |
| Lingui | 8566.80 ms | 2.8 % | 8445.84 ms, 8473.90 ms, 8489.53 ms, 8566.80 ms, 8666.73 ms, 8717.32 ms, 8762.99 ms |
| React Intl | 372.94 ms | 0.9 % | 368.40 ms, 371.89 ms, 372.60 ms, 372.94 ms, 375.12 ms, 375.30 ms, 376.48 ms |
| fbtee | 347.32 ms | 1.5 % | 341.36 ms, 343.68 ms, 346.14 ms, 347.32 ms, 347.48 ms, 348.86 ms, 350.29 ms |
| i18next-cli | 8192.51 ms | 0.7 % | 8175.40 ms, 8189.50 ms, 8189.65 ms, 8192.51 ms, 8232.04 ms, 8247.97 ms, 8258.57 ms |
| General Translation | 6165.40 ms | 1.3 % | 6120.65 ms, 6127.90 ms, 6142.77 ms, 6165.40 ms, 6192.37 ms, 6208.90 ms, 6242.90 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 92.94x |
| Palamedes vs React Intl | Palamedes | 4.05x |
| Palamedes vs fbtee | Palamedes | 3.77x |
| Palamedes vs i18next-cli | Palamedes | 88.88x |
| Palamedes vs General Translation | Palamedes | 66.89x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 52.77 ms | 2.5 % | 52.21 ms, 52.70 ms, 52.75 ms, 52.77 ms, 53.44 ms, 54.00 ms, 54.32 ms |
| Lingui | 8739.01 ms | 1.3 % | 8503.86 ms, 8639.19 ms, 8659.18 ms, 8739.01 ms, 8754.87 ms, 8755.82 ms, 8775.40 ms |
| React Intl | 376.90 ms | 1.1 % | 374.36 ms, 376.47 ms, 376.75 ms, 376.90 ms, 379.19 ms, 380.44 ms, 381.31 ms |
| fbtee | 346.68 ms | 1.1 % | 342.30 ms, 345.47 ms, 345.52 ms, 346.68 ms, 348.77 ms, 349.12 ms, 350.73 ms |
| i18next-cli | 8170.46 ms | 1.2 % | 8118.75 ms, 8137.41 ms, 8160.42 ms, 8170.46 ms, 8221.63 ms, 8239.43 ms, 8280.93 ms |
| General Translation | 6153.98 ms | 2.6 % | 6027.64 ms, 6037.37 ms, 6115.05 ms, 6153.98 ms, 6182.00 ms, 6194.77 ms, 6562.89 ms |

## Steadiness

Spread is the range of the samples after dropping the lowest and highest 15 %, relative to the median. A cold lane is steady at 10 % or less, and a report is published only when every cold lane is steady.

Every cold lane of this run is steady.

## Notes

- These are timings from one machine, named at the top of this report. They compare the tools with each other on that machine and are not cross-machine claims.
- Cold runs clear every tool cache alongside the catalogs. The source corpus is generated once per profile and never changes, so a retained cache would be hit by every run after the first and would silently turn the cold medians into warm ones.
- The i18next-cli corpus uses natural-language keys so semantic comparison can normalize active messages; key-based application architectures may have different catalog shapes.
- **React Intl covers less work than every other lane.** `formatjs extract` writes one aggregated extracted-message JSON artifact and never reads or merges a locale catalog, so its median is not comparable to the catalog-update medians around it and must not be read as one.
- The fbtee lane times its official two-command local workflow: `fbtee collect` followed by `fbtee prepare-translations`. It updates en/de JSON catalogs like the full lanes, but pays two command startups (each a Node launcher plus the native fbtee executable it spawns) and drops removed hash entries instead of retaining obsolete catalog history.
- The General Translation lane runs `gtx-cli generate`, which extracts and merges en/de catalogs entirely locally with no API key and no network access. It is General Translation's path for teams handling their own translations; General Translation's default workflow (`gtx-cli translate`) sends content to the General Translation API and is deliberately out of scope here.
- The harness reports source-message equivalence after each run instead of assuming every parser extracts the same result.
- Raw samples and Palamedes timing breakdowns are stored in the accompanying JSON output.
