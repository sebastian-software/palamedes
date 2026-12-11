import assert from "node:assert/strict";
import test from "node:test";

import { placeholderFiles } from "./bootstrap-package.mjs";

test("the placeholder carries only the name reservation", () => {
  const files = placeholderFiles({
    name: "@palamedes/example",
    manifest: {
      description: "Example adapter for Palamedes",
      license: "MIT OR Apache-2.0",
      repository: { type: "git", url: "git+https://github.com/sebastian-software/palamedes.git" },
      dependencies: { "@palamedes/runtime": "workspace:^" },
      exports: { ".": "./dist/index.mjs" },
    },
  });

  assert.deepEqual(Object.keys(files), ["package.json", "README.md"]);
  assert.deepEqual(JSON.parse(files["package.json"]), {
    name: "@palamedes/example",
    // The website and the release checks recognize 0.0.0 as "not released".
    version: "0.0.0",
    description: "Reserved for Example adapter for Palamedes.",
    license: "MIT OR Apache-2.0",
    // npm matches a trusted publisher against this URL.
    repository: { type: "git", url: "git+https://github.com/sebastian-software/palamedes.git" },
    publishConfig: { access: "public" },
  });
  assert.match(files["README.md"], /^# @palamedes\/example\n/u);
});
