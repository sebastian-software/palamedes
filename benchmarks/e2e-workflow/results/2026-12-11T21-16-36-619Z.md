# End-to-End Extraction Workflow Benchmark

Generated: 2026-12-11T21:16:36.619Z
Node: v24.24.0
Platform: darwin/arm64
Seed: 20260703
Warmup: 3
Runs: 7
Machine-local: yes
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

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 15.12 ms | 14.79 ms, 14.89 ms, 15.11 ms, 15.12 ms, 15.37 ms, 15.49 ms, 15.62 ms |
| Lingui | 563.52 ms | 547.81 ms, 558.87 ms, 559.60 ms, 563.52 ms, 563.55 ms, 564.83 ms, 566.35 ms |
| React Intl | 91.02 ms | 88.25 ms, 88.50 ms, 89.14 ms, 91.02 ms, 91.30 ms, 91.67 ms, 92.41 ms |
| fbtee | 142.12 ms | 140.51 ms, 140.92 ms, 142.06 ms, 142.12 ms, 142.96 ms, 143.80 ms, 144.62 ms |
| i18next-cli | 320.28 ms | 310.93 ms, 314.14 ms, 318.21 ms, 320.28 ms, 320.86 ms, 330.15 ms, 335.44 ms |
| General Translation | 473.68 ms | 468.74 ms, 468.76 ms, 469.33 ms, 473.68 ms, 475.55 ms, 475.94 ms, 488.95 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 37.28x |
| Palamedes vs React Intl | Palamedes | 6.02x |
| Palamedes vs fbtee | Palamedes | 9.40x |
| Palamedes vs i18next-cli | Palamedes | 21.19x |
| Palamedes vs General Translation | Palamedes | 31.34x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 12.51 ms | 12.14 ms, 12.37 ms, 12.50 ms, 12.51 ms, 12.56 ms, 12.64 ms, 12.82 ms |
| Lingui | 557.41 ms | 554.29 ms, 555.39 ms, 555.68 ms, 557.41 ms, 561.28 ms, 565.18 ms, 575.43 ms |
| React Intl | 91.49 ms | 86.59 ms, 88.23 ms, 89.58 ms, 91.49 ms, 91.71 ms, 92.72 ms, 94.42 ms |
| fbtee | 140.67 ms | 137.04 ms, 138.45 ms, 138.46 ms, 140.67 ms, 141.97 ms, 143.09 ms, 144.39 ms |
| i18next-cli | 317.62 ms | 310.06 ms, 313.90 ms, 314.98 ms, 317.62 ms, 317.92 ms, 324.35 ms, 350.60 ms |
| General Translation | 500.71 ms | 486.93 ms, 497.76 ms, 498.06 ms, 500.71 ms, 502.95 ms, 504.36 ms, 508.97 ms |

## Medium

- Corpus: 240 files, 1920 current messages, 1872 baseline messages
- Inventory mix: 144 changed, 192 new, 144 removed
- Semantic validation: 1920 active messages per catalog target and tool

### Cold

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 21.81 ms | 20.25 ms, 21.60 ms, 21.63 ms, 21.81 ms, 21.97 ms, 22.10 ms, 22.39 ms |
| Lingui | 640.00 ms | 618.39 ms, 636.79 ms, 639.48 ms, 640.00 ms, 641.54 ms, 648.68 ms, 650.49 ms |
| React Intl | 99.91 ms | 99.38 ms, 99.57 ms, 99.67 ms, 99.91 ms, 100.50 ms, 104.90 ms, 104.98 ms |
| fbtee | 164.19 ms | 161.36 ms, 161.67 ms, 163.35 ms, 164.19 ms, 164.62 ms, 166.16 ms, 166.99 ms |
| i18next-cli | 491.36 ms | 463.89 ms, 473.58 ms, 490.27 ms, 491.36 ms, 515.97 ms, 545.46 ms, 639.79 ms |
| General Translation | 550.49 ms | 544.27 ms, 545.47 ms, 547.20 ms, 550.49 ms, 553.44 ms, 554.64 ms, 557.57 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 29.35x |
| Palamedes vs React Intl | Palamedes | 4.58x |
| Palamedes vs fbtee | Palamedes | 7.53x |
| Palamedes vs i18next-cli | Palamedes | 22.53x |
| Palamedes vs General Translation | Palamedes | 25.25x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 16.40 ms | 15.64 ms, 15.86 ms, 16.11 ms, 16.40 ms, 16.56 ms, 16.76 ms, 16.88 ms |
| Lingui | 641.78 ms | 631.50 ms, 634.73 ms, 635.75 ms, 641.78 ms, 641.87 ms, 642.25 ms, 649.66 ms |
| React Intl | 98.34 ms | 94.81 ms, 95.56 ms, 95.90 ms, 98.34 ms, 98.94 ms, 100.64 ms, 100.65 ms |
| fbtee | 164.33 ms | 159.95 ms, 160.66 ms, 161.90 ms, 164.33 ms, 168.35 ms, 169.20 ms, 171.14 ms |
| i18next-cli | 497.38 ms | 487.04 ms, 493.00 ms, 496.12 ms, 497.38 ms, 499.22 ms, 506.44 ms, 508.48 ms |
| General Translation | 556.54 ms | 547.64 ms, 548.89 ms, 553.86 ms, 556.54 ms, 556.77 ms, 557.53 ms, 573.08 ms |

## Realistic

- Corpus: 1500 files, 6000 current messages, 5850 baseline messages
- Inventory mix: 450 changed, 600 new, 450 removed
- Semantic validation: 6000 active messages per catalog target and tool

### Cold

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 69.69 ms | 67.14 ms, 67.37 ms, 67.39 ms, 69.69 ms, 70.24 ms, 71.23 ms, 79.78 ms |
| Lingui | 2116.63 ms | 2075.67 ms, 2077.79 ms, 2085.56 ms, 2116.63 ms, 2124.53 ms, 2126.80 ms, 2144.97 ms |
| React Intl | 192.73 ms | 188.08 ms, 189.97 ms, 191.41 ms, 192.73 ms, 192.75 ms, 194.46 ms, 195.63 ms |
| fbtee | 287.29 ms | 284.38 ms, 286.75 ms, 286.81 ms, 287.29 ms, 287.90 ms, 289.92 ms, 290.76 ms |
| i18next-cli | 5553.26 ms | 5462.62 ms, 5467.81 ms, 5506.62 ms, 5553.26 ms, 5578.42 ms, 5783.32 ms, 6078.27 ms |
| General Translation | 3485.59 ms | 3366.18 ms, 3403.52 ms, 3419.46 ms, 3485.59 ms, 3503.33 ms, 3569.51 ms, 3675.34 ms |

| Comparison | Faster | Speedup |
| --- | --- | ---: |
| Palamedes vs Lingui | Palamedes | 30.37x |
| Palamedes vs React Intl | Palamedes | 2.77x |
| Palamedes vs fbtee | Palamedes | 4.12x |
| Palamedes vs i18next-cli | Palamedes | 79.69x |
| Palamedes vs General Translation | Palamedes | 50.02x |

### Warm

Repeat run after touching 5 source files, with catalogs reset but tool caches kept.

This lane is **not** a like-for-like speed comparison and is deliberately excluded from the speedup table above. Palamedes reuses an extraction cache here; the other tools re-extract in full because they have no comparable local cache, so their warm and cold numbers are the same by design. Read it as a capability difference, not as a claim that the same work is done faster.

| Tool | Median | Samples |
| --- | ---: | --- |
| Palamedes | 35.62 ms | 34.23 ms, 34.57 ms, 35.09 ms, 35.62 ms, 36.06 ms, 36.20 ms, 36.82 ms |
| Lingui | 2133.75 ms | 2098.96 ms, 2124.08 ms, 2132.84 ms, 2133.75 ms, 2140.26 ms, 2149.93 ms, 2160.19 ms |
| React Intl | 188.82 ms | 185.37 ms, 185.63 ms, 187.58 ms, 188.82 ms, 190.09 ms, 190.73 ms, 190.92 ms |
| fbtee | 295.98 ms | 290.14 ms, 294.11 ms, 295.50 ms, 295.98 ms, 297.67 ms, 299.36 ms, 299.65 ms |
| i18next-cli | 5517.93 ms | 5441.31 ms, 5462.71 ms, 5483.28 ms, 5517.93 ms, 5555.82 ms, 5670.20 ms, 5832.44 ms |
| General Translation | 3806.47 ms | 3727.20 ms, 3749.05 ms, 3763.53 ms, 3806.47 ms, 3878.41 ms, 3972.55 ms, 4005.04 ms |

## Notes

- These are machine-local CLI workflow timings, not universal cross-machine claims.
- Cold runs clear every tool cache alongside the catalogs. The source corpus is generated once per profile and never changes, so a retained cache would be hit by every run after the first and would silently turn the cold medians into warm ones.
- The i18next-cli corpus uses natural-language keys so semantic comparison can normalize active messages; key-based application architectures may have different catalog shapes.
- **React Intl covers less work than every other lane.** `formatjs extract` writes one aggregated extracted-message JSON artifact and never reads or merges a locale catalog, so its median is not comparable to the catalog-update medians around it and must not be read as one.
- The fbtee lane times its official two-command local workflow: `fbtee collect` followed by `fbtee prepare-translations`. It updates en/de JSON catalogs like the full lanes, but pays two command startups (each a Node launcher plus the native fbtee executable it spawns) and drops removed hash entries instead of retaining obsolete catalog history.
- The General Translation lane runs `gtx-cli generate`, which extracts and merges en/de catalogs entirely locally with no API key and no network access. It is General Translation's path for teams handling their own translations; General Translation's default workflow (`gtx-cli translate`) sends content to the General Translation API and is deliberately out of scope here.
- The harness reports source-message equivalence after each run instead of assuming every parser extracts the same result.
- Raw samples and Palamedes timing breakdowns are stored in the accompanying JSON output.