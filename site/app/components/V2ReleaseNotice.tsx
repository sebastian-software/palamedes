import * as kit from "~/components/story/kit.css";

/** The line under an opening that points to the release notes of the current major version. */
export function ReleaseNotice() {
  return (
    <p className={kit.small}>
      Palamedes 2.0 is out. <a href="/docs/release-notes-v2">Read the release notes</a>.
    </p>
  );
}
