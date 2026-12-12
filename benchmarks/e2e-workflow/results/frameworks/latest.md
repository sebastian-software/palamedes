# Framework Extraction and Catalog Update Workflows

Generated: 2026-12-12T01:06:45.935Z
Revision: c50a066600af2bfb798dc7f7d99d0d1f32755baa
Working tree dirty: false
Node: v24.22.3
Platform: linux/x64
Machine: GitHub-hosted ubuntu-24.04 runner (AMD EPYC 7763 64-Core Processor, 4 logical CPUs, 16 GB)
Workflow run: https://github.com/sebastian-software/palamedes/actions/runs/48904382117/attempts/1
Warmup: 3
Samples: 7

Every timed lane is steady: its samples stay within 10 % of the median after dropping the lowest and highest 15 %.

These are machine-local cold CLI workflow measurements. Every sample resets existing catalogs and local tool state. Fixture generation, baseline extraction, correctness checks, and report writing are outside the timer. Source discovery, process startup, parsing, catalog merge and writes are inside. Every measured result passes catalog and translation-preservation checks.

Wuchale additionally transforms components in memory and compiles catalogs. Intlayer additionally generates/builds dictionaries and prepares its project artifacts. Their timings cover more work than extract/update-only lanes. No speedup ratios are generated across these different scopes. Application bundling and runtime rendering are not measured. The corpus contains plain strings and one-variable interpolation, without plurals, rich text or context disambiguation.

The Intlayer candidate uses multilingual .content.json dictionaries. Its failed conformance receipt is specific to that configuration. The separate untimed `diagnose:intlayer` command compares .content.json and .content.ts roundtrips; TypeScript preserves the unchanged translations in the pinned smoke fixture, while both formats retain removed entries.

Solid sources target the Solid 1.9 versions supported by these comparator adapters. This is an extraction workload, not evidence of Solid 2 or application/SSR compatibility.

## Versions

- @lingui/cli: 6.13.0
- @lingui/core: 6.13.0
- @lingui/extractor-vue: 6.13.0
- @lingui/solid: 6.13.0
- lingui-for-svelte: 0.7.3
- i18next-cli: 1.98.0
- i18next-cli-vue: 1.0.4
- i18next-cli-plugin-svelte: 2.5.0
- wuchale: 0.26.7
- @wuchale/jsx: 0.13.0
- @wuchale/svelte: 0.21.4
- intlayer-cli: 9.7.0
- @intlayer/babel: 9.7.0
- @intlayer/vue-compiler: 9.7.0
- @intlayer/svelte-compiler: 9.7.0
- vue: 3.5.44
- svelte: 5.57.2
- solid-js: 1.9.17
- palamedes: pmds (Palamedes) v2.4.0
Fast i18n tooling for modern apps

## small

Inventory: 640 current, 624 baseline; 48 changed, 64 new, 48 removed.

### vue

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 80 | 66080 | 11.91 ms | 11.65–13.31 ms | 528 |
| Lingui | extract-update | 80 | 100780 | 1551.43 ms | 1544.75–1588.08 ms | 528 |
| i18next-cli | extract-update | 80 | 67480 | 575.32 ms | 572.50–588.73 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: vue-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 80 | 60640 | 11.84 ms | 11.66–12.07 ms | 528 |
| Lingui | extract-update | 80 | 49670 | 1954.75 ms | 1923.11–1967.52 ms | 528 |
| i18next-cli | extract-update | 80 | 54840 | 849.29 ms | 835.24–854.32 ms | 528 |
| Wuchale | extract-update-compile | 80 | 36150 | 506.91 ms | 496.49–518.11 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: svelte-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 80 | 54710 | 13.41 ms | 13.11–15.47 ms | 528 |
| Lingui | extract-update | 80 | 50620 | 1040.94 ms | 1037.15–1065.03 ms | 528 |
| i18next-cli | extract-update | 80 | 56110 | 453.63 ms | 448.74–470.91 ms | 528 |
| Wuchale | extract-update-compile | 80 | 37420 | 287.83 ms | 282.07–291.75 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: solid-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".


## medium

Inventory: 1920 current, 1872 baseline; 144 changed, 192 new, 144 removed.

### vue

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 198001 | 21.92 ms | 21.43–22.68 ms | 1584 |
| Lingui | extract-update | 240 | 302162 | 2130.14 ms | 2101.16–2169.96 ms | 1584 |
| i18next-cli | extract-update | 240 | 202321 | 951.12 ms | 942.37–967.62 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: vue-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 181681 | 21.99 ms | 20.93–22.55 ms | 1584 |
| Lingui | extract-update | 240 | 148921 | 2727.97 ms | 2687.80–2770.72 ms | 1584 |
| i18next-cli | extract-update | 240 | 164401 | 1308.45 ms | 1292.30–1309.94 ms | 1584 |
| Wuchale | extract-update-compile | 240 | 108361 | 702.79 ms | 698.91–714.36 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: svelte-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 164051 | 27.23 ms | 26.94–29.10 ms | 1584 |
| Lingui | extract-update | 240 | 151931 | 1382.22 ms | 1371.30–1397.35 ms | 1584 |
| i18next-cli | extract-update | 240 | 168371 | 829.75 ms | 811.56–836.12 ms | 1584 |
| Wuchale | extract-update-compile | 240 | 112331 | 472.59 ms | 467.94–480.58 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: solid-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".


## realistic

Inventory: 6000 current, 5850 baseline; 450 changed, 600 new, 450 removed.

### vue

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11229763 | 121.89 ms | 119.33–134.96 ms | 4950 |
| Lingui | extract-update | 1500 | 11787696 | 11167.22 ms | 11017.85–11611.48 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11234563 | 5773.53 ms | 5725.21–5807.22 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: vue-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11231903 | 121.13 ms | 118.66–122.44 ms | 4950 |
| Lingui | extract-update | 1500 | 11371793 | 8243.96 ms | 8143.08–8322.16 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11406593 | 20626.14 ms | 20453.12–21050.93 ms | 4950 |
| Wuchale | extract-update-compile | 1500 | 11253293 | 8388.15 ms | 8078.71–8701.14 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: svelte-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11427683 | 136.43 ms | 134.61–147.11 ms | 4950 |
| Lingui | extract-update | 1500 | 11391683 | 10186.24 ms | 9993.38–10743.91 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11432483 | 10193.92 ms | 10104.64–10270.83 ms | 4950 |
| Wuchale | extract-update-compile | 1500 | 11279183 | 6603.04 ms | 6444.79–6786.69 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: solid-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

## Reproduction

```sh
pnpm --dir benchmarks/e2e-workflow/frameworks benchmark --runs 7 --warmup 3 --output-dir /home/runner/work/_temp/benchmarks/frameworks
```

The companion JSON retains every sample, dispersion, source hashes, adapter versions and semantic receipts. Run on an otherwise idle machine; laptop power/thermal state and background activity are not controlled. A small or smoke profile does not establish large-project performance.
