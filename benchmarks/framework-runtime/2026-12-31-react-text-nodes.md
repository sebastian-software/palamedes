# Adjacent text in React `Trans`

A message such as `Hello {name}, welcome` reached React as three separate
strings. React keeps each string as its own text node, and the server separates
them with `<!-- -->` so hydration can find them again. `Trans` now joins
neighboring strings in the message itself before React renders them. Elements
passed as values stay separate. Text inside a rich-text tag is not joined,
because the element for that tag can inspect or restrict its children.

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
| Hydration                           |      8.7 ms |      5.9 ms |
| Mounted heap delta                  | 1,804,944 B | 1,465,844 B |
| Mount                               |     15.2 ms |     14.8 ms |
| 40 updates                          |     42.5 ms |     40.2 ms |

[All samples](results/2026-12-31-react-text-nodes.json) are retained. HTML size,
node count, and heap are the stable results. Hydration samples fall into a fast
and a slow group in both variants: 2.1 to 9.5 ms with the change and 3.3 to
10.3 ms without it. Read the medians as "faster", not as an exact factor. The
Solid renderer is unchanged and serves as a control: its two builds differ by
less than 2%. Mount and update times improve only slightly.

The tree-shaken React client profile grows by 65 bytes gzip, from 5,035 to 5,100
after the [Core runtime changes](../core-runtime/2026-12-31-runtime-lookups.md)
merged on the same day.

HTML size is measured before compression, where the repeated comments shrink
well. The saving over the network is smaller.

## Reproduction

Copy `packages/react/dist` and `packages/solid/dist` from a build of main to
`baseline/react` and `baseline/solid`, build the current checkout, and run:

```sh
node scripts/benchmark-framework-runtime.mjs /absolute/path/to/baseline
```
