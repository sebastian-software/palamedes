import { vars } from "kerameikos/ui";

export function BenchmarkVersion({ version }: { version: string }) {
  return (
    <span
      data-tool-version={version}
      style={{
        display: "inline-block",
        whiteSpace: "nowrap",
        fontFamily: vars.font.information,
        fontSize: vars.step["-2"],
        color: vars.surface.inkSoft,
      }}
    >
      v{version}
    </span>
  );
}
