import { useEffect } from "ardo/react";

import { Arrival } from "~/components/storyline/Arrival";
import { Close } from "~/components/storyline/Close";
import { FilmProvider } from "~/components/storyline/Film";
import { FirstHalf } from "~/components/storyline/FirstHalf";
import { Glossary } from "~/components/storyline/Glossary";
import { startMotion } from "~/components/storyline/motion";
import { Opening } from "~/components/storyline/Opening";
import { SecondHalf } from "~/components/storyline/SecondHalf";
import { root } from "~/components/storyline/storyline.css";
import { startThread } from "~/components/storyline/thread";
import { Why } from "~/components/storyline/Why";
import { pageMeta } from "~/lib/meta";

export const handle = { layout: "bare" };

export function meta() {
  const title = "Palamedes — just write the sentence";
  const description =
    "Open-source i18n for frontends, backends, command-line tools, MDX documentation, and Rust applications. Follow one sentence from your editor to a visitor who reads it in German.";

  return pageMeta({ title, description, path: "/" });
}

/*
 * One sentence, followed: from the component where it is written, through the
 * toolchain, to a visitor who reads it in German, and on through the questions a
 * team asks before adopting it. The page reads completely without script; the
 * motion and the drawn thread are layered on top.
 */
export default function Home() {
  useEffect(() => {
    const stopMotion = startMotion();
    const stopThread = startThread();
    return () => {
      stopThread();
      stopMotion();
    };
  }, []);

  return (
    <div className={root}>
      <FilmProvider>
        <div className="story">
          <Opening />
          <FirstHalf />
          <Arrival />
          <SecondHalf />
          <Glossary />
          <Close />
        </div>
        <Why />
      </FilmProvider>
    </div>
  );
}
