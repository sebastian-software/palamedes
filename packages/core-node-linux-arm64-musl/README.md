# @palamedes/core-node-linux-arm64-musl

[![npm version](https://img.shields.io/npm/v/%40palamedes%2Fcore-node-linux-arm64-musl?logo=npm)](https://www.npmjs.com/package/@palamedes/core-node-linux-arm64-musl)
[![CI](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml)
[![Sponsored by Sebastian Software](https://img.shields.io/badge/Sponsored%20by-Sebastian%20Software-0f172a.svg)](https://oss.sebastian-software.com/)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-0f172a.svg)](https://github.com/sebastian-software/palamedes#license)

Platform-specific native bindings for `@palamedes/core-node` on Linux arm64 with musl.

## When To Use This Package

You usually should not install this package directly.

`@palamedes/core-node` selects and loads the matching native package for the current platform as an optional dependency. This package ships the Linux arm64 musl binary in lockstep with `@palamedes/core-node`.

## Installation

Install [`@palamedes/core-node`](https://www.npmjs.com/package/@palamedes/core-node) instead:

```bash
pnpm add @palamedes/core-node
```

## Package Role

- contains the `.node` binary for `linux-arm64-musl`
- is loaded internally by `@palamedes/core-node`
- is versioned in lockstep with `@palamedes/core-node`
- is not intended for direct application-level usage

## Related Packages

- [`@palamedes/core-node`](https://www.npmjs.com/package/@palamedes/core-node)
- [`@palamedes/core-node-darwin-arm64`](https://www.npmjs.com/package/@palamedes/core-node-darwin-arm64)
- [`@palamedes/core-node-linux-arm64-gnu`](https://www.npmjs.com/package/@palamedes/core-node-linux-arm64-gnu)
- [`@palamedes/core-node-linux-x64-gnu`](https://www.npmjs.com/package/@palamedes/core-node-linux-x64-gnu)
- [`@palamedes/core-node-linux-x64-musl`](https://www.npmjs.com/package/@palamedes/core-node-linux-x64-musl)
- [`@palamedes/core-node-win32-x64-msvc`](https://www.npmjs.com/package/@palamedes/core-node-win32-x64-msvc)

## License

[![Sebastian Software](https://brand.sebastian-software.com/sebastian-software/logo-software.svg)](https://oss.sebastian-software.com/)

MIT OR Apache-2.0 © 2026 Sebastian Software
