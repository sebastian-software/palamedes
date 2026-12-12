import { defineBuildConfig } from "unbuild";

export default defineBuildConfig({
  entries: ["./src/index", "./src/vite"],
  declaration: true,
  failOnWarn: false,
  rollup: {
    emitCJS: false,
  },
});
