import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { defineBuildConfig } from "unbuild";

const ROUTES_DECLARATION_REFERENCE = '/// <reference path="./routes.d.ts" />\n';

export default defineBuildConfig({
  entries: ["./src/index", "./src/delivery"],
  declaration: true,
  failOnWarn: false,
  rollup: {
    emitCJS: true,
  },
  hooks: {
    "build:done": async (ctx) => {
      const distDir = ctx.options.outDir;
      await copyFile(
        path.join(ctx.options.rootDir, "src/routes.d.ts"),
        path.join(distDir, "routes.d.ts"),
      );
      for (const fileName of ["index.d.ts", "index.d.mts", "index.d.cts"]) {
        const filePath = path.join(distDir, fileName);
        const content = await readFile(filePath, "utf8");
        if (!content.startsWith(ROUTES_DECLARATION_REFERENCE)) {
          await writeFile(filePath, `${ROUTES_DECLARATION_REFERENCE}${content}`);
        }
      }
    },
  },
});
