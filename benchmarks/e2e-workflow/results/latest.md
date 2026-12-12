# End-to-End Extraction Workflow Benchmark

Generated: 2026-12-11T23:10:17.009Z
Node: v24.22.3
Platform: linux/x64
Seed: 20260703
Warmup: 3
Runs: 7
Machine-local: yes
Machine: GitHub-hosted ubuntu-24.04 runner (Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz, 4 logical CPUs, 16 GB)
Workflow run: https://github.com/sebastian-software/palamedes/actions/runs/48895014486/attempts/1
Revision: 7c098b1e7c143c521a7d3e701fd15a4f35fda610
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
| Palamedes | 8.19 ms | 4.1 % | 7.99 ms, 8.00 ms, 8.06 ms, 8.19 ms, 8.30 ms, 8.34 ms, 9.36 ms |
| Lingui | 928.57 ms | 0.9 % | 925.39 ms, 926.05 ms, 927.21 ms, 928.57 ms, 931.84 ms, 934.15 ms, 940.02 ms |
| React Intl | 89.19 ms | 8.7 % | 87.24 ms, 87.68 ms, 88.99 ms, 89.19 ms, 89.61 ms, 95.39 ms, 97.33 ms |
| fbtee | 93.82 ms | 2.6 % | 92.84 ms, 93.39 ms, 93.64 ms, 93.82 ms, 94.86 ms, 95.79 ms, 96.37 ms |
| i18next-cli | 398.71 ms | 1.1 % | 396.80 ms, 397.30 ms, 398.46 ms, 398.71 ms, 399.88 ms, 401.75 ms, 404.88 ms |
| General Translation | 690.97 ms | 1.2 % | 686.29 ms, 688.04 ms, 689.03 ms, 690.97 ms, 692.58 ms, 695.98 ms, 696.59 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 113.36x |
| Palamedes vs React Intl | Palamedes | 10.89x |
| Palamedes vs fbtee | Palamedes | 11.45x |
| Palamedes vs i18next-cli | Palamedes | 48.67x |
| Palamedes vs General Translation | Palamedes | 84.35x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 7.78 ms | 2.2 % | 7.60 ms, 7.62 ms, 7.75 ms, 7.78 ms, 7.79 ms, 7.79 ms, 8.02 ms |
| Lingui | 933.86 ms | 0.7 % | 930.28 ms, 930.73 ms, 930.97 ms, 933.86 ms, 936.00 ms, 937.11 ms, 947.71 ms |
| React Intl | 87.41 ms | 2.8 % | 86.32 ms, 86.99 ms, 87.19 ms, 87.41 ms, 88.21 ms, 89.47 ms, 89.60 ms |
| fbtee | 96.80 ms | 2.6 % | 94.42 ms, 95.16 ms, 96.13 ms, 96.80 ms, 97.24 ms, 97.65 ms, 98.66 ms |
| i18next-cli | 397.84 ms | 3.1 % | 395.60 ms, 396.17 ms, 397.81 ms, 397.84 ms, 405.83 ms, 408.38 ms, 415.12 ms |
| General Translation | 689.38 ms | 0.7 % | 682.90 ms, 686.02 ms, 686.48 ms, 689.38 ms, 690.20 ms, 690.90 ms, 692.09 ms |

## Medium

- Corpus: 240 files, 1920 current messages, 1872 baseline messages
- Inventory mix: 144 changed, 192 new, 144 removed
- Semantic validation: 1920 active messages per catalog target and tool

### Cold

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 16.38 ms | 3.9 % | 15.96 ms, 16.22 ms, 16.28 ms, 16.38 ms, 16.43 ms, 16.87 ms, 16.87 ms |
| Lingui | 1240.71 ms | 2.3 % | 1227.89 ms, 1234.79 ms, 1238.56 ms, 1240.71 ms, 1256.44 ms, 1263.15 ms, 1269.07 ms |
| React Intl | 111.76 ms | 2.6 % | 110.39 ms, 110.74 ms, 111.21 ms, 111.76 ms, 112.20 ms, 113.60 ms, 115.52 ms |
| fbtee | 132.71 ms | 2.4 % | 130.36 ms, 132.06 ms, 132.46 ms, 132.71 ms, 133.23 ms, 135.25 ms, 137.27 ms |
| i18next-cli | 708.09 ms | 0.9 % | 703.14 ms, 707.22 ms, 707.30 ms, 708.09 ms, 713.16 ms, 713.64 ms, 719.05 ms |
| General Translation | 793.70 ms | 1.5 % | 785.68 ms, 787.38 ms, 790.36 ms, 793.70 ms, 795.70 ms, 799.42 ms, 807.01 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 75.74x |
| Palamedes vs React Intl | Palamedes | 6.82x |
| Palamedes vs fbtee | Palamedes | 8.10x |
| Palamedes vs i18next-cli | Palamedes | 43.23x |
| Palamedes vs General Translation | Palamedes | 48.45x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 14.87 ms | 3.5 % | 14.50 ms, 14.56 ms, 14.86 ms, 14.87 ms, 15.05 ms, 15.07 ms, 15.37 ms |
| Lingui | 1259.24 ms | 0.8 % | 1236.55 ms, 1252.68 ms, 1252.80 ms, 1259.24 ms, 1261.07 ms, 1263.15 ms, 1274.36 ms |
| React Intl | 113.30 ms | 4.1 % | 110.77 ms, 111.75 ms, 112.01 ms, 113.30 ms, 115.47 ms, 116.43 ms, 117.01 ms |
| fbtee | 134.65 ms | 3.7 % | 131.44 ms, 133.16 ms, 134.61 ms, 134.65 ms, 135.34 ms, 138.07 ms, 138.73 ms |
| i18next-cli | 710.04 ms | 1.5 % | 699.82 ms, 708.32 ms, 709.60 ms, 710.04 ms, 715.43 ms, 718.70 ms, 729.93 ms |
| General Translation | 791.17 ms | 0.9 % | 786.86 ms, 787.15 ms, 787.20 ms, 791.17 ms, 792.58 ms, 794.35 ms, 807.35 ms |

## Realistic

- Corpus: 1500 files, 6000 current messages, 5850 baseline messages
- Inventory mix: 450 changed, 600 new, 450 removed
- Semantic validation: 6000 active messages per catalog target and tool

### Cold

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 83.18 ms | 2.0 % | 82.32 ms, 82.33 ms, 82.52 ms, 83.18 ms, 83.45 ms, 83.97 ms, 85.24 ms |
| Lingui | 7978.94 ms | 0.4 % | 7914.49 ms, 7968.95 ms, 7971.49 ms, 7978.94 ms, 7989.53 ms, 7998.13 ms, 8021.39 ms |
| React Intl | 331.72 ms | 1.7 % | 326.29 ms, 329.29 ms, 330.84 ms, 331.72 ms, 332.85 ms, 334.91 ms, 334.91 ms |
| fbtee | 320.50 ms | 1.4 % | 316.52 ms, 318.84 ms, 319.95 ms, 320.50 ms, 322.58 ms, 323.35 ms, 326.78 ms |
| i18next-cli | 7850.36 ms | 0.3 % | 7798.61 ms, 7840.30 ms, 7845.63 ms, 7850.36 ms, 7857.02 ms, 7862.83 ms, 7875.51 ms |
| General Translation | 6032.02 ms | 0.2 % | 5899.52 ms, 6029.42 ms, 6030.93 ms, 6032.02 ms, 6040.20 ms, 6043.76 ms, 6322.22 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 95.93x |
| Palamedes vs React Intl | Palamedes | 3.99x |
| Palamedes vs fbtee | Palamedes | 3.85x |
| Palamedes vs i18next-cli | Palamedes | 94.38x |
| Palamedes vs General Translation | Palamedes | 72.52x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Spread | Samples |
| --- | ---: | ---: | --- |
| Palamedes | 46.10 ms | 21.8 % | 45.32 ms, 46.02 ms, 46.04 ms, 46.10 ms, 46.17 ms, 56.06 ms, 58.65 ms |
| Lingui | 7985.71 ms | 1.0 % | 7900.23 ms, 7931.73 ms, 7985.02 ms, 7985.71 ms, 8006.38 ms, 8012.94 ms, 8030.34 ms |
| React Intl | 334.79 ms | 2.4 % | 330.11 ms, 332.78 ms, 334.21 ms, 334.79 ms, 336.02 ms, 340.74 ms, 341.08 ms |
| fbtee | 323.62 ms | 1.5 % | 321.33 ms, 322.23 ms, 322.65 ms, 323.62 ms, 325.21 ms, 326.96 ms, 333.09 ms |
| i18next-cli | 7841.83 ms | 1.0 % | 7817.59 ms, 7831.61 ms, 7833.21 ms, 7841.83 ms, 7896.87 ms, 7909.70 ms, 7939.00 ms |
| General Translation | 6013.18 ms | 0.6 % | 5995.16 ms, 5998.71 ms, 6008.10 ms, 6013.18 ms, 6017.07 ms, 6032.51 ms, 6060.72 ms |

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
