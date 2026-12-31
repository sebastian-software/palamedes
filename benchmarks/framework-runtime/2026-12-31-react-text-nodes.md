# Adjacent text in React `Trans`

A message such as `Hello {name}, welcome` reached React as three separate
strings. React keeps each string as its own text node, and the server separates
them with `<!-- -->` so hydration can find them again. `Trans` now joins
neighboring strings before React sees them. Elements and React nodes passed as
values stay separate.

- **Main:** `31f44fc7312fb908bd6ce9e62189f21574ed5149`.
- **Current:** the same commit with only the React renderer changed.

Environment: Chromium 151.0.7922.34, Node 24.24.0, React 19.2.8, macOS arm64 /
Apple M1 Ultra. The workload is 500 `Trans` rows with an interpolation, a
rich-text tag, and a plural. Nine fresh browser contexts per variant in
alternating order; values are medians.

| Metric                              |        Main |     Current |
| ----------------------------------- | ----------: | ----------: |
| Server HTML                         |    37,382 B |    25,382 B |
| Text and comment nodes in that HTML |       4,999 |       1,999 |
| Hydration                           |      9.6 ms |      6.1 ms |
| Mounted heap delta                  | 1,804,884 B | 1,463,432 B |
| Mount                               |     16.9 ms |     15.0 ms |
| 40 updates                          |     45.8 ms |     43.9 ms |

[All samples](results/2026-12-31-react-text-nodes.json) are retained. HTML size,
node count, and heap are the stable results. Hydration samples vary between 2.7
and 6.4 ms with the change and between 5.2 and 17.3 ms without it. The Solid
renderer is unchanged and serves as a control: its two builds differ by about 1%,
so treat the update time as a small improvement.

The tree-shaken React client profile grows from 4,603 to 4,662 bytes gzip.

HTML size is measured before compression, where the repeated comments shrink
well. The saving over the network is smaller.

## Reproduction

Copy `packages/react/dist` and `packages/solid/dist` from a build of main to
`baseline/react` and `baseline/solid`, build the current checkout, and run:

```sh
node scripts/benchmark-framework-runtime.mjs /absolute/path/to/baseline
```
