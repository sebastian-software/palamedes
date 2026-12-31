# Adjacent text in React `Trans`

A message such as `Hello {name}, welcome` reached React as three separate
strings. React keeps each string as its own text node, and the server separates
them with `<!-- -->` so hydration can find them again. `Trans` now joins
neighboring strings before React renders them, at the top level and inside native
elements. Elements passed as values stay separate, and custom components still
receive every part, because they can inspect their children.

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
| Hydration                           |      9.7 ms |      2.7 ms |
| Mounted heap delta                  | 1,804,312 B | 1,467,444 B |
| Mount                               |     15.0 ms |     14.6 ms |
| 40 updates                          |     41.8 ms |     40.0 ms |

[All samples](results/2026-12-31-react-text-nodes.json) are retained. HTML size,
node count, and heap are the stable results. Hydration samples fall into a fast
and a slow group in both variants: 2.5 to 6.7 ms with the change and 3.9 to
13.8 ms without it. Read the medians as "clearly faster", not as an exact factor.
The Solid renderer is unchanged and serves as a control: its two builds differ by
less than 1%. Mount and update times improve only slightly.

The tree-shaken React client profile grows from 4,603 to 4,662 bytes gzip.

HTML size is measured before compression, where the repeated comments shrink
well. The saving over the network is smaller.

## Reproduction

Copy `packages/react/dist` and `packages/solid/dist` from a build of main to
`baseline/react` and `baseline/solid`, build the current checkout, and run:

```sh
node scripts/benchmark-framework-runtime.mjs /absolute/path/to/baseline
```
