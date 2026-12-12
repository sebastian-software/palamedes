# Framework Extraction and Catalog Update Workflows

Generated: 2026-12-11T23:20:44.679Z
Revision: 7c098b1e7c143c521a7d3e701fd15a4f35fda610
Working tree dirty: false
Node: v24.22.3
Platform: linux/x64
Machine: GitHub-hosted ubuntu-24.04 runner (Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz, 4 logical CPUs, 16 GB)
Workflow run: https://github.com/sebastian-software/palamedes/actions/runs/48895014486/attempts/1
Warmup: 3
Samples: 7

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
| Palamedes | extract-update | 80 | 66080 | 9.76 ms | 9.68–9.98 ms | 528 |
| Lingui | extract-update | 80 | 100780 | 1443.50 ms | 1420.89–1461.24 ms | 528 |
| i18next-cli | extract-update | 80 | 67480 | 539.11 ms | 533.51–550.34 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: vue-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 80 | 60640 | 9.67 ms | 9.45–9.96 ms | 528 |
| Lingui | extract-update | 80 | 49670 | 1797.06 ms | 1788.52–1812.47 ms | 528 |
| i18next-cli | extract-update | 80 | 54840 | 770.88 ms | 762.78–773.64 ms | 528 |
| Wuchale | extract-update-compile | 80 | 36150 | 461.39 ms | 452.17–466.52 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: svelte-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 80 | 54710 | 11.11 ms | 10.98–12.73 ms | 528 |
| Lingui | extract-update | 80 | 50620 | 960.68 ms | 958.68–971.10 ms | 528 |
| i18next-cli | extract-update | 80 | 56110 | 426.86 ms | 420.64–433.70 ms | 528 |
| Wuchale | extract-update-compile | 80 | 37420 | 270.84 ms | 265.87–274.65 ms | 528 |
| Intlayer | catalog validation failed | — | — | excluded | — | 450/528 |

Intlayer is excluded from timings: solid-intlayer: en: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; de: 688 messages, expected 640; 0 missing, 48 unexpected, 0 duplicates; 78 existing translations lost, including "Archive billing overview for {name} 00112-now".


## medium

Inventory: 1920 current, 1872 baseline; 144 changed, 192 new, 144 removed.

### vue

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 198001 | 18.37 ms | 18.07–18.69 ms | 1584 |
| Lingui | extract-update | 240 | 302162 | 1983.46 ms | 1956.75–2035.81 ms | 1584 |
| i18next-cli | extract-update | 240 | 202321 | 912.14 ms | 906.70–913.39 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: vue-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 181681 | 18.50 ms | 17.98–19.42 ms | 1584 |
| Lingui | extract-update | 240 | 148921 | 2502.49 ms | 2486.89–2510.13 ms | 1584 |
| i18next-cli | extract-update | 240 | 164401 | 1220.71 ms | 1214.36–1235.69 ms | 1584 |
| Wuchale | extract-update-compile | 240 | 108361 | 666.00 ms | 655.82–674.58 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: svelte-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 240 | 164051 | 22.78 ms | 22.42–23.59 ms | 1584 |
| Lingui | extract-update | 240 | 151931 | 1288.29 ms | 1274.63–1299.74 ms | 1584 |
| i18next-cli | extract-update | 240 | 168371 | 792.20 ms | 785.56–798.24 ms | 1584 |
| Wuchale | extract-update-compile | 240 | 112331 | 450.05 ms | 446.02–467.22 ms | 1584 |
| Intlayer | catalog validation failed | — | — | excluded | — | 1344/1584 |

Intlayer is excluded from timings: solid-intlayer: en: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; de: 2064 messages, expected 1920; 0 missing, 144 unexpected, 0 duplicates; 240 existing translations lost, including "Approve billing overview for {name} 00400-now".


## realistic

Inventory: 6000 current, 5850 baseline; 450 changed, 600 new, 450 removed.

### vue

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11229763 | 114.71 ms | 113.05–123.13 ms | 4950 |
| Lingui | extract-update | 1500 | 11787696 | 10318.16 ms | 10223.13–10463.17 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11234563 | 5464.08 ms | 5419.03–5501.87 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: vue-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

### svelte

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11231903 | 117.71 ms | 111.74–122.14 ms | 4950 |
| Lingui | extract-update | 1500 | 11371793 | 7820.39 ms | 7772.65–7862.74 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11406593 | 19487.01 ms | 19381.56–19639.61 ms | 4950 |
| Wuchale | extract-update-compile | 1500 | 11253293 | 8052.35 ms | 7990.23–8140.39 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: svelte-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

### solid

| Tool | Scope | Files | Source bytes | Median | Min–max | Preserved translations |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Palamedes | extract-update | 1500 | 11427683 | 135.89 ms | 124.22–146.81 ms | 4950 |
| Lingui | extract-update | 1500 | 11391683 | 9482.81 ms | 9448.99–9549.06 ms | 4950 |
| i18next-cli | extract-update | 1500 | 11432483 | 9666.03 ms | 9624.79–9729.79 ms | 4950 |
| Wuchale | extract-update-compile | 1500 | 11279183 | 6440.81 ms | 6383.06–6554.61 ms | 4950 |
| Intlayer | catalog validation failed | — | — | excluded | — | 4215/4950 |

Intlayer is excluded from timings: solid-intlayer: en: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; de: 6450 messages, expected 6000; 0 missing, 450 unexpected, 0 duplicates; 735 existing translations lost, including "Publish portal toolbar for {name} 01100-now".

## Reproduction

```sh
pnpm --dir benchmarks/e2e-workflow/frameworks benchmark --runs 7 --warmup 3 --output-dir /home/runner/work/_temp/benchmarks/frameworks
```

The companion JSON retains every sample, dispersion, source hashes, adapter versions and semantic receipts. Run on an otherwise idle machine; laptop power/thermal state and background activity are not controlled. A small or smoke profile does not establish large-project performance.
